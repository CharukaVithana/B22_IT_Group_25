import { appPage } from "./app.page";

const username = '[data-testid="login-username"]';
const password = '[data-testid="login-password"]';
const submit = '[data-testid="login-submit"]';
const alert = '[data-testid="login-alert"]';

export const loginPage = {
  open: (path: string) => {
    return cy.visit(path).then(() => cy.get(username).should("be.visible"));
  },
  username: () => cy.get(username),
  password: () => cy.get(password),
  submit: () => cy.get(submit).click(),
  readMessageText: () => cy.get(alert).then(($alert) => $alert.text().trim()),
  waitForPathname: (pathname: string) => appPage.waitForPathname(pathname),
  message: () => cy.get(alert),
};
