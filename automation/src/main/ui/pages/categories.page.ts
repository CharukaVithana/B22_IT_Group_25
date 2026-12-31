export const listPath = "/admin/categories";
export const field = (id: string) => cy.get('[data-testid="' + id + '"]');

export const form = {
  openAdd: () => cy.visit(listPath + "/add"),
  openEdit: (id: number | string) => cy.visit(listPath + "/edit/" + id),
  name: () => field("category-name"),
  parent: () => field("category-parent"),
  save: () => field("category-save"),
  error: () => field("category-name-error"),
  breadcrumb: () => cy.get(".breadcrumb a"),
  title: () => field("page-title"),
  missing: () => field("category-not-found"),
  back: () => field("back-to-categories"),
  panel: () => field("category-form"),
};

export const list = {
  visit: () => cy.visit(listPath),
  add: () => field("add-category").click(),
  search: () => field("category-search"),
  submit: () => field("category-search-button").click(),
  reset: () => field("category-reset-button").click(),
  filter: () => field("category-parent-filter"),
  rows: () => cy.get<HTMLTableRowElement>("#categories-body tr[data-id]"),
  empty: () => field("categories-empty"),
  summary: () => field("list-summary"),
  pages: () => field("pagination"),
  header: (key: string) => cy.get('th[data-sort="' + key + '"]'),
  headers: () => cy.get("#categories-table th"),
  actions: (id: number) => cy.get('tr[data-id="' + id + '"]').find(".btn-edit, .btn-delete"),
  edit: (id: number) => cy.get('tr[data-id="' + id + '"] .btn-edit').click(),
  openDeleteDialog: (id: number) => cy.document().then(doc => {
    // Bootstrap ignores hide requests while the modal is opening.
    const shown = new Cypress.Promise<void>(resolve => {
      doc.addEventListener("shown.bs.modal", () => resolve(), {once: true});
    });
    cy.get('tr[data-id="' + id + '"] .btn-delete').click();
    return cy.wrap(shown, {log: false});
  }),
  dialog: () => field("confirm-dialog"),
  prompt: () => field("confirm-message"),
  cancel: () => field("confirm-cancel"),
  confirm: () => field("confirm-ok"),
  alert: () => field("page-alert").find(".alert"),
  dismiss: () => field("page-alert").find("button").click(),
  logo: () => field("brand-logo"),
  brand: () => cy.get(".navbar-brand"),
  username: () => field("nav-username"),
  logout: () => field("nav-logout"),
  nav: () => cy.get("#admin-sidebar"),
  activeNav: () => cy.get('#admin-menu [aria-current="page"]'),
  menu: () => cy.get('[aria-label="Open navigation"]'),
  closeMenu: () => cy.get('#admin-sidebar [aria-label="Close"]'),
  tableContainer: () => cy.get(".table-responsive"),
};
