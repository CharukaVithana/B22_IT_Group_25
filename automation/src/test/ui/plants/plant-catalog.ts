import {Before, DataTable, Given, Then, When} from "@badeball/cypress-cucumber-preprocessor";
import {appPage} from "../../../main/ui/pages/app.page";
import {clientHeader} from "../../../main/ui/pages/client-header.page";
import {catalog, catalogPath, PlantCard} from "../../../main/ui/pages/plant-catalog.page";
import {createCatalog, deleteCatalog} from "../../support/plant-catalog";

interface PageSeen {
  summary: string;
  cards: PlantCard[];
}

let pagesSeen: PageSeen[] = [];
let clientUsername = "";

before(() => {
  createCatalog();
});

after(() => {
  deleteCatalog();
});

Before(() => {
  pagesSeen = [];
  clientUsername = "";
});

const namesOf = (cards: PlantCard[]) => cards.map(({name}) => name);

function expectPathname(expected: string) {
  appPage.pathname().then(pathname => expect(pathname, "page path").to.equal(expected));
}

function rememberPage() {
  catalog.readSummary().then(summary => {
    catalog.readCards().then(cards => {
      pagesSeen.push({summary, cards});
    });
  });
}

const cardsSeen = () => pagesSeen.flatMap(({cards}) => cards);

/** Uses the same words as the tables in the feature file. */
const stockAndBuy = (plant: {stockLabel: string; stockColour: string; buyEnabled: boolean}) => ({
  "stock": plant.stockLabel,
  "badge colour": plant.stockColour,
  "Buy button": plant.buyEnabled ? "enabled" : "disabled",
});

Given("I open the Plant Catalog as a Guest", () => catalog.visit());

// A new account for this scenario only. The global afterEach in main/support/e2e.js deactivates it.
When("I log in as a newly registered Client", () => {
  cy.registerClient().then(client => {
    clientUsername = client.username;
    cy.loginToClientApp(client);
  });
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
      username: clientUsername,
    });
  });
});

When(/^I visit \/client$/, () => catalog.visitClientHome());

Then("the Plant Catalog is displayed at its URL", () => {
  expectPathname(catalogPath);
  catalog.readTitleText().then(title => expect(title).to.equal("Plant Catalog"));
});

When("I browse both pages of the catalog", () => {
  rememberPage();
  catalog.goToNextPage();
  rememberPage();
});

Then("the pages show:", (table: DataTable) => {
  const actual = pagesSeen.map(({summary, cards}) => ({plants: String(cards.length), summary}));
  expect(actual).to.deep.equal(table.hashes());
});

Then("no plant appears twice", () => {
  const ids = cardsSeen().map(({id}) => id);
  expect(new Set(ids).size, "number of different plants").to.equal(ids.length);
});

Then("the {string} card shows:", (name: string, table: DataTable) => {
  const {category, ...expected} = table.rowsHash();
  catalog.readCard(name).then(card => {
    expect(card.category).to.include(category);
    expect({price: card.price, ...stockAndBuy(card)}).to.deep.equal(expected);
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

Then("the category filter shows:", (table: DataTable) => {
  catalog.readCategoryOptions().then(options => expect(options).to.deep.equal(table.raw().flat()));
});

When("I filter the catalog by {string}", (category: string) => catalog.filterByCategory(category));

Then("the results include {string} and {string}", (first: string, second: string) => {
  expect(namesOf(cardsSeen())).to.include.members([first, second]);
});

Then("the results do not include {string} or {string}", (first: string, second: string) => {
  const names = namesOf(cardsSeen());
  expect(names, "plants on the pages").not.to.be.empty;
  expect(names).not.to.include(first);
  expect(names).not.to.include(second);
});

When("I sort plants by price from high to low", () => catalog.sortBy("Price (high to low)"));

Then("the first plants on the page are:", (table: DataTable) => {
  const expected = table.hashes();
  catalog.readCards().then(cards => {
    expect(cards).to.have.length(12);
    const actual = cards.slice(0, expected.length).map(({name, price}) => ({name, price}));
    expect(actual).to.deep.equal(expected);
  });
});

Then("the page address contains {string} and {string}", (first: string, second: string) => {
  catalog.readUrlQuery().then(query => {
    expect(query).to.include(first);
    expect(query).to.include(second);
  });
});

When("I choose Buy for Aloe Vera", () => catalog.buyPlant("Aloe Vera"));

Then("I am sent to the Client Login page", () => expectPathname("/client/login"));

When("I open Plant Details for Aloe Vera", () => catalog.openPlant("Aloe Vera"));

Then("the plant details show:", (table: DataTable) => {
  appPage.pathname().then(pathname => expect(pathname).to.match(/^\/client\/plants\/\d+$/));
  catalog.readDetails().then(details => {
    const {name, category, price} = details;
    expect({name, category, price, ...stockAndBuy(details)}).to.deep.equal(table.rowsHash());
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
