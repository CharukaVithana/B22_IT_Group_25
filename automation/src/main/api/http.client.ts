/** Shared HTTP client wrapper around Cypress's cy.request() — zero assertions inside clients. */
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string>;
}

export function apiRequest<T = any>(
  method: Cypress.HttpMethod,
  url: string,
  token?: string,
  body?: object,
  qs?: Record<string, string | number>,
): Cypress.Chainable<Cypress.Response<ApiResponse<T>>> {
  return cy.request<ApiResponse<T>>({
    method,
    url,
    body,
    qs,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    failOnStatusCode: false,
    log: false,
  });
}
