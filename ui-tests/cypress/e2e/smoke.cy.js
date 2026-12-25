describe("QA Training App - UI Smoke Check", () => {
  it("loads the client plant catalog page", () => {
    cy.visit("/client/plants");
    cy.get("body").should("be.visible");
  });
});
