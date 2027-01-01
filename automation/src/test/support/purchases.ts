import { ApiEnvelope, request } from "../../main/api/http.client";
import {
  loginAdmin,
  loginClientAccount,
} from "../../main/api/purchases.client";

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
  response!: Cypress.Response<ApiEnvelope<unknown>>;
  followUpResponse?: Cypress.Response<ApiEnvelope<unknown>>;
  secondResponse?: Cypress.Response<ApiEnvelope<unknown>>;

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

  createAuthenticatedClient(): Cypress.Chainable<PurchaseClientSession> {
    return cy.registerClient().then((registered) =>
      loginClientAccount(registered.username, registered.password).then((token) => {
        const session = { username: registered.username, token };
        this.client = session;
        return session;
      }),
    );
  }

  createSecondAuthenticatedClient(): Cypress.Chainable<PurchaseClientSession> {
    return cy.registerClient().then((registered) =>
      loginClientAccount(registered.username, registered.password).then((token) => {
        const session = { username: registered.username, token };
        this.secondClient = session;
        return session;
      }),
    );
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

    const deleteTrackedAndRemaining = () => {
      for (const saleId of [...this.ownedSaleIds].reverse()) {
        request("DELETE", `/api/admin/sales/${saleId}`, token).then((res) => {
          expect([200, 404]).to.include(res.status);
        });
      }
      for (const plantId of [...this.ownedPlantIds].reverse()) {
        request("DELETE", `/api/admin/plants/${plantId}`, token).then((res) => {
          expect([200, 404, 409]).to.include(res.status);
        });
      }
      for (const subId of [...this.ownedSubCategoryIds].reverse()) {
        request("DELETE", `/api/admin/categories/${subId}`, token).then((res) => {
          expect([200, 404, 409]).to.include(res.status);
        });
      }
      for (const mainId of [...this.ownedMainCategoryIds].reverse()) {
        request("DELETE", `/api/admin/categories/${mainId}`, token).then((res) => {
          expect([200, 404, 409]).to.include(res.status);
        });
      }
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
