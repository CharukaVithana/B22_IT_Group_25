const username = '[data-testid="login-username"]';
const password = '[data-testid="login-password"]';
const submit = '[data-testid="login-submit"]';
const alert = '[data-testid="login-alert"]';

export const loginPage = {
  clientPath: "/client/login",
  adminPath: "/admin/login",
  open: (path: string) => {
    return cy.visit(path).then(() => cy.get(username).should("be.visible"));
  },
  username: () => cy.get(username),
  password: () => cy.get(password),
  submit: () => cy.get(submit).click(),
  readMessageText: () => cy.get(alert).then(($alert) => $alert.text().trim()),
  waitForPathname: (pathname: string) => cy.location("pathname").should("equal", pathname),
  loginAs: (user: string, secret: string) =>
    cy.get(username).clear().type(user)
      .then(() => cy.get(password).clear().type(secret))
      .then(() => cy.get(submit).click()),
  message: () => cy.get(alert),
};
