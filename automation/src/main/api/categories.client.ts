import { login as sharedLogin } from "./http.client";

export const categories = "/api/admin/categories";

export interface Category {
  id: number;
  name: string;
  parentId?: number | null;
  parentName?: string;
}

export function request(method: Cypress.HttpMethod, url: string, token?: string,
                        body?: object, qs?: Record<string, string | number>) {
  return cy.request({
    method, url, body, qs,
    headers: token ? { Authorization: "Bearer " + token } : {},
    failOnStatusCode: false, log: false,
  });
}

export const login = sharedLogin;
