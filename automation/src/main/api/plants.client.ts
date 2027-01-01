import { JsonPrimitive, loadPayload } from "./payload-loader";

export const plantsEndpoint = "/api/admin/plants";
export const salesEndpoint = "/api/admin/sales";

export interface Plant {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  parentCategoryId: number;
  parentCategoryName: string;
  price: number;
  quantity: number;
  lowStock: boolean;
}

export interface PlantPayload {
  name: string;
  categoryId: number;
  price: number;
  quantity: number;
}

export interface PlantNegativeInput {
  name: string | null;
  categoryId: number | string | null;
  price: number | string | null;
  quantity: number | string | null;
}

export interface PlantListQuery {
  search?: string;
  categoryId?: number | string;
  page?: number | string;
  size?: number | string;
  sortBy?: string;
  sortDir?: string;
}

function buildHeaders(token?: string, contentType?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (contentType) {
    headers["Content-Type"] = contentType;
  }
  return headers;
}

function toPayloadValues(input: PlantPayload | PlantNegativeInput): Record<string, JsonPrimitive> {
  return {
    name: input.name,
    categoryId: input.categoryId,
    price: input.price,
    quantity: input.quantity,
  };
}

function sendPlantRequest(options: {
  method: Cypress.HttpMethod;
  url: string;
  token?: string;
  body?: Record<string, unknown> | string;
  qs?: Record<string, string | number>;
  contentType?: string;
}): Cypress.Chainable<Cypress.Response<unknown>> {
  return cy.request<unknown>({
    method: options.method,
    url: options.url,
    body: options.body,
    qs: options.qs,
    headers: buildHeaders(options.token, options.contentType),
    failOnStatusCode: false,
    retryOnNetworkFailure: false,
    log: false,
  });
}

function toQueryRecord(qs?: PlantListQuery): Record<string, string | number> | undefined {
  if (!qs) {
    return undefined;
  }
  const params: Record<string, string | number> = {};
  if (qs.search !== undefined) params.search = qs.search;
  if (qs.categoryId !== undefined) params.categoryId = qs.categoryId;
  if (qs.page !== undefined) params.page = qs.page;
  if (qs.size !== undefined) params.size = qs.size;
  if (qs.sortBy !== undefined) params.sortBy = qs.sortBy;
  if (qs.sortDir !== undefined) params.sortDir = qs.sortDir;
  return params;
}

export function createPlant(
  token: string | undefined,
  input: PlantPayload | PlantNegativeInput,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return loadPayload("plants/plant-payload.json", toPayloadValues(input)).then((body) =>
    sendPlantRequest({
      method: "POST",
      url: plantsEndpoint,
      token,
      body,
      contentType: "application/json",
    }),
  );
}

export function createPlantRaw(
  token: string | undefined,
  rawBody: string,
  contentType = "application/json",
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "POST",
    url: plantsEndpoint,
    token,
    body: rawBody,
    contentType,
  });
}

export function listPlants(
  token: string | undefined,
  qs?: PlantListQuery,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "GET",
    url: plantsEndpoint,
    token,
    qs: toQueryRecord(qs),
  });
}

export function getPlant(
  token: string | undefined,
  id: number | string,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "GET",
    url: `${plantsEndpoint}/${id}`,
    token,
  });
}

export function updatePlant(
  token: string | undefined,
  id: number | string,
  input: PlantPayload | PlantNegativeInput,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return loadPayload("plants/plant-payload.json", toPayloadValues(input)).then((body) =>
    sendPlantRequest({
      method: "PUT",
      url: `${plantsEndpoint}/${id}`,
      token,
      body,
      contentType: "application/json",
    }),
  );
}

export function updatePlantRaw(
  token: string | undefined,
  id: number | string,
  rawBody: string,
  contentType = "application/json",
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "PUT",
    url: `${plantsEndpoint}/${id}`,
    token,
    body: rawBody,
    contentType,
  });
}

export function deletePlant(
  token: string | undefined,
  id: number | string,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "DELETE",
    url: `${plantsEndpoint}/${id}`,
    token,
  });
}

export function createSale(
  token: string | undefined,
  plantId: number,
  quantity: number,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return loadPayload("plants/sale-payload.json", { plantId, quantity }).then((body) =>
    sendPlantRequest({
      method: "POST",
      url: salesEndpoint,
      token,
      body,
      contentType: "application/json",
    }),
  );
}

export function deleteSale(
  token: string | undefined,
  id: number,
): Cypress.Chainable<Cypress.Response<unknown>> {
  return sendPlantRequest({
    method: "DELETE",
    url: `${salesEndpoint}/${id}`,
    token,
  });
}
const publicPlants = "/api/client/public/plants";
const publicCategories = "/api/client/public/categories";

function get(url: string, token?: string, qs?: PlantListQuery) {
  return cy.request<unknown>({
    method: "GET",
    url,
    qs,
    headers: token ? {Authorization: "Bearer " + token} : {},
    failOnStatusCode: false,
    log: false,
  });
}

export const plants = {
  list: (query?: PlantListQuery) => get(publicPlants, undefined, query),
  categories: () => get(publicCategories),
  byId: (id: number | string, token?: string) => get(publicPlants + "/" + id, token),
};
