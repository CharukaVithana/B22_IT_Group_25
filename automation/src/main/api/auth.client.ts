import { apiRequest } from "./http.client";

export type AuthRole = "Admin" | "Client";

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginData {
  token: string;
  expiresAt?: string;
  user?: { id: number; username: string; fullName?: string };
}

function loadCredentials(role: AuthRole): Cypress.Chainable<LoginPayload> {
  const prefix = role.toUpperCase();
  const envUser = Cypress.env(`${prefix}_USERNAME`) as string | undefined;
  const envPass = Cypress.env(`${prefix}_PASSWORD`) as string | undefined;

  if (envUser && envPass) {
    return cy.wrap({ username: envUser, password: envPass }, { log: false });
  }

  const fixtureName = role === "Admin" ? "admin" : "client";
  return cy.fixture<LoginPayload>(fixtureName).then((fixture) => ({
    username: envUser ?? fixture.username,
    password: envPass ?? fixture.password,
  }));
}

export function loginAs(role: AuthRole, credentials?: LoginPayload) {
  const url = role === "Admin" ? "/api/admin/auth/login" : "/api/client/public/auth/login";
  const credsChain = credentials ? cy.wrap(credentials, { log: false }) : loadCredentials(role);
  return credsChain.then((payload) => apiRequest<LoginData>("POST", url, undefined, payload));
}

/** Setup helper that fails fast when authentication does not return HTTP 200 and a bearer token. */
export function loginAndGetToken(role: AuthRole): Cypress.Chainable<string> {
  return loginAs(role).then(({ status, body }) => {
    const token = body?.data?.token;
    if (status !== 200 || typeof token !== "string" || token.length === 0) {
      throw new Error(`${role} login failed with HTTP ${status}: ${body?.message ?? "no token returned"}`);
    }
    return token;
  });
}
