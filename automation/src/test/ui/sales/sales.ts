import {
  Before,
  Given,
  When,
  Then,
} from "@badeball/cypress-cucumber-preprocessor";
import { Plant } from "../../../main/api/plants.client";
import { plantListPage } from "../../../main/ui/pages/plant-list.page";
import { salesPage } from "../../../main/ui/pages/sales.page";
import { sellPlantPage } from "../../../main/ui/pages/sell-plant.page";
import { PlantWorld } from "../../support/plants";
import {
  seedClientPurchase,
  seedSalePlant,
  sriLankaDay,
} from "../../support/sales";

const red = "rgb(220, 53, 69)";

const oneDay = 24 * 60 * 60 * 1000;

let world: PlantWorld;
let plant: Plant;
let adminSaleId: number;
let clientSaleId: number;

Before(() => {
  world = new PlantWorld();
});

afterEach(() => {
  world.clean();
});

Given("I am logged in as the Admin", () => {
  cy.loginToAdminApp();
});

Given("I am on the Sales page", () => {
  salesPage.visit();
});

Given("I am on the Sell Plant page", () => {
  sellPlantPage.visit();
});

When("I filter sales from {string} to {string}", (from: string, to: string) => {
  salesPage.filterByDates(from, to);
});

When("I submit the sale", () => {
  sellPlantPage.submit();
});

Then("the Sold to error is {string}", (message: string) => {
  salesPage.soldToError().should("be.visible").and("have.text", message);
});

Then("the sales list is not filtered by those dates", () => {
  cy.location("search")
    .should("not.contain", "soldFrom")
    .and("not.contain", "soldTo");
});

Then("the Plant error is {string} in red", (message: string) => {
  sellPlantPage
    .plantError()
    .should("have.text", message)
    .and("have.css", "color", red);
});

Then("the Quantity error is {string} in red", (message: string) => {
  sellPlantPage
    .quantityError()
    .should("have.text", message)
    .and("have.css", "color", red);
});

Then("I stay on the Sell Plant page and no sale is created", () => {
  cy.location("pathname").should("equal", "/admin/sales/new");
  sellPlantPage.saleRequests().should("have.length", 0);
});

// ---- Test data ----

const sellAsAdmin = (quantity: number) =>
  cy
    .then(() => world.seedSaleForPlant(plant.name, quantity))
    .then((id) => {
      adminSaleId = id;
    });

Given(
  "a plant priced {float} has {int} in stock",
  (price: number, stock: number) => {
    seedSalePlant(world, price, stock).then((created) => {
      plant = created;
    });
  },
);

Given("the Admin has made {int} sales of that plant", (count: number) => {
  Cypress._.times(count, () => sellAsAdmin(1));
});

Given("the Admin has sold {int} of that plant", (quantity: number) => {
  sellAsAdmin(quantity);
});

Given(
  "the Admin has sold {int}, {int} and {int} of that plant",
  (a: number, b: number, c: number) => {
    [a, b, c].forEach((quantity) => sellAsAdmin(quantity));
  },
);

Given(
  "the Admin has sold {int} and the Client has bought {int} of that plant",
  (sold: number, bought: number) => {
    sellAsAdmin(sold);
    cy.then(() => seedClientPurchase(world, plant, bought)).then((id) => {
      clientSaleId = id;
    });
  },
);

// Other tests may have sales, so this gives the page an empty list instead of deleting them.
Given("the system has no sales", () => {
  cy.intercept("GET", "/api/admin/sales?*", {
    success: true,
    message: "Sales retrieved successfully",
    data: {
      content: [],
      page: 1,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    },
  });
});

// ---- Sales page ----

When("I open the Sales page", () => {
  salesPage.visit();
});

When("I search the sales for that plant", () => {
  salesPage.searchFor(plant.name);
});

When("I search the sales for {string}", (text: string) => {
  salesPage.searchFor(text);
});

When("I filter the sales by customer type {string}", (type: string) => {
  salesPage.filterByCustomerType(type);
});

When("I filter the sales made today", () => {
  const today = sriLankaDay(Date.now());
  salesPage.filterByDates(today, today);
});

When("I filter the sales made yesterday", () => {
  const yesterday = sriLankaDay(Date.now() - oneDay);
  salesPage.filterByDates(yesterday, yesterday);
});

When("I sort by Total price", () => {
  salesPage.sortByTotalPrice();
});

When("I delete the Admin sale and confirm", () => {
  salesPage.clickDelete(adminSaleId);
  plantListPage.waitForConfirmDialogReady();
  salesPage.confirmDelete();
});

Then("the columns are {string}", (columns: string) => {
  salesPage.headers().should(($headers) => {
    const names = Array.from($headers, (header) => header.textContent?.trim());
    expect(names.join(", ")).to.equal(columns);
  });
});

Then(
  "{int} sales are shown, newest first, with more pages",
  (count: number) => {
    salesPage.rows().should("have.length", count);
    salesPage.soldDates().should(($dates) => {
      const times = Array.from($dates, (date) => Date.parse(date.title));
      expect(times).to.deep.equal([...times].sort((a, b) => b - a));
    });
    salesPage.pagination().contains("button", "2").should("be.visible");
  },
);

Then("every sale has a Delete button", () => {
  salesPage.rows().each(($row) => {
    cy.wrap($row).contains("button", "Delete").should("exist");
  });
});

Then("the Sell Plant button is shown", () => {
  salesPage
    .sellPlantButton()
    .should("be.visible")
    .and("contain.text", "Sell Plant");
});

Then("the Admin sale shows the customer {string}", (customer: string) => {
  salesPage.readSale(adminSaleId).then((sale) => {
    expect(sale.customer).to.equal(customer);
  });
});

Then("the Client purchase shows the Client's username", () => {
  const username = Cypress.env("CLIENT_USERNAME") ?? "user";
  salesPage.readSale(clientSaleId).then((sale) => {
    expect(sale.customer).to.equal(username);
  });
});

Then("no sales are listed and the message is {string}", (message: string) => {
  salesPage.emptyMessage().should("be.visible").and("have.text", message);
  salesPage.rows().should("not.exist");
});

Then("the Admin sale is listed and the Client purchase is not", () => {
  salesPage.row(clientSaleId).should("not.exist");
  salesPage.row(adminSaleId).should("be.visible");
});

Then("the Client purchase is listed and the Admin sale is not", () => {
  salesPage.row(adminSaleId).should("not.exist");
  salesPage.row(clientSaleId).should("be.visible");
});

Then("the Admin sale is listed", () => {
  salesPage.row(adminSaleId).should("be.visible");
});

Then("the Admin sale is not listed", () => {
  salesPage.row(adminSaleId).should("not.exist");
});

Then("every listed customer is {string}", (customer: string) => {
  salesPage.customerNames().each(($name) => {
    expect($name.text()).to.equal(customer);
  });
});

Then("no listed customer is {string}", (customer: string) => {
  salesPage.customerNames().each(($name) => {
    expect($name.text()).not.to.equal(customer);
  });
});

Then("every listed sale was made today", () => {
  const today = sriLankaDay(Date.now());
  salesPage.soldDates().should(($dates) => {
    const days = Array.from($dates, (date) =>
      sriLankaDay(Date.parse(date.title)),
    );
    expect(days.every((day) => day === today)).to.equal(true);
  });
});

Then("the total prices are {string}", (prices: string) => {
  salesPage.totalPrices().should(($prices) => {
    const shown = Array.from($prices, (price) => price.textContent);
    expect(shown.join(", ")).to.equal(prices);
  });
});

Then("the message {string} is shown", (message: string) => {
  salesPage.message().should("be.visible").and("contain.text", message);
});

Then(
  "the Plants page shows a quantity of {int} for that plant",
  (quantity: number) => {
    plantListPage.visit();
    plantListPage.searchByName(plant.name);
    plantListPage.rows().should("have.length", 1);
    plantListPage.readRowSnapshots().then(([row]) => {
      expect(row.quantity).to.equal(String(quantity));
    });
  },
);

// ---- Sell Plant page ----

When("I enter a quantity of {int} for that plant", (quantity: number) => {
  sellPlantPage.choosePlant(plant.id);
  sellPlantPage.enterQuantity(quantity);
});

When("I cancel the sale", () => {
  sellPlantPage.cancel();
});

Then("the chosen plant shows a stock of {int}", (stock: number) => {
  sellPlantPage
    .chosenPlant()
    .should("have.text", `${plant.name} (Stock: ${stock})`);
});

Then(
  "I return to the Sales page with the message {string}",
  (message: string) => {
    sellPlantPage.waitForSale().then(({ response }) => {
      adminSaleId = response!.body.data.id;
      world.createdSaleIds.push(adminSaleId);
    });
    cy.location("pathname").should("equal", "/admin/sales");
    salesPage.message().should("contain.text", message);
  },
);

Then(
  "the new sale shows quantity {int}, total {string} and customer {string}",
  (quantity: number, total: string, customer: string) => {
    salesPage.readSale(adminSaleId).then((sale) => {
      expect(sale).to.deep.equal({
        plant: plant.name,
        quantity: String(quantity),
        total,
        customer,
      });
    });
  },
);

Then("I return to the Sales page and no sale is created", () => {
  cy.location("pathname").should("equal", "/admin/sales");
  sellPlantPage.saleRequests().should("have.length", 0);
});
