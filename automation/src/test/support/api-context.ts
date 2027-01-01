import { login } from "../../main/api/http.client";

export type DefaultApiRole = "Admin" | "Client" | "Guest";

export interface ParsedApiEnvelope {
  success: boolean;
  message: string;
  hasData: boolean;
  data?: unknown;
  errors?: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseApiEnvelope(response: Cypress.Response<unknown>): ParsedApiEnvelope {
  if (!isRecord(response.body)) {
    throw new Error(`Expected JSON object response body, got ${typeof response.body}`);
  }
  const { success, message, data, errors } = response.body;
  if (typeof success !== "boolean") {
    throw new Error('Expected boolean "success" in response body');
  }
  if (typeof message !== "string") {
    throw new Error('Expected string "message" in response body');
  }
  let parsedErrors: Record<string, string> | undefined;
  if (errors !== undefined) {
    if (!isRecord(errors)) {
      throw new Error('Expected object "errors" in response body');
    }
    parsedErrors = {};
    for (const [key, val] of Object.entries(errors)) {
      if (typeof val !== "string") {
        throw new Error(`Expected string error message for "${key}"`);
      }
      parsedErrors[key] = val;
    }
  }
  return {
    success,
    message,
    hasData: Object.prototype.hasOwnProperty.call(response.body, "data"),
    data,
    errors: parsedErrors,
  };
}

class SharedApiContext {
  private currentResponse?: Cypress.Response<unknown>;
  private currentToken?: string;
  private cachedAdminToken = "";
  private currentRole?: DefaultApiRole;

  reset(): void {
    this.currentResponse = undefined;
    this.currentToken = undefined;
    this.cachedAdminToken = "";
    this.currentRole = undefined;
  }

  setResponse(response: Cypress.Response<unknown>): void {
    this.currentResponse = response;
  }

  requireResponse(): Cypress.Response<unknown> {
    if (!this.currentResponse) {
      throw new Error("No API response recorded for this scenario");
    }
    return this.currentResponse;
  }

  readEnvelope(): ParsedApiEnvelope {
    return parseApiEnvelope(this.requireResponse());
  }

  get token(): string | undefined {
    return this.currentToken;
  }

  get adminToken(): string {
    return this.cachedAdminToken;
  }

  get role(): DefaultApiRole | undefined {
    return this.currentRole;
  }

  setToken(token: string | undefined): void {
    this.currentToken = token;
  }

  requireToken(): string {
    if (!this.currentToken) {
      throw new Error("No API token recorded for this scenario");
    }
    return this.currentToken;
  }

  ensureAdminToken(): Cypress.Chainable<string> {
    if (this.cachedAdminToken) {
      return cy.wrap(this.cachedAdminToken, { log: false });
    }
    return login("Admin").then((token) => {
      this.cachedAdminToken = token;
      return token;
    });
  }

  authenticateRole(role: DefaultApiRole): void {
    this.currentRole = role;
    if (role === "Guest") {
      this.currentToken = undefined;
      return;
    }
    if (role === "Admin") {
      this.ensureAdminToken().then((token) => {
        this.currentToken = token;
      });
      return;
    }
    login("Client").then((token) => {
      this.currentToken = token;
    });
  }
}

export const apiContext = new SharedApiContext();
