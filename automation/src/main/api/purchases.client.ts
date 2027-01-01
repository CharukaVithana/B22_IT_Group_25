import { AuthClient } from "./auth.client";
import { ApiEnvelope, login, request } from "./http.client";
import { JsonPrimitive, loadPayload } from "./payload-loader";

export type { ApiEnvelope };

const authClient = new AuthClient();

export interface BuyInfo {
  plantId?: number;
  plantName: string;
  unitPrice: number;
  availableStock: number;
}

export interface PurchaseRecord {
  id: number;
  plantId?: number;
  plantName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  purchaseDate?: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminSaleRecord {
  id: number;
  customer: string;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseRequestPayload {
  plantId: number;
  quantity?: unknown;
}

export function loadPurchasePayload(
  fixtureName: "purchase-plant.json" | "purchase-missing-quantity.json",
  values: Record<string, JsonPrimitive>,
): Cypress.Chainable<PurchaseRequestPayload> {
  return loadPayload(`purchases/${fixtureName}`, values) as unknown as Cypress.Chainable<PurchaseRequestPayload>;
}

export function loginAdmin(): Cypress.Chainable<string> {
  return login("Admin");
}

export function loginClientAccount(
  username: string,
  password: string,
): Cypress.Chainable<string> {
  return authClient.loginClient(username, password).then(({ status, body }) => {
    expect(status, "Client login status").to.equal(200);
    expect(body?.data?.token, "Client login token").to.be.a("string").and.not.be.empty;
    return body.data!.token;
  });
}

export function getBuyInfo(
  token: string,
  plantId: number,
): Cypress.Chainable<Cypress.Response<ApiEnvelope<BuyInfo>>> {
  return request("GET", `/api/client/plants/${plantId}/buy-info`, token);
}

export function createPurchase(
  token: string,
  payload: PurchaseRequestPayload,
): Cypress.Chainable<Cypress.Response<ApiEnvelope<PurchaseRecord>>> {
  return request("POST", "/api/client/purchases", token, payload);
}

export function createPurchaseRaw(
  token: string | undefined,
  rawBody: string,
  contentType = "application/json",
): Cypress.Chainable<Cypress.Response<ApiEnvelope<unknown>>> {
  const headers: Record<string, string> = { "Content-Type": contentType };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return cy.request({
    method: "POST",
    url: "/api/client/purchases",
    headers,
    body: rawBody,
    failOnStatusCode: false,
    log: false,
  });
}

export function listPurchases(
  token: string,
  qs?: Record<string, string | number>,
): Cypress.Chainable<Cypress.Response<ApiEnvelope<PagedResponse<PurchaseRecord>>>> {
  return request("GET", "/api/client/purchases", token, undefined, qs);
}

export function listAdminSales(
  adminToken: string,
  qs?: Record<string, string | number>,
): Cypress.Chainable<Cypress.Response<ApiEnvelope<PagedResponse<AdminSaleRecord>>>> {
  return request("GET", "/api/admin/sales", adminToken, undefined, qs);
}

export function updatePlantPrice(
  adminToken: string,
  plant: { id: number; name: string; categoryId: number; quantity: number },
  newPrice: number,
): Cypress.Chainable<Cypress.Response<ApiEnvelope<unknown>>> {
  return loadPayload("plants/plant-payload.json", {
    name: plant.name,
    categoryId: plant.categoryId,
    price: newPrice,
    quantity: plant.quantity,
  }).then((body) => request("PUT", `/api/admin/plants/${plant.id}`, adminToken, body));
}
