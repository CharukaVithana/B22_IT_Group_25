import {Before, Given, Then, When} from "@badeball/cypress-cucumber-preprocessor";
import {appPage} from "../../../main/ui/pages/app.page";
import {clientHeader} from "../../../main/ui/pages/client-header.page";
import {catalog, catalogPath, PlantCard} from "../../../main/ui/pages/plant-catalog.page";
import {createCatalog, deleteCatalog} from "../../support/plant-catalog";

const defaultClient = {
  username: Cypress.env("CLIENT_USERNAME") ?? "user",
  password: Cypress.env("CLIENT_PASSWORD") ?? "User@123",
};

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

const namesOf = (cards: PlantCard[]) => cards.map(({name}) => name);

function expectPathname(expected: string) {
  appPage.pathname().then(pathname => expect(pathname, "page path").to.equal(expected));
}

function expectSummary(expected: string) {
  catalog.readSummary().then(summary => expect(summary, "list summary").to.equal(expected));
}

Given("I open the Plant Catalog as a Guest", () => catalog.visit());

When("I log in as the default Client", () => {
  cy.loginToClientApp(defaultClient);
  catalog.visit();
});

Then("the Guest header shows Login and Register", () => {
  clientHeader.readAccountLinks().then(header => {
    expect(header).to.deep.equal({
      loginVisible: true,
      registerVisible: true,
      usernameVisible: false,
      purchasesVisible: false,
      logoutVisible: false,
      username: "",
    });
  });
});

Then("the Client header shows the username and account links", () => {
  clientHeader.readAccountLinks().then(header => {
    expect(header).to.deep.equal({
      loginVisible: false,
      registerVisible: false,
      usernameVisible: true,
      purchasesVisible: true,
      logoutVisible: true,
      username: defaultClient.username,
    });
  });
});

When(/^I visit \/client$/, () => catalog.visitClientHome());

Then("the Plant Catalog is displayed at its URL", () => {
  expectPathname(catalogPath);
  catalog.readTitleText().then(title => expect(title).to.equal("Plant Catalog"));
});

Then("page one shows twelve plants", () => {
  expectSummary("Showing 1–12 of 16 plants");
  catalog.readCards().then(cards => {
    expect(cards).to.have.length(12);
    firstPageIds = cards.map(({id}) => id);
  });
});

When("I go to page two", () => catalog.goToNextPage());

Then("page two shows the remaining four plants without duplicates", () => {
  expectSummary("Showing 13–16 of 16 plants");
  catalog.readCards().then(cards => {
    expect(cards).to.have.length(4);
    const allIds = [...firstPageIds, ...cards.map(({id}) => id)];
    expect(new Set(allIds).size, "different plants on both pages").to.equal(16);
  });
});

Then("the Aloe Vera card shows its expected details", () => {
  catalog.readCard("Aloe Vera").then(card => {
    expect(card.name).to.equal("Aloe Vera");
    expect(card.category).to.include("Succulent");
    expect(card.price).to.equal("12.50");
    expect(card.stockLabel).to.equal("In Stock");
    expect(card.stockColour).to.equal("green");
    expect(card.buyEnabled, "Buy button enabled").to.equal(true);
  });
});

Then("Boston Fern shows the orange Only 4 left badge and an enabled Buy button", () => {
  catalog.readCard("Boston Fern").then(card => {
    expect(card.stockLabel).to.equal("Only 4 left");
    expect(card.stockColour).to.equal("orange");
    expect(card.buyEnabled, "Buy button enabled").to.equal(true);
  });
});

Then("Jade Plant shows In Stock without a quantity and has an enabled Buy button", () => {
  catalog.readCard("Jade Plant").then(card => {
    expect(card.stockLabel).to.equal("In Stock");
    expect(card.stockColour).to.equal("green");
    expect(card.buyEnabled, "Buy button enabled").to.equal(true);
  });
});

Then("Basil Pot shows the red Out of Stock badge and a disabled Buy button", () => {
  catalog.readCard("Basil Pot").then(card => {
    expect(card.stockStatus).to.equal("OUT_OF_STOCK");
    expect(card.stockLabel).to.equal("Out of Stock");
    expect(card.stockColour).to.equal("red");
    expect(card.buyEnabled, "Buy button enabled").to.equal(false);
  });
});

Then("the page remains on the Plant Catalog", () => expectPathname(catalogPath));

When("I search for {string}", (text: string) => catalog.searchFor(text));

Then("only Boston Fern and Maidenhair Fern are shown", () => {
  catalog.readCards().then(cards => {
    expect(namesOf(cards)).to.deep.equal(["Boston Fern", "Maidenhair Fern"]);
  });
});

Then("the catalog shows No plants found", () => {
  catalog.readCards().then(cards => expect(cards).to.have.length(0));
  catalog.readEmptyMessage().then(message => expect(message).to.equal("No plants found"));
});

Then("the category filter shows the main categories and sub-categories", () => {
  catalog.readCategoryOptions().then(options => {
    expect(options).to.deep.equal([
      "All categories", "All Indoor", "Ferns", "Succulent", "All Outdoor", "Herbs",
    ]);
  });
});

When("I select the Indoor category group", () => catalog.filterByCategory("All Indoor"));

Then("the Indoor results span two pages and exclude Outdoor herbs", () => {
  expectSummary("Showing 1–12 of 14 plants");
  catalog.readCards().then(firstPage => {
    expect(firstPage).to.have.length(12);
    catalog.goToNextPage();
    expectSummary("Showing 13–14 of 14 plants");
    catalog.readCards().then(secondPage => {
      expect(secondPage).to.have.length(2);
      const allNames = namesOf([...firstPage, ...secondPage]);
      expect(allNames).to.include.members(["Boston Fern", "Maidenhair Fern"]);
      expect(allNames).not.to.include("Basil Pot");
      expect(allNames).not.to.include("Mint Pot");
    });
  });
});

When("I sort plants by price from high to low", () => catalog.sortBy("Price (high to low)"));

Then("the four highest-priced plants are in the expected order", () => {
  catalog.readUrlQuery().then(query => {
    expect(query).to.include("sortBy=price").and.to.include("sortDir=desc");
  });
  catalog.readCards().then(cards => {
    expect(cards).to.have.length(12);
    expect(cards.slice(0, 4).map(({name, price}) => [name, price])).to.deep.equal([
      ["Maidenhair Fern", "30.00"],
      ["Jade Plant", "25.00"],
      ["Boston Fern", "18.75"],
      ["Aloe Vera", "12.50"],
    ]);
  });
});

When("I choose Buy for Aloe Vera", () => catalog.buyPlant("Aloe Vera"));

Then("I am sent to the Client Login page", () => expectPathname("/client/login"));

When("I open Plant Details for Aloe Vera", () => catalog.openPlant("Aloe Vera"));

Then("Aloe Vera details show the expected category price and stock", () => {
  appPage.pathname().then(pathname => expect(pathname).to.match(/^\/client\/plants\/\d+$/));
  catalog.readDetails().then(details => {
    expect(details).to.deep.equal({
      name: "Aloe Vera",
      category: "Indoor > Succulent",
      price: "12.50",
      stockLabel: "In Stock",
      stockColour: "green",
      buyEnabled: true,
    });
  });
});

When("I open Plant Details for a missing plant ID", () => catalog.openPlantById(999999));

Then("the Plant not found message is displayed without details", () => {
  catalog.readNotFound().then(result => {
    expect(result).to.deep.equal({
      messageVisible: true,
      message: "Plant not found",
      detailsVisible: false,
    });
  });
});
