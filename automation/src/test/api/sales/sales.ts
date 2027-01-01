import { Before, Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { login, request } from "../../../main/api/categories.client";
import { deleteSale, getPlant, Plant, plantsEndpoint } from "../../../main/api/plants.client";
import { listAdminSales } from "../../../main/api/purchases.client";
import { sellPlant } from "../../../main/api/sales.client";
import { PlantWorld } from "../../support/plants";

let token: string;
let response: Cypress.Response<any>;
let world: PlantWorld;
let plant: Plant;
let saleId: number;

Before(() => {
  world = new PlantWorld();
});

afterEach(() => {
  world.clean();
});

const save = (result: Cypress.Response<any>) => {
  response = result;
};

Given("I have an Admin token", () => {
  login("Admin").then((value) => {
    token = value;
  });
});

When("I request the sales list", () => {
  listAdminSales(token).then(save);
});

When("I request sales from {string} to {string}", (soldFrom: string, soldTo: string) => {
  listAdminSales(token, { soldFrom, soldTo }).then(save);
});

When("I submit an empty sale", () => {
  sellPlant(token, {}).then(save);
});

When("I sell {int} of plant ID {int}", (quantity: number, plantId: number) => {
  sellPlant(token, { plantId, quantity }).then(save);
});

When("I delete sale ID {int}", (id: number) => {
  deleteSale(token, id).then(save);
});

Then("the response is {int} with message {string}", (status: number, message: string) => {
  expect(response.status).to.equal(status);
  expect(response.body.success).to.equal(status < 300);
  expect(response.body.message).to.equal(message);
});

Then("the {string} error is {string}", (field: string, message: string) => {
  expect(response.body.errors[field]).to.equal(message);
});

Then("at most 10 sales are returned, newest first", () => {
  const dates = response.body.data.content.map((sale: any) => Date.parse(sale.soldDate));
  const newestFirst = [...dates].sort((a, b) => b - a);

  expect(dates.length).to.be.at.most(10);
  expect(dates).to.deep.equal(newestFirst);
});

Then("every sale shows its plant, quantity, prices, date and customer", () => {
  response.body.data.content.forEach((sale: any) => {
    expect(sale).to.include.keys(
      "plantName", "quantity", "unitPrice", "totalPrice", "soldDate", "customer",
    );
  });
});


const sellThatPlant = (quantity: number) =>
  sellPlant(token, { plantId: plant.id, quantity }).then((result) => {
    save(result);
    if (result.status === 201) {
      saleId = result.body.data.id;
      world.createdSaleIds.push(saleId);
    }
  });

Given("a plant priced {float} has {int} in stock", (price: number, stock: number) => {
  const number = Cypress._.random(10000, 99999);
  const main = `Main${number}`;
  const sub = `Sub${number}`;

  world.seedCategory(main);
  cy.then(() => world.seedCategory(sub, main));
  cy.then(() => world.seedPlant(`Sale Plant ${number}`, sub, price, stock)).then((created) => {
    plant = created;
  });
});

Given("I have already sold {int} of that plant", (quantity: number) => {
  sellThatPlant(quantity).then(() => {
    expect(response.status).to.equal(201);
  });
});

When("I sell {float} of that plant", (quantity: number) => {
  sellThatPlant(quantity);
});

When("I delete that sale", () => {
  deleteSale(token, saleId).then(save);
});

Then(
  "the sale shows quantity {int}, unit price {float}, total price {float} and customer {string}",
  (quantity: number, unitPrice: number, totalPrice: number, customer: string) => {
    expect(response.body.data).to.include({ quantity, unitPrice, totalPrice, customer });
  },
);

Then("the plant stock is {int}", (stock: number) => {
  getPlant(token, plant.id).then((result: Cypress.Response<any>) => {
    expect(result.status).to.equal(200);
    expect(result.body.data.quantity).to.equal(stock);
  });
});

Then("the plant is not in the in-stock list", () => {
  request("GET", `${plantsEndpoint}/in-stock`, token).then((result) => {
    const ids = result.body.data.map((item: Plant) => item.id);
    expect(result.status).to.equal(200);
    expect(ids).not.to.include(plant.id);
  });
});

const sriLankaDay = (time: number) =>
  new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
const oneDay = 24 * 60 * 60 * 1000;

const requestSalesOf = (day: string) =>
  listAdminSales(token, { soldFrom: day, soldTo: day }).then(save);

const listedIds = () => response.body.data.content.map((sale: any) => sale.id);

When("I request the sales made today", () => {
  requestSalesOf(sriLankaDay(Date.now()));
});

When("I request the sales made yesterday", () => {
  requestSalesOf(sriLankaDay(Date.now() - oneDay));
});

Then("that sale is in the list", () => {
  expect(listedIds()).to.include(saleId);
});

Then("that sale is not in the list", () => {
  expect(listedIds()).not.to.include(saleId);
});

Then("every sale in the list was made today", () => {
  const today = sriLankaDay(Date.now());

  response.body.data.content.forEach((sale: any) => {
    expect(sriLankaDay(Date.parse(sale.soldDate))).to.equal(today);
  });
});