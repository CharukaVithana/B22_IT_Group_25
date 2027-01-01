import {categories} from "../../api/categories.client";
import { confirmationDialog } from "./confirmation-dialog.page";

export const listPath = "/admin/categories";
const field = (id: string) => cy.get('[data-testid="' + id + '"]');
const optionLabels = (id: string) =>
  field(id).find("option").invoke("toArray").invoke("map", (option: HTMLOptionElement) => option.textContent);

function reloadList(alias: string, action: () => void, query?: Record<string, string>) {
  cy.intercept({
    method: "GET",
    pathname: categories,
    times: 1,
    ...(query ? {query} : {}),
  }).as(alias);
  action();
  return cy.wait("@" + alias);
}

export const form = {
  openAdd: () => cy.visit(listPath + "/add"),
  openEdit: (id: number | string) => cy.visit(listPath + "/edit/" + id),
  name: () => field("category-name"),
  enterName: (name: string) => field("category-name").clear().type(name),
  selectParent: (name: string) => field("category-parent").select(name),
  parentOptions: () => optionLabels("category-parent"),
  selectedParent: () => field("category-parent").find("option:selected").invoke("text"),
  saveDisabled: () => field("category-save").invoke("prop", "disabled"),
  submit: () => field("category-save").click(),
  holdNextSubmission: () => {
    let release!: () => void;
    const gate = new Cypress.Promise<void>(resolve => { release = resolve; });
    cy.intercept({method: "POST", pathname: categories, times: 1}, () => gate)
      .as("pendingCategorySave");
    return {release, waitForResponse: () => cy.wait("@pendingCategorySave")};
  },
  error: () => field("category-name-error"),
  breadcrumb: () => cy.get(".breadcrumb a"),
  title: () => field("page-title"),
  missing: () => field("category-not-found"),
  back: () => field("back-to-categories"),
  backToCategories: () => field("back-to-categories").click(),
  panel: () => field("category-form"),
};

export const list = {
  visit: (requestedSize?: number) => reloadList("categoryListVisit", () => {
    cy.visit(
      requestedSize === undefined
        ? listPath
        : listPath + "?size=" + requestedSize,
    );
  }),
  add: () => field("add-category").click(),
  search: () => field("category-search"),
  reset: () => reloadList("categoryReset", () => {
    field("category-reset-button").click();
  }, {page: "1", sortBy: "id", sortDir: "asc"}),
  filterByParent: (id: number) => {
    const parentId = String(id);
    return reloadList("categoryFilter", () => {
      field("category-parent-filter").select(parentId);
    }, {parentId});
  },
  filterOptions: () => optionLabels("category-parent-filter"),
  selectedFilter: () => field("category-parent-filter").find("option:selected").invoke("text"),
  readRows: () => cy.get<HTMLTableSectionElement>("#categories-body")
    .invoke("toArray")
    .invoke("flatMap", readCategoryRows) as Cypress.Chainable<ReturnType<typeof readCategoryRows>>,
  empty: () => field("categories-empty"),
  summary: () => field("list-summary"),
  pageButtons: () => field("pagination").find("button"),
  goToPage: (direction: "Previous" | "Next", page: number) =>
    reloadList("categoryPage", () => {
      field("pagination").contains("button", direction).click();
    }, {page: String(page)}),
  header: (key: string) => cy.get('th[data-sort="' + key + '"]'),
  sortBy: (key: string, direction: "asc" | "desc") =>
    reloadList("categorySort", () => {
      cy.get('th[data-sort="' + key + '"] button').click();
    }, {sortBy: key, sortDir: direction}),
  sortArrow: (key: string, direction: "ascending" | "descending") => {
    const icon = direction === "ascending" ? ".bi-arrow-up" : ".bi-arrow-down";
    return cy.get('th[data-sort="' + key + '"] ' + icon);
  },
  headers: () => cy.get("#categories-table th"),
  actionHeaderControls: () =>
    cy.contains("#categories-table th", "Actions").find("button, a"),
  actions: (id: number) =>
    cy.get('tr[data-id="' + id + '"]').find(".btn-edit, .btn-delete"),
  edit: (id: number) => cy.get('tr[data-id="' + id + '"] .btn-edit').click(),
  openDeleteDialog: (id: number) => {
    cy.get('tr[data-id="' + id + '"] .btn-delete').click();
    return confirmationDialog.waitUntilReady();
  },
  prompt: () => confirmationDialog.message(),
  cancel: () => confirmationDialog.cancelButton(),
  confirm: () => confirmationDialog.confirmButton(),
  confirmDeletion: (id: number) => {
    cy.intercept("DELETE", categories + "/" + id).as("categoryDelete");
    confirmationDialog.confirm();
    return cy.wait("@categoryDelete");
  },
  alert: () => field("page-alert").find(".alert"),
  dismiss: () => field("page-alert").find("button").click(),
  logo: () => field("brand-logo"),
  brand: () => cy.get(".navbar-brand"),
  username: () => field("nav-username"),
  logout: () => field("nav-logout"),
  logoutLabel: () => field("nav-logout").find("span"),
  logoutIcon: () => field("nav-logout").find("i"),
  nav: () => cy.get("#admin-sidebar"),
  activeNav: () => cy.get('#admin-menu [aria-current="page"]'),
  openNavigation: () => cy.get('[aria-label="Open navigation"]').click(),
  closeNavigation: () => cy.get('#admin-sidebar [aria-label="Close"]').click(),
  tableContainer: () => cy.get(".table-responsive"),
  scrollToActions: () => cy.get(".table-responsive").scrollTo("right"),
  searchFor: (text: string, mode: "button" | "enter") =>
    reloadList("categorySearch", () => {
      field("category-search").clear().type(text);
      if (mode === "enter") {
        field("category-search").type("{enter}");
      } else {
        field("category-search-button").click();
      }
    }, {search: text.trim()}),
};

function readCategoryRows(body: HTMLTableSectionElement) {
  return Array.from(body.querySelectorAll<HTMLTableRowElement>("tr[data-id]"), row => ({
    id: Number(row.cells[0].textContent),
    name: row.cells[1].textContent?.trim() ?? "",
    parent: row.cells[2].textContent?.trim() ?? "",
    actionsText: row.cells[3].textContent ?? "",
    visible: Cypress.dom.isVisible(row),
  }));
}
