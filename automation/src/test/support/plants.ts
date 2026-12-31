import { categories, Category, login, request } from "../../main/api/categories.client";
import {
  createPlant,
  createPlantRaw,
  createSale,
  deletePlant,
  deleteSale,
  getPlant,
  listPlants,
  Plant,
  PlantListQuery,
  PlantNegativeInput,
  PlantPayload,
  updatePlant,
  updatePlantRaw,
} from "../../main/api/plants.client";

export interface ApiEnvelope {
  success: boolean;
  message: string;
  data?: unknown;
  errors?: Record<string, string>;
}

export interface PlantPage {
  content: Plant[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type ApiRole = "Admin" | "Client" | "Guest";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readEnvelope(response: Cypress.Response<unknown>): ApiEnvelope {
  if (!isRecord(response.body)) {
    throw new Error(`Expected JSON object response body, got ${typeof response.body}`);
  }
  const { success, message, data, errors } = response.body;
  if (typeof success !== "boolean") {
    throw new Error(`Expected boolean "success" in response body`);
  }
  if (typeof message !== "string") {
    throw new Error(`Expected string "message" in response body`);
  }
  let parsedErrors: Record<string, string> | undefined;
  if (errors !== undefined) {
    if (!isRecord(errors)) {
      throw new Error(`Expected object "errors" in response body`);
    }
    parsedErrors = {};
    for (const [key, val] of Object.entries(errors)) {
      if (typeof val !== "string") {
        throw new Error(`Expected string error message for "${key}"`);
      }
      parsedErrors[key] = val;
    }
  }
  const envelope: ApiEnvelope = { success, message };
  if (Object.prototype.hasOwnProperty.call(response.body, "data")) {
    envelope.data = data;
  }
  if (parsedErrors !== undefined) {
    envelope.errors = parsedErrors;
  }
  return envelope;
}

export function readPlant(data: unknown): Plant {
  if (!isRecord(data)) {
    throw new Error("Expected plant object in response data");
  }
  const {
    id,
    name,
    categoryId,
    categoryName,
    parentCategoryId,
    parentCategoryName,
    price,
    quantity,
    lowStock,
  } = data;

  if (
    typeof id !== "number" ||
    typeof name !== "string" ||
    typeof categoryId !== "number" ||
    typeof categoryName !== "string" ||
    typeof parentCategoryId !== "number" ||
    typeof parentCategoryName !== "string" ||
    typeof price !== "number" ||
    typeof quantity !== "number" ||
    typeof lowStock !== "boolean"
  ) {
    throw new Error(`Plant payload missing expected typed fields: ${JSON.stringify(data)}`);
  }

  return {
    id,
    name,
    categoryId,
    categoryName,
    parentCategoryId,
    parentCategoryName,
    price,
    quantity,
    lowStock,
  };
}

export function readPlantPage(data: unknown): PlantPage {
  if (!isRecord(data)) {
    throw new Error("Expected paginated object in response data");
  }
  const { content, page, size, totalElements, totalPages, first, last } = data;
  if (
    !Array.isArray(content) ||
    typeof page !== "number" ||
    typeof size !== "number" ||
    typeof totalElements !== "number" ||
    typeof totalPages !== "number" ||
    typeof first !== "boolean" ||
    typeof last !== "boolean"
  ) {
    throw new Error(`Plant page missing expected pagination fields: ${JSON.stringify(data)}`);
  }

  return {
    content: content.map(readPlant),
    page,
    size,
    totalElements,
    totalPages,
    first,
    last,
  };
}

function readCategory(data: unknown): Category {
  if (!isRecord(data) || typeof data.id !== "number" || typeof data.name !== "string") {
    throw new Error(`Expected category object in response data: ${JSON.stringify(data)}`);
  }
  return {
    id: data.id,
    name: data.name,
    parentId: typeof data.parentId === "number" ? data.parentId : null,
    parentName: typeof data.parentName === "string" ? data.parentName : undefined,
  };
}

function readSaleId(data: unknown): number {
  if (!isRecord(data) || typeof data.id !== "number") {
    throw new Error(`Expected sale id in response data: ${JSON.stringify(data)}`);
  }
  return data.id;
}

export class PlantWorld {
  adminToken = "";
  activeToken: string | undefined;
  categoriesByName = new Map<string, Category>();
  plantsByName = new Map<string, Plant>();
  createdCategoryIds: number[] = [];
  createdPlantIds: number[] = [];
  createdSaleIds: number[] = [];
  lastResponse?: Cypress.Response<unknown>;
  secondaryResponse?: Cypress.Response<unknown>;
  followUpResponse?: Cypress.Response<unknown>;
  lastSaleId?: number;

  requireResponse(): Cypress.Response<unknown> {
    if (!this.lastResponse) {
      throw new Error("No API response recorded yet");
    }
    return this.lastResponse;
  }

  requireFollowUpResponse(): Cypress.Response<unknown> {
    if (!this.followUpResponse) {
      throw new Error("No follow-up API response recorded yet");
    }
    return this.followUpResponse;
  }

  categoryId(name: string): number {
    const category = this.categoriesByName.get(name);
    if (!category) {
      throw new Error(`Missing seeded category "${name}"`);
    }
    return category.id;
  }

  plant(name: string): Plant {
    const plant = this.plantsByName.get(name);
    if (!plant) {
      throw new Error(`Missing seeded plant "${name}"`);
    }
    return plant;
  }

  authenticate(role: ApiRole): void {
    this.ensureAdminToken().then(() => {
      if (role === "Admin") {
        this.activeToken = this.adminToken;
        return;
      }
      if (role === "Guest") {
        this.activeToken = undefined;
        return;
      }
      login("Client").then((token) => {
        this.activeToken = token;
      });
    });
  }

  ensureAdminToken(): Cypress.Chainable<string> {
    if (this.adminToken) {
      return cy.wrap(this.adminToken, { log: false });
    }
    return login("Admin").then((token) => {
      this.adminToken = token;
      return token;
    });
  }

  seedCategory(name: string, parentName?: string): Cypress.Chainable<Category> {
    return this.ensureAdminToken().then((token) => {
      const parentId = parentName ? this.categoryId(parentName) : null;
      return request("POST", categories, token, { name, parentId }).then((response) => {
        expect(response.status, `Seed category "${name}"`).to.equal(201);
        const envelope = readEnvelope(response);
        const created = readCategory(envelope.data);
        this.categoriesByName.set(name, created);
        this.createdCategoryIds.push(created.id);
        return created;
      });
    });
  }

  seedCategories(entries: Array<{ name: string; parent?: string }>): void {
    this.ensureAdminToken();
    for (const entry of entries) {
      cy.then(() => this.seedCategory(entry.name, entry.parent));
    }
  }

  seedPlant(
    name: string,
    categoryName: string,
    price: number,
    quantity: number,
  ): Cypress.Chainable<Plant> {
    return this.ensureAdminToken().then((token) =>
      createPlant(token, {
        name,
        categoryId: this.categoryId(categoryName),
        price,
        quantity,
      }).then((response) => {
        expect(response.status, `Seed plant "${name}"`).to.equal(201);
        const envelope = readEnvelope(response);
        const created = readPlant(envelope.data);
        this.plantsByName.set(name, created);
        this.trackCreatedPlant(response);
        return created;
      }),
    );
  }

  seedPlants(
    entries: Array<{ name: string; category: string; price: number; quantity: number }>,
  ): void {
    this.ensureAdminToken();
    for (const entry of entries) {
      cy.then(() => this.seedPlant(entry.name, entry.category, entry.price, entry.quantity));
    }
  }

  seedAlphabeticalPlants(count: number, categoryName: string): void {
    this.ensureAdminToken();
    for (let i = 1; i <= count; i++) {
      const label = `Catalog Plant ${String(i).padStart(2, "0")}`;
      cy.then(() => this.seedPlant(label, categoryName, 10 + i, i));
    }
  }

  seedSaleForPlant(plantName: string, quantity: number): Cypress.Chainable<number> {
    return this.ensureAdminToken().then((token) => {
      const target = this.plant(plantName);
      return createSale(token, target.id, quantity).then((response) => {
        expect(response.status, `Seed sale for "${plantName}"`).to.equal(201);
        const envelope = readEnvelope(response);
        const saleId = readSaleId(envelope.data);
        this.createdSaleIds.push(saleId);
        this.lastSaleId = saleId;
        return saleId;
      });
    });
  }

  verifyCategoryAbsent(id: number): void {
    this.ensureAdminToken().then((token) =>
      request("GET", `${categories}/${id}`, token).then((response) => {
        expect(response.status, `Confirm category ${id} is absent`).to.equal(404);
      }),
    );
  }

  verifyPlantAbsent(id: number): void {
    this.ensureAdminToken().then((token) =>
      getPlant(token, id).then((response) => {
        expect(response.status, `Confirm plant ${id} is absent`).to.equal(404);
      }),
    );
  }

  trackCreatedPlant(response: Cypress.Response<unknown>): void {
    if (response.status !== 201) {
      return;
    }
    const envelope = readEnvelope(response);
    if (isRecord(envelope.data) && typeof envelope.data.id === "number") {
      if (!this.createdPlantIds.includes(envelope.data.id)) {
        this.createdPlantIds.push(envelope.data.id);
      }
    }
  }

  submitCreatePlant(
    input: PlantPayload | PlantNegativeInput,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return createPlant(this.activeToken, input).then((response) => {
      this.lastResponse = response;
      this.trackCreatedPlant(response);
    });
  }

  submitCreatePlantRaw(
    rawBody: string,
    contentType = "application/json",
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return createPlantRaw(this.activeToken, rawBody, contentType).then((response) => {
      this.lastResponse = response;
      this.trackCreatedPlant(response);
    });
  }

  submitUpdatePlant(
    id: number | string,
    input: PlantPayload | PlantNegativeInput,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return updatePlant(this.activeToken, id, input).then((response) => {
      this.lastResponse = response;
    });
  }

  submitUpdatePlantRaw(
    id: number | string,
    rawBody: string,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return updatePlantRaw(this.activeToken, id, rawBody).then((response) => {
      this.lastResponse = response;
    });
  }

  submitListPlants(
    qs?: PlantListQuery,
    storeAsSecondary = false,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return listPlants(this.activeToken, qs).then((response) => {
      if (storeAsSecondary) {
        this.secondaryResponse = response;
      } else {
        this.lastResponse = response;
      }
    });
  }

  submitGetPlant(
    id: number | string,
    storeAsFollowUp = false,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return getPlant(this.activeToken, id).then((response) => {
      if (storeAsFollowUp) {
        this.followUpResponse = response;
      } else {
        this.lastResponse = response;
      }
    });
  }

  submitDeletePlant(
    id: number | string,
    storeAsFollowUp = false,
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    return deletePlant(this.activeToken, id).then((response) => {
      if (storeAsFollowUp) {
        this.followUpResponse = response;
      } else {
        this.lastResponse = response;
      }
    });
  }

  removeSeededSale(): Cypress.Chainable<Cypress.Response<unknown>> {
    if (this.lastSaleId === undefined) {
      throw new Error("No seeded sale recorded to delete");
    }
    const saleId = this.lastSaleId;
    return this.ensureAdminToken().then((token) =>
      deleteSale(token, saleId).then((response) => {
        expect(response.status, `Delete seeded sale ${saleId}`).to.equal(200);
        this.createdSaleIds = this.createdSaleIds.filter((id) => id !== saleId);
        this.lastSaleId = undefined;
      }),
    );
  }

  clean(): void {
    if (
      this.createdSaleIds.length === 0 &&
      this.createdPlantIds.length === 0 &&
      this.createdCategoryIds.length === 0
    ) {
      return;
    }

    const salesToDelete = [...this.createdSaleIds].reverse();
    const plantsToDelete = [...this.createdPlantIds].reverse();
    const categoriesToDelete = [...this.createdCategoryIds].reverse();
    this.createdSaleIds = [];
    this.createdPlantIds = [];
    this.createdCategoryIds = [];

    this.ensureAdminToken().then((token) => {
      for (const saleId of salesToDelete) {
        deleteSale(token, saleId).then((res) => {
          expect(res.status, `Cleanup sale ${saleId}`).to.be.oneOf([200, 404]);
        });
      }

      for (const plantId of plantsToDelete) {
        deletePlant(token, plantId).then((res) => {
          expect(res.status, `Cleanup plant ${plantId}`).to.be.oneOf([200, 404]);
        });
      }

      for (const categoryId of categoriesToDelete) {
        request("DELETE", `${categories}/${categoryId}`, token).then((res) => {
          expect(res.status, `Cleanup category ${categoryId}`).to.be.oneOf([200, 404]);
        });
      }
    });
  }
}
