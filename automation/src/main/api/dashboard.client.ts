import { request } from "./categories.client";

export const getDashboardSummary = (token?: string) =>
  request("GET", "/api/admin/dashboard/summary", token);