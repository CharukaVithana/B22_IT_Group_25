const search = '[data-testid="user-search"]';
const searchButton = '[data-testid="user-search-button"]';
const rows = "#users-body tr";
const empty = '[data-testid="users-empty"]';
const alert = '[data-testid="page-alert"]';
const dialog = '[data-testid="confirm-dialog"]';
const dialogMessage = '[data-testid="confirm-message"]';
const dialogConfirm = '[data-testid="confirm-ok"]';
const dialogCancel = '[data-testid="confirm-cancel"]';
const dialogClose = '[aria-label="Close"]';
const dialogBackdrop = ".modal-backdrop";

const row = (username: string) => cy.contains(rows, username);

function closeDialogWith(button: string) {
  return cy.get(dialog).should("have.focus").find(button).click()
    .then(() => cy.get(dialogBackdrop).should("not.exist"));
}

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
      .then(() => cy.get(dialog).should("be.visible"));
  },
  clickActivate: (username: string) => {
    cy.intercept("PATCH", "/api/admin/users/*/activate").as("activateUser");
    row(username).contains("button", "Activate").click();
    return cy.wait("@activateUser").then(() => undefined);
  },
  dialog: () => cy.get(dialog),
  dialogMessage: () => cy.get(dialogMessage),
  confirmDialog: () => {
    cy.intercept("PATCH", "/api/admin/users/*/deactivate").as("deactivateUser");
    return closeDialogWith(dialogConfirm).then(() => cy.wait("@deactivateUser")).then(() => undefined);
  },
  cancelDialog: () => closeDialogWith(dialogCancel).then(() => undefined),
  dismissDialog: () => closeDialogWith(dialogClose).then(() => undefined),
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
  readDialogMessage: () => cy.get(dialogMessage).then(($message) => $message.text().trim()),
  readDialogExists: () =>
    cy.get("body").then(($body) => $body.find(dialog).length > 0),
};
