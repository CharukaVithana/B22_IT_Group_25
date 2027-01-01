import { confirmationDialog } from "./confirmation-dialog.page";

const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

function waitForList(action: () => void) {
  cy.intercept("GET", "/api/admin/sales?*").as("reloadSales");
  action();
  cy.wait("@reloadSales");
}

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
  searchFor: (text: string) =>
    waitForList(() => {
      byTestId("sale-search").clear().type(text);
      byTestId("sale-search-button").click();
    }),
  filterByCustomerType: (type: string) =>
    waitForList(() => {
      byTestId("sale-customer-type").select(type);
    }),
  sortByTotalPrice: () =>
    waitForList(() => {
      cy.get('th[data-sort="totalPrice"] button').click();
    }),
  headers: () => cy.get("#sales-table th"),
  rows: () => cy.get("#sales-body tr[data-id]"),
  row: (id: number) => cy.get(`#sales-body tr[data-id="${id}"]`),
  readSale: (id: number) =>
    salesPage.row(id).then(($row) => ({
      plant: $row.find(".sale-plant").text(),
      quantity: $row.find(".sale-quantity").text(),
      total: $row.find(".sale-total").text(),
      customer: $row.find(".sale-customer").text(),
    })),
  customerNames: () => cy.get("#sales-body .sale-customer"),
  soldDates: () => cy.get("#sales-body .sale-date"),
  totalPrices: () => cy.get("#sales-body .sale-total"),
  emptyMessage: () => byTestId("sales-empty"),
  message: () => byTestId("page-alert"),
  pagination: () => byTestId("pagination"),
  sellPlantButton: () => byTestId("sell-plant"),
  clickDelete: (id: number) =>
    cy.get(`#sales-body tr[data-id="${id}"] .btn-delete`).click(),
  confirmDelete: () =>
    waitForList(() => {
      confirmationDialog.confirm();
    }),
};
