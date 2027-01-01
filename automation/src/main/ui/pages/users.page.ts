import { confirmationDialog } from "./confirmation-dialog.page";

const search = '[data-testid="user-search"]';
const searchButton = '[data-testid="user-search-button"]';
const rows = "#users-body tr";
const empty = '[data-testid="users-empty"]';
const alert = '[data-testid="page-alert"]';

const row = (username: string) => cy.contains(rows, username);

export const usersPage = {
  open: () => {
    return cy.visit("/admin/users").then(() => cy.get(rows).should("not.contain.text", "Loading"));
  },
  searchFor: (text: string) => {
    cy.intercept("GET", "/api/admin/users?*").as("userList");
    cy.get(search).clear().type(text);
    cy.get(searchButton).click();
    return cy.wait("@userList").then(() => undefined);
  },
  openAndFind: (username: string) => {
    return usersPage.open()
      .then(() => usersPage.searchFor(username))
      .then(() => row(username).should("be.visible"))
      .then(() => undefined);
  },
  searchBox: () => cy.get(search),
  message: () => cy.get(alert),
  emptyMessage: () => cy.get(empty),
  rows: () => cy.get(rows),
  row,
  statusOf: (username: string) => row(username).find(".user-status .badge"),
  actionsFor: (username: string) => row(username).find("button, a"),
  clickDeactivate: (username: string) => {
    return row(username).contains("button", "Deactivate").click()
      .then(() => confirmationDialog.waitUntilReady());
  },
  clickActivate: (username: string) => {
    cy.intercept("PATCH", "/api/admin/users/*/activate").as("activateUser");
    row(username).contains("button", "Activate").click();
    return cy.wait("@activateUser").then(() => undefined);
  },
  dialog: () => confirmationDialog.dialog(),
  dialogMessage: () => confirmationDialog.message(),
  confirmDialog: () => {
    cy.intercept("PATCH", "/api/admin/users/*/deactivate").as("deactivateUser");
    return confirmationDialog.confirm().then(() => cy.wait("@deactivateUser")).then(() => undefined);
  },
  cancelDialog: () => confirmationDialog.cancel(),
  readSearchText: () => cy.get(search).then(($input) => String($input.val() ?? "")),
  readEmptyMessage: () => cy.get(empty).then(($message) => $message.text().trim()),
  readMessage: () => cy.get(alert).then(($message) => $message.text().trim()),
  readStatus: (username: string) =>
    row(username).find(".user-status .badge").then(($badge) => ({
      text: $badge.text().trim(),
      color: $badge.css("background-color"),
    })),
  readRow: (username: string) =>
    row(username).then(($row) => ({
      username: $row.find(".user-username").text().trim(),
      fullName: $row.find(".user-fullname").text().trim(),
      email: $row.find(".user-email").text().trim(),
    })),
  readActions: (username: string) =>
    row(username)
      .find("button, a")
      .then(($actions) => ({ count: $actions.length, text: $actions.text().trim() })),
  readDialogMessage: () => confirmationDialog.readMessage(),
  readDialogExists: () => confirmationDialog.exists(),
};
