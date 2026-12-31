export const plantListPath = "/admin/plants";
export const adminLoginPath = "/admin/login";

const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

export interface PlantRowSnapshot {
  id: number;
  name: string;
  categorySub: string;
  categoryMain: string;
  price: string;
  quantity: string;
  hasLowBadge: boolean;
  hasEditAction: boolean;
  hasDeleteAction: boolean;
}

function parseRow(row: HTMLTableRowElement): PlantRowSnapshot {
  const $row = Cypress.$(row);
  return {
    id: Number(row.getAttribute("data-id") ?? 0),
    name: $row.find(".plant-name").text().trim(),
    categorySub: $row.find(".category-sub").text().trim(),
    categoryMain: $row.find(".category-main").text().trim(),
    price: $row.find(".plant-price").text().trim(),
    quantity: $row.find(".quantity-value").text().trim(),
    hasLowBadge: $row.find(".badge-low").length > 0 && $row.find(".badge-low").text().trim() === "Low",
    hasEditAction: $row.find(".btn-edit").length > 0,
    hasDeleteAction: $row.find(".btn-delete").length > 0,
  };
}

export class PlantListPage {
  loginAsAdmin(): Cypress.Chainable<void> {
    return cy.loginToAdminApp();
  }

  clearAdminSession(): void {
    cy.clearLocalStorage();
    cy.clearCookies();
  }

  trackCreatedPlantIds(onCreated: (id: number) => void): void {
    cy.intercept("POST", "/api/admin/plants", (req) => {
      req.on("response", (res) => {
        const body = res.body as { data?: { id?: unknown } } | undefined;
        if (res.statusCode === 201 && typeof body?.data?.id === "number") {
          onCreated(body.data.id);
        }
      });
    });
  }

  visit(): void {
    cy.intercept("GET", "/api/admin/plants*").as("loadPlants");
    cy.visit(plantListPath);
    cy.wait("@loadPlants");
  }

  visitAsGuest(): void {
    cy.visit(plantListPath);
  }

  assertOnListPage(): void {
    cy.location("pathname").should("equal", plantListPath);
  }

  assertRedirectedToLogin(): void {
    cy.location("pathname").should("equal", adminLoginPath);
    byTestId("plants-table").should("not.exist");
  }

  addPlantButton() {
    return byTestId("add-plant");
  }

  clickAddPlant(): void {
    this.addPlantButton().click();
  }

  tableHeaders() {
    return cy.get("#plants-table thead th");
  }

  rows() {
    return cy.get<HTMLTableRowElement>("#plants-body tr[data-id]");
  }

  readRowSnapshots(): Cypress.Chainable<PlantRowSnapshot[]> {
    return this.rows().then(($rows) => Array.from($rows, parseRow));
  }

  readVisiblePlantNames(): Cypress.Chainable<string[]> {
    return cy
      .get("#plants-body")
      .should("not.contain.text", "Loading")
      .then(($tbody) =>
        Array.from($tbody.find("tr[data-id] .plant-name"), (el) => el.textContent?.trim() ?? ""),
      );
  }

  waitUntilPlantAbsent(name: string): Cypress.Chainable<string[]> {
    return cy
      .get("#plants-body")
      .should("not.contain.text", "Loading")
      .should(($tbody) => {
        const names = Array.from(
          $tbody.find("tr[data-id] .plant-name"),
          (el) => el.textContent?.trim() ?? "",
        );
        if (names.includes(name)) {
          throw new Error(`Waiting for "${name}" to be removed from table`);
        }
      })
      .then(($tbody) =>
        Array.from($tbody.find("tr[data-id] .plant-name"), (el) => el.textContent?.trim() ?? ""),
      );
  }

  assertRowCount(expected: number): void {
    if (expected === 0) {
      this.rows().should("not.exist");
    } else {
      this.rows().should("have.length", expected);
    }
  }

  emptyMessage() {
    return byTestId("plants-empty");
  }

  summary() {
    return byTestId("list-summary");
  }

  pagination() {
    return byTestId("pagination");
  }

  alert() {
    return byTestId("page-alert").find(".alert");
  }

  searchByName(term: string): void {
    cy.intercept("GET", "/api/admin/plants*").as("searchPlants");
    byTestId("plant-search").clear().type(term);
    byTestId("plant-search-button").click();
    cy.wait("@searchPlants");
  }

  selectCategoryFilter(label: string): void {
    cy.intercept("GET", "/api/admin/plants*").as("filterPlants");
    byTestId("plant-category-filter").find("option").should("have.length.greaterThan", 1);
    byTestId("plant-category-filter").select(label);
    cy.wait("@filterPlants");
  }

  clickSortHeader(column: "name" | "price" | "quantity"): void {
    cy.intercept("GET", "/api/admin/plants*").as("sortPlants");
    cy.get(`th[data-sort="${column}"] button`).click();
    cy.wait("@sortPlants");
  }

  goToPage(pageNumber: number): void {
    cy.intercept("GET", "/api/admin/plants*").as("paginatePlants");
    this.pagination().contains("button", String(pageNumber)).click();
    cy.wait("@paginatePlants");
  }

  clickEditForPlant(id: number): void {
    cy.get(`#plants-body tr[data-id="${id}"] .btn-edit`).click();
  }

  clickDeleteForPlant(id: number): void {
    cy.get(`#plants-body tr[data-id="${id}"] .btn-delete`).click();
  }

  confirmDialog() {
    return byTestId("confirm-dialog");
  }

  confirmMessage() {
    return byTestId("confirm-message");
  }

  waitForConfirmDialogReady(): void {
    this.confirmDialog()
      .should("be.visible")
      .and("have.class", "show")
      .and("have.css", "opacity", "1")
      .and(($el) => {
        const win = $el[0].ownerDocument.defaultView as
          | (Window & {
              bootstrap?: {
                Modal?: { getInstance: (el: Element) => { _isTransitioning?: boolean } | null };
              };
            })
          | null;
        const instance = win?.bootstrap?.Modal?.getInstance($el[0]);
        if (instance?._isTransitioning) {
          throw new Error("Waiting for confirmation dialog transition to finish");
        }
      });
  }

  cancelDelete(): void {
    byTestId("confirm-cancel").click();
    this.confirmDialog().should("not.be.visible");
  }

  confirmDelete(): void {
    cy.intercept("DELETE", "/api/admin/plants/*").as("deletePlant");
    cy.intercept("GET", "/api/admin/plants*").as("reloadPlants");
    byTestId("confirm-ok").click();
    cy.wait("@deletePlant");
    cy.wait("@reloadPlants");
  }
}

export const plantListPage = new PlantListPage();
