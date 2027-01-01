export const catalogPath = "/client/plants";

export type StockColour = "green" | "orange" | "red" | "unknown";

export interface PlantCard {
  id: string;
  name: string;
  category: string;
  price: string;
  stockStatus: string;
  stockLabel: string;
  stockColour: StockColour;
  buyEnabled: boolean;
}

export interface PlantDetails {
  name: string;
  category: string;
  price: string;
  stockLabel: string;
  stockColour: StockColour;
  buyEnabled: boolean;
}

// Locators are not exported, so a test can only use the methods in "catalog" below.
const byTestId = (id: string) => `[data-testid="${id}"]`;
const pageTitle = byTestId("page-title");
const searchInput = byTestId("catalog-search");
const searchButton = byTestId("catalog-search-button");
const categoryFilter = byTestId("catalog-category-filter");
const sortList = byTestId("catalog-sort");
const listSummary = byTestId("list-summary");
const emptyMessage = byTestId("catalog-empty");
const nextPageButton = '[aria-label="Next page"]';

const plantGrid = byTestId("plant-grid");
const plantCard = ".plant-card";
const cardName = ".plant-name";
const cardCategory = ".plant-category";
const cardPrice = ".plant-price";
const cardBadge = ".stock-badge";
const cardBuyButton = ".btn-buy";

const detailsLoading = "#loading";
const detailsBox = byTestId("plant-details");
const detailsName = byTestId("plant-name");
const detailsCategory = byTestId("plant-category");
const detailsPrice = byTestId("plant-price");
const detailsBadge = byTestId("stock-badge");
const detailsBuyButton = byTestId("buy-button");
const notFoundBox = byTestId("plant-not-found");
const notFoundText = byTestId("not-found-message");

const textOf = ($element: JQuery<HTMLElement>) => $element.text().trim();

function stockColour($badge: JQuery<HTMLElement>): StockColour {
  if ($badge.hasClass("text-bg-success")) return "green";
  if ($badge.hasClass("badge-orange")) return "orange";
  if ($badge.hasClass("text-bg-danger")) return "red";
  return "unknown";
}

function toCard(element: HTMLElement): PlantCard {
  const $card = Cypress.$(element);
  return {
    id: $card.attr("data-id") ?? "",
    name: textOf($card.find(cardName)),
    category: textOf($card.find(cardCategory)),
    price: textOf($card.find(cardPrice)),
    stockStatus: $card.attr("data-stock-status") ?? "",
    stockLabel: textOf($card.find(cardBadge)),
    stockColour: stockColour($card.find(cardBadge)),
    buyEnabled: $card.find(cardBuyButton).is(":enabled"),
  };
}

const findCard = (name: string) =>
  cy.get(`${plantGrid} ${plantCard}`).filter(
    (_, element) => textOf(Cypress.$(element).find(cardName)) === name,
  );

/** Runs an action that reloads the plant list, then waits until the reloaded plants are on the screen. */
function waitForPlantsAfter(action: () => void): void {
  // times: 1 makes each wait use its own request, not one left over from an earlier action.
  cy.intercept({ method: "GET", url: "/api/client/public/plants*", times: 1 }).as("catalogPlants");
  action();
  cy.wait("@catalogPlants").then(({ response }) => {
    const plants: Array<{ id: number }> = response?.body?.data?.content ?? [];
    const loadedIds = plants.map(({ id }) => String(id)).join(",");
    cy.get(plantGrid).should(($grid) => {
      const shownIds = Array.from($grid.find(plantCard), (card) => card.getAttribute("data-id")).join(",");
      if ($grid.text().includes("Loading") || shownIds !== loadedIds) {
        throw new Error("Waiting for the plant list to finish loading");
      }
    });
  });
}

/** The details page hides its loading text when it shows the plant or the not-found message. */
function waitForDetails(): void {
  cy.get(detailsLoading).should("have.class", "d-none");
}

export const catalog = {
  // User actions. Each one returns only when the page is ready.
  visit: () => waitForPlantsAfter(() => cy.visit(catalogPath)),
  visitClientHome: () => waitForPlantsAfter(() => cy.visit("/client")),
  searchFor: (text: string) =>
    waitForPlantsAfter(() => {
      cy.get(searchInput).clear().type(text);
      cy.get(searchButton).click();
    }),
  filterByCategory: (label: string) => waitForPlantsAfter(() => cy.get(categoryFilter).select(label)),
  sortBy: (label: string) => waitForPlantsAfter(() => cy.get(sortList).select(label)),
  goToNextPage: () => waitForPlantsAfter(() => cy.get(nextPageButton).click()),
  buyPlant: (name: string) => {
    findCard(name).find(cardBuyButton).click();
    cy.location("pathname").should("not.equal", catalogPath);
  },
  openPlant: (name: string) => {
    findCard(name).find(cardName).click();
    waitForDetails();
  },
  openPlantById: (id: number) => {
    cy.visit(`${catalogPath}/${id}`);
    waitForDetails();
  },

  // Values from the page. The test decides if they are correct.
  readTitleText: () => cy.get(pageTitle).then(textOf),
  readSummary: () => cy.get(listSummary).then(textOf),
  readUrlQuery: () => cy.location("search"),
  readCards: (): Cypress.Chainable<PlantCard[]> =>
    cy.get(plantGrid).then(($grid) => Array.from($grid.find(plantCard), toCard)),
  readCard: (name: string): Cypress.Chainable<PlantCard> => findCard(name).then(($card) => toCard($card[0])),
  readEmptyMessage: () => cy.get(plantGrid).then(($grid) => textOf($grid.find(emptyMessage).filter(":visible"))),
  readCategoryOptions: (): Cypress.Chainable<string[]> =>
    cy.get(categoryFilter).then(($filter) =>
      Array.from($filter.find("option"), (option) => option.textContent?.trim() ?? ""),
    ),
  readDetails: (): Cypress.Chainable<PlantDetails> =>
    cy.get(detailsBox).then(($details) => ({
      name: textOf($details.find(detailsName)),
      category: textOf($details.find(detailsCategory)),
      price: textOf($details.find(detailsPrice)),
      stockLabel: textOf($details.find(detailsBadge)),
      stockColour: stockColour($details.find(detailsBadge)),
      buyEnabled: $details.find(detailsBuyButton).is(":enabled"),
    })),
  readNotFound: () =>
    cy.get("main").then(($main) => ({
      messageVisible: $main.find(notFoundBox).is(":visible"),
      message: textOf($main.find(notFoundText)),
      detailsVisible: $main.find(detailsBox).is(":visible"),
    })),
};
