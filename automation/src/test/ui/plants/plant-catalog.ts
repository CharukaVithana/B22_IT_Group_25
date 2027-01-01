import {Before, Given, Then, When} from "@badeball/cypress-cucumber-preprocessor";
import {appPage} from "../../../main/ui/pages/app.page";
import {catalog, catalogPath} from "../../../main/ui/pages/plant-catalog.page";
import {createCatalog, deleteCatalog} from "../../support/plant-catalog";

let firstPageIds: string[] = [];

before(() => {
  createCatalog();
});

after(() => {
  deleteCatalog();
});

Before(() => {
  firstPageIds = [];
});

function visibleNames() {
  return catalog.cards().find(".plant-name").then(($names) =>
    Array.from($names, element => element.textContent?.trim() ?? ""),
  );
}

function visibleIds() {
  return catalog.cards().then(($cards) =>
    Array.from($cards, element => element.getAttribute("data-id") ?? ""),
  );
}

Given("I open the Plant Catalog as a Guest", () => catalog.visit());

When("I log in as the default Client", () => {
  const client = {
    username: Cypress.env("CLIENT_USERNAME") ?? "user",
    password: Cypress.env("CLIENT_PASSWORD") ?? "User@123",
  };
  return cy.loginToClientApp(client).then(() => catalog.visit());
});

Then("the Guest header shows Login and Register", () => {
  catalog.loginLink().should("be.visible");
  catalog.registerLink().should("be.visible");
  catalog.purchasesLink().should("not.exist");
  catalog.logout().should("not.exist");
  cy.get(".navbar").should("not.contain.text", "user");
});

Then("the Client header shows the username and account links", () => {
  cy.get(".navbar").should("contain.text", "user");
  catalog.purchasesLink().should("be.visible");
  catalog.logout().should("be.visible");
  catalog.loginLink().should("not.exist");
  catalog.registerLink().should("not.exist");
});

When(/^I visit \/client$/, () => cy.visit("/client"));

Then("the Plant Catalog is displayed at its URL", () => {
  appPage.waitForPathname(catalogPath);
  cy.get("main h1").should("have.text", "Plant Catalog");
});

Then("page one shows twelve plants", () => {
  catalog.cards().should("have.length", 12);
  catalog.summary().should("have.text", "Showing 1–12 of 16 plants");
  return visibleIds().then(ids => {
    expect(ids).to.have.length(12);
    firstPageIds = ids;
  });
});

When("I go to page two", () => catalog.nextPage().click());

Then("page two shows the remaining four plants without duplicates", () => {
  catalog.cards().should("have.length", 4);
  catalog.summary().should("have.text", "Showing 13–16 of 16 plants");
  return visibleIds().then(ids => {
    expect(ids).to.have.length(4);
    expect(ids).not.to.include.members(firstPageIds);
    expect(new Set([...firstPageIds, ...ids]).size).to.equal(16);
  });
});

Then("the Aloe Vera card shows its expected details", () => {
  catalog.card("Aloe Vera").within(() => {
    cy.get(".plant-name").should("have.text", "Aloe Vera");
    cy.get(".plant-category").should("contain.text", "Succulent");
    cy.get(".plant-price").should("have.text", "12.50");
    cy.get(".stock-badge").should("have.text", "In Stock").and("have.class", "text-bg-success");
    cy.get(".btn-buy").should("be.enabled");
  });
});

Then("Boston Fern shows the orange Only 4 left badge and an enabled Buy button", () => {
  catalog.card("Boston Fern").within(() => {
    cy.get(".stock-badge").should("have.text", "Only 4 left").and("have.class", "badge-orange");
    cy.get(".btn-buy").should("be.enabled");
  });
});

Then("Jade Plant shows In Stock without a quantity and has an enabled Buy button", () => {
  catalog.card("Jade Plant").within(() => {
    cy.get(".stock-badge").should("have.text", "In Stock").and("have.class", "text-bg-success");
    cy.get(".btn-buy").should("be.enabled");
  });
});

Then("Basil Pot shows the red Out of Stock badge and a disabled Buy button", () => {
  catalog.card("Basil Pot")
    .should("have.attr", "data-stock-status", "OUT_OF_STOCK")
    .within(() => {
      cy.get(".stock-badge").should("have.text", "Out of Stock").and("have.class", "text-bg-danger");
      cy.get(".btn-buy").should("be.disabled");
    });
});

Then("the page remains on the Plant Catalog", () => {
  appPage.waitForPathname(catalogPath);
});

When("I search for {string}", (text: string) => {
  catalog.search().clear().type(text);
  catalog.searchButton().click();
});

Then("only Boston Fern and Maidenhair Fern are shown", () => {
  catalog.cards().should("have.length", 2);
  return visibleNames().then(names => {
    expect(names).to.deep.equal(["Boston Fern", "Maidenhair Fern"]);
  });
});

Then("the catalog shows No plants found", () => {
  catalog.cards().should("have.length", 0);
  cy.contains("No plants found").should("be.visible");
});

Then("the category filter shows the main categories and sub-categories", () => {
  catalog.category().find("option").should("have.length", 6).then($options => {
    expect(Array.from($options, option => option.textContent?.trim())).to.deep.equal([
      "All categories", "All Indoor", "Ferns", "Succulent", "All Outdoor", "Herbs",
    ]);
  });
});

When("I select the Indoor category group", () => catalog.category().select("All Indoor"));

Then("the Indoor results span two pages and exclude Outdoor herbs", () => {
  catalog.summary().should("have.text", "Showing 1–12 of 14 plants");
  catalog.cards().should("have.length", 12);
  return visibleNames().then(firstPage => {
    expect(firstPage).to.include("Boston Fern", "Maidenhair Fern");
    expect(firstPage).not.to.include("Basil Pot", "Mint Pot");
    catalog.nextPage().click();
    catalog.summary().should("have.text", "Showing 13–14 of 14 plants");
    catalog.cards().should("have.length", 2);
    return visibleNames().then(secondPage => {
      const allNames = [...firstPage, ...secondPage];
      expect(allNames).to.have.length(14);
      expect(allNames).not.to.include("Basil Pot", "Mint Pot");
      expect(allNames).to.include("Boston Fern", "Maidenhair Fern");
    });
  });
});

When("I sort plants by price from high to low", () => {
  cy.intercept("GET", "/api/client/public/plants*").as("sortedCatalog");
  catalog.sort().select("Price (high to low)");
  cy.wait("@sortedCatalog").its("response.statusCode").should("equal", 200);
  cy.location("search").should("include", "sortBy=price").and("include", "sortDir=desc");
});

Then("the four highest-priced plants are in the expected order", () => {
  const expected = [
    ["Maidenhair Fern", "30.00"],
    ["Jade Plant", "25.00"],
    ["Boston Fern", "18.75"],
    ["Aloe Vera", "12.50"],
  ];
  catalog.cards().should("have.length", 12);
  catalog.cards().should($cards => {
    const actual = Array.from($cards.slice(0, 4), element => ({
      name: Cypress.$(element).find(".plant-name").text().trim(),
      price: Cypress.$(element).find(".plant-price").text().trim(),
    }));
    expect(actual).to.deep.equal(expected.map(([name, price]) => ({name, price})));
  });
});

When("I choose Buy for Aloe Vera", () => catalog.buyButton("Aloe Vera").click());

Then("I am sent to the Client Login page", () => {
  appPage.waitForPathname("/client/login");
});

When("I open Plant Details for Aloe Vera", () => catalog.plantLink("Aloe Vera").click());

Then("Aloe Vera details show the expected category price and stock", () => {
  cy.location("pathname").should("match", /^\/client\/plants\/\d+$/);
  catalog.detailName().should("have.text", "Aloe Vera");
  catalog.detailCategory().should("have.text", "Indoor > Succulent");
  catalog.detailPrice().should("have.text", "12.50");
  catalog.detailBadge().should("have.text", "In Stock").and("have.class", "text-bg-success");
  catalog.detailBuyButton().should("be.enabled");
});

When("I open Plant Details for a missing plant ID", () => cy.visit("/client/plants/999999"));

Then("the Plant not found message is displayed without details", () => {
  catalog.notFound().should("be.visible");
  catalog.notFoundMessage().should("have.text", "Plant not found");
  cy.get('[data-testid="plant-details"]').should("not.be.visible");
});
