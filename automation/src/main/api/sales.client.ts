import { request } from "./categories.client";
import { salesEndpoint } from "./plants.client";

export const sellPlant = (token: string, body: object) =>
  request("POST", salesEndpoint, token, body);