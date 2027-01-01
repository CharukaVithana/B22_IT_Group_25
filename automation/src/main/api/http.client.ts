export interface ApiEnvelope<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, string>;
}

export interface LoginData {
  token: string;
  expiresAt: string;
  user: {
    id: number;
    username: string;
    fullName: string;
  };
}

export function request<T = unknown>(
  method: Cypress.HttpMethod,
  url: string,
  token?: string,
  body?: object | string,
  qs?: Record<string, string | number>,
  headers: Record<string, string> = {},
): Cypress.Chainable<Cypress.Response<ApiEnvelope<T>>> {
  return cy.request<ApiEnvelope<T>>({
    method,
    url,
    body,
    qs,
    headers: {
      ...headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    failOnStatusCode: false,
    log: false,
  });
}

export function login(role: "Admin" | "Client"): Cypress.Chainable<string> {
  const admin = role === "Admin";
  const username = Cypress.env(`${role.toUpperCase()}_USERNAME`) ?? (admin ? "admin" : "user");
  const password = Cypress.env(`${role.toUpperCase()}_PASSWORD`) ?? (admin ? "Admin@123" : "User@123");

  return request<LoginData>(
    "POST",
    admin ? "/api/admin/auth/login" : "/api/client/public/auth/login",
    undefined,
    { username, password },
  ).then(({ status, body }) => {
    expect(status, `${role} login`).to.equal(200);
    const token = body.data?.token;
    if (typeof token !== "string" || token.length === 0) {
      throw new Error(`${role} login returned no token`);
    }
    return token;
  });
}
