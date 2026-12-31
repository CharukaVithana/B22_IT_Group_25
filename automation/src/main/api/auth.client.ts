import { ApiEnvelope, LoginData, request } from "./http.client";

export interface ClientRegistration {
  fullName: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
}

export class AuthClient {
  register(details: object) {
    return request("POST", "/api/client/public/auth/register", undefined, details);
  }

  loginClient(username: string, password: string): Cypress.Chainable<Cypress.Response<ApiEnvelope<LoginData>>> {
    return request<LoginData>("POST", "/api/client/public/auth/login", undefined, { username, password });
  }

  loginAdmin(username: string, password: string): Cypress.Chainable<Cypress.Response<ApiEnvelope<LoginData>>> {
    return request<LoginData>("POST", "/api/admin/auth/login", undefined, { username, password });
  }

  accountDetails(token: string) {
    return request("GET", "/api/client/me", token);
  }
}
