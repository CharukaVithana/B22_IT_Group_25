import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { login } from "../../../main/api/categories.client";
import { deleteSale } from "../../../main/api/plants.client";
import { listAdminSales } from "../../../main/api/purchases.client";
import { sellPlant } from "../../../main/api/sales.client";

let token: string;
let response: Cypress.Response<any>;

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