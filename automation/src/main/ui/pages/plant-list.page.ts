import { appPage } from "./app.page";
import { confirmationDialog } from "./confirmation-dialog.page";

export const plantListPath = "/admin/plants";
export const adminLoginPath = "/admin/login";

const SELECTORS = {
  addPlant: '[data-testid="add-plant"]',
  table: '[data-testid="plants-table"]',
  headers: "#plants-table thead th",
  tbody: "#plants-body",
  rows: "#plants-body tr[data-id]",
  empty: '[data-testid="plants-empty"]',
  pagination: '[data-testid="pagination"]',
  alert: '[data-testid="page-alert"] .alert',
  search: '[data-testid="plant-search"]',
  searchButton: '[data-testid="plant-search-button"]',
  categoryFilter: '[data-testid="plant-category-filter"]',
  plantForm: '[data-testid="plant-form"]',
  loginUsername: '[data-testid="login-username"]',
} as const;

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

export interface AddButtonInfo {
  visible: boolean;
  text: string;
}

export interface EmptyStateInfo {
  visible: boolean;
  text: string;
}

export interface AlertInfo {
  visible: boolean;
  text: string;
  isError: boolean;
}

export interface GuestRedirectState {
  pathname: string;
  tableExists: boolean;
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

function extractRenderedCount(body: unknown): number | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }
  const data = (body as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) {
    return undefined;
  }
  const content = (data as { content?: unknown }).content;
  return Array.isArray(content) ? content.length : undefined;
}

export class PlantListPage {
  private waitForTableRendered(expectedRenderedRows?: number): void {
    cy.get(SELECTORS.tbody).should("not.contain.text", "Loading");
    if (expectedRenderedRows === 0) {
      cy.get(SELECTORS.rows).should("not.exist");
      cy.get(SELECTORS.empty).should("be.visible");
    } else if (typeof expectedRenderedRows === "number") {
      cy.get(SELECTORS.rows).should("have.length", expectedRenderedRows);
    }
  }

  private waitForListReload(alias: string, action: () => void): void {
    cy.intercept("GET", "/api/admin/plants*").as(alias);
    action();
    cy.wait(`@${alias}`).then((interception) => {
      this.waitForTableRendered(extractRenderedCount(interception.response?.body));
    });
  }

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

  open(): void {
    this.waitForListReload("loadPlants", () => {
      cy.visit(plantListPath);
    });
  }

  openAsGuest(): void {
    cy.visit(plantListPath);
    cy.get(SELECTORS.loginUsername).should("be.visible");
  }

  openAddPlant(): void {
    cy.intercept("GET", "/api/admin/categories/sub").as("loadSubCategories");
    cy.get(SELECTORS.addPlant).click();
    cy.wait("@loadSubCategories");
    cy.get(SELECTORS.plantForm).should("be.visible");
  }

  openEditForPlant(id: number): void {
    cy.intercept("GET", `/api/admin/plants/${id}`).as("loadEditPlant");
    cy.intercept("GET", "/api/admin/categories/sub").as("loadSubCategories");
    cy.get(`#plants-body tr[data-id="${id}"] .btn-edit`).click();
    cy.wait("@loadEditPlant");
    cy.wait("@loadSubCategories");
    cy.get(SELECTORS.plantForm).should("be.visible");
  }

  searchByName(term: string): void {
    this.waitForListReload("searchPlants", () => {
      cy.get(SELECTORS.search).clear().type(term);
      cy.get(SELECTORS.searchButton).click();
    });
  }

  selectCategoryFilter(label: string): void {
    cy.get(SELECTORS.categoryFilter).find("option").should("have.length.greaterThan", 1);
    this.waitForListReload("filterPlants", () => {
      cy.get(SELECTORS.categoryFilter).select(label);
    });
  }

  sortBy(column: "name" | "price" | "quantity"): void {
    this.waitForListReload("sortPlants", () => {
      cy.get(`th[data-sort="${column}"] button`).click();
    });
  }

  goToPage(pageNumber: number): void {
    this.waitForListReload("paginatePlants", () => {
      cy.get(SELECTORS.pagination).contains("button", String(pageNumber)).click();
    });
  }

  openDeleteDialog(id: number): Cypress.Chainable<string> {
    cy.get(`#plants-body tr[data-id="${id}"] .btn-delete`).click();
    return confirmationDialog.waitUntilReady().then(() => confirmationDialog.readMessage());
  }

  cancelDelete(): void {
    confirmationDialog.cancel();
  }

  confirmDelete(): void {
    cy.intercept("DELETE", "/api/admin/plants/*").as("deletePlant");
    this.waitForListReload("reloadPlants", () => {
      confirmationDialog.confirm();
      cy.wait("@deletePlant");
    });
  }

  readPathname(): Cypress.Chainable<string> {
    return appPage.pathname();
  }

  readAddButton(): Cypress.Chainable<AddButtonInfo> {
    return cy.get(SELECTORS.addPlant).then(($btn) => ({
      visible: $btn.is(":visible"),
      text: $btn.text().trim(),
    }));
  }

  readHeaderLabels(): Cypress.Chainable<string[]> {
    return cy
      .get(SELECTORS.headers)
      .then(($headers) => Array.from($headers, (el) => el.textContent?.trim() ?? ""));
  }

  readRows(): Cypress.Chainable<PlantRowSnapshot[]> {
    return cy
      .get(SELECTORS.tbody)
      .should("not.contain.text", "Loading")
      .then(($tbody) => {
        const rows = Array.from($tbody.find("tr[data-id]")) as HTMLTableRowElement[];
        return rows.map(parseRow);
      });
  }

  readEmptyMessage(): Cypress.Chainable<EmptyStateInfo> {
    return cy.get(SELECTORS.empty).then(($el) => ({
      visible: $el.is(":visible"),
      text: $el.text().trim(),
    }));
  }

  readAlert(): Cypress.Chainable<AlertInfo> {
    return cy
      .get(SELECTORS.alert)
      .should("be.visible")
      .then(($alert) => ({
        visible: $alert.is(":visible"),
        text: $alert.text().trim(),
        isError: $alert.hasClass("alert-danger"),
      }));
  }

  readGuestRedirectState(): Cypress.Chainable<GuestRedirectState> {
    return appPage.pathname().then((pathname) =>
      cy.get("body").then(($body) => ({
        pathname,
        tableExists: $body.find(SELECTORS.table).length > 0,
      })),
    );
  }
}

export const plantListPage = new PlantListPage();
