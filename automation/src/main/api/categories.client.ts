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

export const listCategories = (token: string, qs?: Record<string, string | number>) =>
  request("GET", categories, token, undefined, qs);

export const createCategory = (token: string, input: { name: string; parentId: number | null }) =>
  request("POST", categories, token, input);

export const deleteCategory = (token: string, id: number) =>
  request("DELETE", `${categories}/${id}`, token);
