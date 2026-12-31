import { ApiEnvelope } from "../../main/api/http.client";
import { ClientRegistration } from "../../main/api/auth.client";

export class ClientWorld {
  client: ClientRegistration | undefined;
  adminToken: string | undefined;
  adminId: number | undefined;
  clientToken: string | undefined;
  response: Cypress.Response<ApiEnvelope> | undefined;
  purchase: {
    id: number;
    plantName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    purchaseDate: string;
  } | undefined;
}
