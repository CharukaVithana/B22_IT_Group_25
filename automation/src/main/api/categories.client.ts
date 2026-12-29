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

export function login(role: "Admin" | "Client") {
  const admin = role === "Admin";
  return request("POST", admin ? "/api/admin/auth/login" : "/api/client/public/auth/login",
    undefined, {
      username: Cypress.env(role.toUpperCase() + "_USERNAME") ?? (admin ? "admin" : "user"),
      password: Cypress.env(role.toUpperCase() + "_PASSWORD") ?? (admin ? "Admin@123" : "User@123"),
    }).then(({status, body}) => {
      expect(status, role + " login").to.equal(200);
      expect(body.data.token).to.be.a("string").and.not.empty;
      return body.data.token as string;
    });
}
