import { apiRequest } from "./http.client";

export const categories = "/api/admin/categories";

export interface Category {
  id: number;
  name: string;
  parentId?: number | null;
  parentName?: string;
}

export const request = apiRequest;
