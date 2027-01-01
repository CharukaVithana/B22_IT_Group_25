const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

export const salesPage = {
  visit: () => {
    cy.intercept("GET", "/api/admin/sales?*").as("loadSales");
    cy.visit("/admin/sales");
    cy.wait("@loadSales");
  },
  filterByDates: (from: string, to: string) => {
    byTestId("sale-sold-from").type(from);
    byTestId("sale-sold-to").type(to);
    byTestId("sale-search-button").click();
  },
  soldToError: () => byTestId("sale-sold-to-error"),
};