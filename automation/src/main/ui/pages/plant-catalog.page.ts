export const catalogPath = "/client/plants";
const field = (id: string) => cy.get('[data-testid="' + id + '"]');

const card = (name: string) =>
  cy.get('[data-testid="plant-grid"] .plant-card').filter(
    (_, element) => Cypress.$(element).find(".plant-name").text().trim() === name,
  );

export const catalog = {
  visit: () => cy.visit(catalogPath),
  title: () => field("page-title"),
  readTitleText: () => field("page-title").then(($title) => $title.text().trim()),
  cards: () => cy.get('[data-testid="plant-grid"] .plant-card'),
  card,
  loginLink: () => cy.get('a[href="/client/login"]'),
  registerLink: () => cy.get('a[href="/client/register"]'),
  purchasesLink: () => cy.get('a[href="/client/purchases"]'),
  logout: () => cy.contains("button", "Logout"),
  search: () => field("catalog-search"),
  category: () => field("catalog-category-filter"),
  sort: () => field("catalog-sort"),
  searchButton: () => field("catalog-search-button"),
  summary: () => field("list-summary"),
  nextPage: () => cy.get('[aria-label="Next page"]'),
  badge: (name: string) => card(name).find(".stock-badge"),
  buyButton: (name: string) => card(name).find(".btn-buy"),
  plantLink: (name: string) => card(name).find(".plant-name"),
  detailName: () => field("plant-name"),
  detailCategory: () => field("plant-category"),
  detailPrice: () => field("plant-price"),
  detailBadge: () => field("stock-badge"),
  detailBuyButton: () => field("buy-button"),
  notFound: () => field("plant-not-found"),
  notFoundMessage: () => field("not-found-message"),
};
