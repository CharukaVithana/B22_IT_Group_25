export interface PurchaseRowData {
  plantName: string;
  quantity: string;
  unitPrice: string;
  totalPrice: string;
  purchaseDate: string;
}

export class MyPurchasesPage {
  private readonly path = "/client/purchases";
  private readonly tableBody = "#purchases-body";
  private readonly pageAlert = '[data-testid="page-alert"]';
  private readonly listSummary = '[data-testid="list-summary"]';
  private readonly pagination = '[data-testid="pagination"]';
  private readonly quantityHeader = 'th[data-sort="quantity"]';
  private readonly browsePlantsLink = 'a[href="/client/plants"]';
  private readonly emptyMessage = '[data-testid="purchases-empty"]';

  visit(): void {
    cy.visit(this.path);
    this.waitUntilLoaded();
  }

  waitUntilLoaded(): void {
    cy.location("pathname").should("equal", this.path);
    cy.get(this.tableBody).should("be.visible");
    cy.get(this.tableBody).should("not.contain.text", "Loading…");
  }

  readPageAlert(): Cypress.Chainable<string> {
    return cy.get(this.pageAlert).then(($el) => $el.text().trim());
  }

  readSummary(): Cypress.Chainable<string> {
    return cy.get(this.listSummary).then(($el) => $el.text().trim());
  }

  readRows(): Cypress.Chainable<PurchaseRowData[]> {
    return cy.get(`${this.tableBody} tr`).then(($rows) =>
      Array.from($rows, (tr) => {
        const cells = Array.from(tr.querySelectorAll("td"), (td) => td.textContent?.trim() ?? "");
        return {
          plantName: cells[0] ?? "",
          quantity: cells[1] ?? "",
          unitPrice: cells[2] ?? "",
          totalPrice: cells[3] ?? "",
          purchaseDate: cells[4] ?? "",
        };
      }),
    );
  }

  clickQuantitySort(): void {
    cy.intercept("GET", "/api/client/purchases*").as("loadPurchases");
    cy.get(this.quantityHeader).find("button").should("be.visible").click();
    cy.wait("@loadPurchases");
    this.waitUntilLoaded();
  }

  readQuantitySortDirection(): Cypress.Chainable<string> {
    return cy.get(this.quantityHeader).then(($th) => {
      return ($th.attr("aria-sort") ?? $th.attr("data-dir") ?? $th.text()).trim();
    });
  }

  clickNextPage(): void {
    cy.intercept("GET", "/api/client/purchases*").as("loadPurchases");
    cy.get(this.pagination).contains("button", "Next").should("be.visible").click();
    cy.wait("@loadPurchases");
    this.waitUntilLoaded();
  }

  readEmptyState(): Cypress.Chainable<{
    bodyText: string;
    browsePlantsVisible: boolean;
  }> {
    return cy.get(this.tableBody).should("be.visible").then(($body) => {
      const $browse = $body.find(this.browsePlantsLink);
      return {
        bodyText: $body.text().trim(),
        browsePlantsVisible: $browse.length > 0 && $browse.is(":visible"),
      };
    });
  }

  clickBrowsePlants(): void {
    cy.get(this.tableBody).find(this.browsePlantsLink).should("be.visible").click();
  }

  readCellText(
    plantName: string,
    column: "quantity" | "unit-price" | "total" | "date",
  ): Cypress.Chainable<string> {
    return cy
      .contains(`${this.tableBody} tr`, plantName)
      .find(`.purchase-${column}`)
      .then(($cell) => $cell.text().trim());
  }

  readEmptyMessageExists(): Cypress.Chainable<boolean> {
    return cy.get("body").then(($body) => $body.find(this.emptyMessage).length > 0);
  }
}
