const rows = "#purchases-body tr";
const empty = '[data-testid="purchases-empty"]';

export const purchasesPage = {
  waitUntilLoaded: () => cy.get(rows).should("not.contain.text", "Loading"),
  cell: (plantName: string, column: "quantity" | "unit-price" | "total" | "date") =>
    cy.contains(rows, plantName).find(`.purchase-${column}`),
  emptyMessage: () => cy.get(empty),
  readCellText: (plantName: string, column: "quantity" | "unit-price" | "total" | "date") =>
    cy.contains(rows, plantName).find(`.purchase-${column}`).then(($cell) => $cell.text().trim()),
  readEmptyMessageExists: () =>
    cy.get("body").then(($body) => $body.find(empty).length > 0),
};
