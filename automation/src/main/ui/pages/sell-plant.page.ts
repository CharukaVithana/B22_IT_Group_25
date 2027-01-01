const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

export const sellPlantPage = {
  visit: () => {
    cy.intercept("POST", "/api/admin/sales").as("createSale");
    cy.visit("/admin/sales/new");
  },
  submit: () => byTestId("sell-submit").click(),
  plantError: () => byTestId("sell-plant-error"),
  quantityError: () => byTestId("sell-quantity-error"),
  saleRequests: () => cy.get("@createSale.all"),
  choosePlant: (id: number) => byTestId("sell-plant-select").select(String(id)),
  chosenPlant: () => byTestId("sell-plant-select").find("option:selected"),
  enterQuantity: (quantity: number) =>
    byTestId("sell-quantity").clear().type(String(quantity)),
  cancel: () => byTestId("sell-cancel").click(),
  waitForSale: () => cy.wait("@createSale"),
};
