const username = '[data-testid="header-username"]';
const login = '[data-testid="header-login"]';
const register = '[data-testid="header-register"]';
const purchases = '[data-testid="header-my-purchases"]';
const logout = '[data-testid="header-logout"]';

export const clientHeader = {
  username: () => cy.get(username),
  loginLink: () => cy.get(login),
  registerLink: () => cy.get(register),
  purchasesLink: () => cy.get(purchases),
  logoutButton: () => cy.get(logout),
  openPurchases: () => cy.get(purchases).click(),
  readAccountLinks: () =>
    cy.get("body").then(($body) => {
      const visible = (selector: string) => $body.find(selector).is(":visible");
      return {
        loginVisible: visible(login),
        registerVisible: visible(register),
        usernameVisible: visible(username),
        purchasesVisible: visible(purchases),
        logoutVisible: visible(logout),
        username: $body.find(username).text().trim(),
      };
    }),
};
