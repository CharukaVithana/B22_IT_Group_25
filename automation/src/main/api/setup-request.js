/**
 * Sends a setup request and returns the "data" part of the response. A failed cy.request prints the request
 * headers and body, so failures are reported here without the token or password.
 */
export const send = ({ method = 'GET', url, body, token, headers = {} }) =>
  cy
    .request({
      method,
      url,
      body,
      headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers,
      failOnStatusCode: false,
      log: false,
    })
    .then(({ status, body: response }) => {
      if (status < 200 || status > 299) {
        throw new Error(`${method} ${url} failed with HTTP ${status}: ${response?.message}`);
      }
      return cy.wrap(response.data ?? null, { log: false });
    });
