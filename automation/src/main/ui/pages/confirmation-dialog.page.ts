const DIALOG_SELECTOR = '[data-testid="confirm-dialog"]';
const MESSAGE_SELECTOR = '[data-testid="confirm-message"]';
const CONFIRM_SELECTOR = '[data-testid="confirm-ok"]';
const CANCEL_SELECTOR = '[data-testid="confirm-cancel"]';
const BACKDROP_SELECTOR = ".modal-backdrop";

type BootstrapWindow = Window & {
  bootstrap?: {
    Modal?: { getInstance: (el: Element) => { _isTransitioning?: boolean } | null };
  };
};

export const confirmationDialog = {
  dialog: () => cy.get(DIALOG_SELECTOR),
  message: () => cy.get(MESSAGE_SELECTOR),
  confirmButton: () => cy.get(CONFIRM_SELECTOR),
  cancelButton: () => cy.get(CANCEL_SELECTOR),

  waitUntilReady: () =>
    cy
      .get(DIALOG_SELECTOR)
      .should("be.visible")
      .and("have.class", "show")
      .and("have.css", "opacity", "1")
      .and(($el) => {
        const win = $el[0].ownerDocument.defaultView as BootstrapWindow | null;
        const instance = win?.bootstrap?.Modal?.getInstance($el[0]);
        if (instance?._isTransitioning) {
          throw new Error("Waiting for confirmation dialog transition to finish");
        }
      }),

  confirm: () =>
    confirmationDialog
      .waitUntilReady()
      .then(() => cy.get(CONFIRM_SELECTOR).click())
      .then(() => cy.get(BACKDROP_SELECTOR).should("not.exist"))
      .then(() => cy.get(DIALOG_SELECTOR).should("not.be.visible"))
      .then(() => undefined),

  cancel: () =>
    confirmationDialog
      .waitUntilReady()
      .then(() => cy.get(CANCEL_SELECTOR).click())
      .then(() => cy.get(BACKDROP_SELECTOR).should("not.exist"))
      .then(() => cy.get(DIALOG_SELECTOR).should("not.be.visible"))
      .then(() => undefined),

  readMessage: () => cy.get(MESSAGE_SELECTOR).then(($message) => $message.text().trim()),

  exists: () => cy.get("body").then(($body) => $body.find(DIALOG_SELECTOR).length > 0),
};
