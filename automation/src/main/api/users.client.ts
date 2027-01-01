import { ApiEnvelope, request } from "./http.client";

export interface User {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface UserList {
  totalElements: number;
  content: User[];
}

export class UsersClient {
  private readonly path = "/api/admin/users";

  list(token?: string, query: Record<string, string | number> = {}) {
    return request<UserList>("GET", this.path, token, undefined, query);
  }

  setStatus(token: string, id: number, action: "activate" | "deactivate") {
    return request("PATCH", `${this.path}/${id}/${action}`, token);
  }

  findByUsername(token: string, username: string): Cypress.Chainable<User | null> {
    return this.list(token, { search: username, size: 100 }).then(({ status, body }) => {
      if (status !== 200) {
        throw new Error(`Looking up user ${username} failed with HTTP ${status}`);
      }
      const users = body.data?.content;
      if (!Array.isArray(users) || !users.every(isUser)) {
        throw new Error("The user lookup response did not contain a user list");
      }
      const user = users.find((entry) => entry.username === username) ?? null;
      return cy.wrap(user, { log: false });
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUser(value: unknown): value is User {
  return isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.username === "string" &&
    typeof value.fullName === "string" &&
    typeof value.email === "string" &&
    typeof value.role === "string" &&
    (value.status === "ACTIVE" || value.status === "INACTIVE");
}
