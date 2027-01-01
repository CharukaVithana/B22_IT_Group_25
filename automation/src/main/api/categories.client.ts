import { login as sharedLogin, request as sharedRequest } from "./http.client";

export const categories = "/api/admin/categories";

export interface Category {
  id: number;
  name: string;
  parentId?: number | null;
  parentName?: string;
}

// Keep the existing response shape for callers that validate their payloads in the tests.
export const request = sharedRequest<any>;
export const login = sharedLogin;

export const listCategories = (token: string, qs?: Record<string, string | number>) =>
  request("GET", categories, token, undefined, qs);

export const createCategory = (token: string, input: { name: string; parentId: number | null }) =>
  request("POST", categories, token, input);

export const deleteCategory = (token: string, id: number) =>
  request("DELETE", `${categories}/${id}`, token);
