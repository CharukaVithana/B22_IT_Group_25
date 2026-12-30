import { categories } from "../../api/categories.client";

export const CATEGORY_LIST_PATH = "/admin/categories";

const testId = (id: string) => cy.get(`[data-testid="${id}"]`);

export const categoryListPage = {
  visit: () => cy.visit(CATEGORY_LIST_PATH),
  visitUrl: (url: string) => cy.visit(url),
  reload: () => cy.reload(),
  goBack: () => cy.go("back"),
  setViewport: (width: number, height: number) => cy.viewport(width, height),
  title: () => cy.title(),
  pathname: () => cy.location("pathname"),
  searchQuery: () => cy.location("search"),
  currentUrl: () => cy.url(),
  loginAsAdmin: () => cy.loginToAdminApp(),
  trackCreatedIds: (onCreated: (statusCode: number, data: any) => void) => {
    cy.intercept("POST", categories, (req) => {
      req.on("response", (res) => onCreated(res.statusCode, res.body?.data));
    });
  },
  add: () => testId("add-category").click(),
  search: () => testId("category-search"),
  submit: () => testId("category-search-button").click(),
  reset: () => testId("category-reset-button").click(),
  filter: () => testId("category-parent-filter"),
  rows: () => cy.get<HTMLTableRowElement>("#categories-body tr[data-id]"),
  empty: () => testId("categories-empty"),
  summary: () => testId("list-summary"),
  pages: () => testId("pagination"),
  header: (key: string) => cy.get(`th[data-sort="${key}"]`),
  headers: () => cy.get("#categories-table th"),
  edit: (id: number) => cy.get(`tr[data-id="${id}"] .btn-edit`).click(),
  remove: (id: number) => cy.get(`tr[data-id="${id}"] .btn-delete`).click(),
  dialog: () => testId("confirm-dialog"),
  prompt: () => testId("confirm-message"),
  cancel: () => testId("confirm-cancel"),
  confirm: () => testId("confirm-ok"),
  alert: () => testId("page-alert").find(".alert"),
  dismiss: () => testId("page-alert").find("button").click(),
  logo: () => testId("brand-logo"),
  brand: () => cy.get(".navbar-brand"),
  username: () => testId("nav-username"),
  logout: () => testId("nav-logout"),
  nav: () => cy.get("#admin-sidebar"),
  activeNav: () => cy.get('#admin-menu [aria-current="page"]'),
  menu: () => cy.get('[aria-label="Open navigation"]'),
  closeMenu: () => cy.get('#admin-sidebar [aria-label="Close"]'),
  tableContainer: () => cy.get(".table-responsive"),
};
