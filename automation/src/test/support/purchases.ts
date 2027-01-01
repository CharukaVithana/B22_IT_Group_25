import { ApiEnvelope, request } from "../../main/api/http.client";
import {
  createPurchase,
  loadPurchasePayload,
  loginAdmin,
  loginClientAccount,
  PurchaseRecord,
} from "../../main/api/purchases.client";
import { apiContext } from "./api-context";

export interface SeededPlant {
  id: number;
  name: string;
  price: number;
  quantity: number;
  subCategoryId: number;
  mainCategoryId: number;
}

export interface PurchaseClientSession {
  username: string;
  password: string;
  token: string;
}

/**
 * Per-scenario state and reverse-dependency cleanup for purchase API tests.
 * Cleanup order: sales -> plants -> sub-categories -> main categories.
 */
export class PurchaseWorld {
  adminToken = "";
  client!: PurchaseClientSession;
  secondClient?: PurchaseClientSession;
  plant?: SeededPlant;
  plants = new Map<string, SeededPlant>();
  createdPurchaseIds: number[] = [];
  clientAPurchaseId?: number;
  clientBPurchaseId?: number;
  lastPurchaseUtc = "";
  firstPageQuantities: string[] = [];
  private _response!: Cypress.Response<ApiEnvelope<unknown>>;
  followUpResponse?: Cypress.Response<ApiEnvelope<unknown>>;
  secondResponse?: Cypress.Response<ApiEnvelope<unknown>>;

  get response(): Cypress.Response<ApiEnvelope<unknown>> {
    return this._response;
  }

  set response(res: Cypress.Response<ApiEnvelope<unknown>>) {
    this._response = res;
    apiContext.setResponse(res);
  }

  private readonly ownedSaleIds: number[] = [];
  private readonly ownedPlantIds: number[] = [];
  private readonly ownedSubCategoryIds: number[] = [];
  private readonly ownedMainCategoryIds: number[] = [];

  ensureAdminToken(): Cypress.Chainable<string> {
    if (this.adminToken) {
      return cy.wrap(this.adminToken, { log: false });
    }
    return loginAdmin().then((token) => {
      this.adminToken = token;
      return token;
    });
  }

  private registerClientSession(): Cypress.Chainable<PurchaseClientSession> {
    return cy.registerClient().then((registered) =>
      loginClientAccount(registered.username, registered.password).then((token) => ({
        username: registered.username,
        password: registered.password,
        token,
      })),
    );
  }

  createAuthenticatedClient(): Cypress.Chainable<PurchaseClientSession> {
    return this.registerClientSession().then((session) => {
      this.client = session;
      return session;
    });
  }

  createSecondAuthenticatedClient(): Cypress.Chainable<PurchaseClientSession> {
    return this.registerClientSession().then((session) => {
      this.secondClient = session;
      return session;
    });
  }

  seedPlant(name: string, unitPrice: number, stock: number): Cypress.Chainable<SeededPlant> {
    const suffix = `${Cypress._.random(1000000, 9999999)}`;
    return this.ensureAdminToken().then((token) =>
      request<{ id: number }>("POST", "/api/admin/categories", token, {
        name: `PM${suffix}`,
        parentId: null,
      }).then((mainRes) => {
        expect(mainRes.status, "Seed main category").to.equal(201);
        const mainCategoryId = mainRes.body.data!.id;
        this.ownedMainCategoryIds.push(mainCategoryId);

        return request<{ id: number }>("POST", "/api/admin/categories", token, {
          name: `PS${suffix}`,
          parentId: mainCategoryId,
        }).then((subRes) => {
          expect(subRes.status, "Seed sub-category").to.equal(201);
          const subCategoryId = subRes.body.data!.id;
          this.ownedSubCategoryIds.push(subCategoryId);

          const uniquePlantName = `${name} ${suffix}`;
          return request<{ id: number }>("POST", "/api/admin/plants", token, {
            name: uniquePlantName,
            categoryId: subCategoryId,
            price: unitPrice,
            quantity: stock,
          }).then((plantRes) => {
            expect(plantRes.status, "Seed plant").to.equal(201);
            const plantId = plantRes.body.data!.id;
            this.ownedPlantIds.push(plantId);

            const seeded: SeededPlant = {
              id: plantId,
              name: uniquePlantName,
              price: unitPrice,
              quantity: stock,
              subCategoryId,
              mainCategoryId,
            };
            this.plant = seeded;
            this.plants.set(name, seeded);
            return seeded;
          });
        });
      }),
    );
  }

  requirePlant(alias?: string): SeededPlant {
    const plant = alias ? this.plants.get(alias) : this.plant;
    expect(plant, alias ? `Seeded plant ${alias}` : "Seeded plant must exist").to.not.be.undefined;
    return plant!;
  }

  seedPurchase(
    token: string,
    plantId: number,
    quantity: number,
    label: string,
  ): Cypress.Chainable<PurchaseRecord> {
    return loadPurchasePayload("purchase-plant.json", { plantId, quantity }).then((payload) =>
      createPurchase(token, payload).then((res) => {
        expect(res.status, label).to.equal(201);
        const created = res.body.data;
        expect(created, `${label} data`).to.be.an("object");
        expect(created!.id, `${label} ID`).to.be.a("number");
        this.trackSale(created!.id);
        return created!;
      }),
    );
  }

  trackSale(saleId?: number): void {
    if (typeof saleId === "number") {
      this.ownedSaleIds.push(saleId);
    }
  }

  clean(): void {
    if (!this.adminToken) {
      return;
    }
    const token = this.adminToken;

    const deleteInReverse = (ids: number[], basePath: string, allowedStatuses: number[]) => {
      for (const id of [...ids].reverse()) {
        request("DELETE", `${basePath}/${id}`, token).then((res) => {
          expect(allowedStatuses).to.include(res.status);
        });
      }
    };

    const deleteTrackedAndRemaining = () => {
      deleteInReverse(this.ownedSaleIds, "/api/admin/sales", [200, 404]);
      deleteInReverse(this.ownedPlantIds, "/api/admin/plants", [200, 404, 409]);
      deleteInReverse(this.ownedSubCategoryIds, "/api/admin/categories", [200, 404, 409]);
      deleteInReverse(this.ownedMainCategoryIds, "/api/admin/categories", [200, 404, 409]);
    };

    if (this.client?.username) {
      request<{ content?: Array<{ id: number; customer: string }> }>(
        "GET",
        "/api/admin/sales",
        token,
        undefined,
        { customerType: "CLIENT", search: this.client.username, size: 100 },
      ).then((res) => {
        const rows = res.body?.data?.content ?? [];
        for (const row of rows) {
          if (row.customer === this.client.username && !this.ownedSaleIds.includes(row.id)) {
            this.ownedSaleIds.push(row.id);
          }
        }
        deleteTrackedAndRemaining();
      });
    } else {
      deleteTrackedAndRemaining();
    }
  }
}
