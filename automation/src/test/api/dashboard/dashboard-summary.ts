import { When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { getDashboardSummary } from "../../../main/api/dashboard.client";
import { login } from "../../../main/api/categories.client";
import { apiContext } from "../../support/api-context";

let response: Cypress.Response<any>;

function save(result: Cypress.Response<any>) {
  response = result;
  apiContext.setResponse(result);
}

When("a Guest requests the dashboard summary", () => {
  getDashboardSummary().then(save);
});

When("a Client requests the dashboard summary", () => {
  login("Client")
    .then((token) => getDashboardSummary(token))
    .then(save);
});

When("someone with a fake token requests the dashboard summary", () => {
  getDashboardSummary("fake-token").then(save);
});

When("an Admin requests the dashboard summary", () => {
  login("Admin")
    .then((token) => getDashboardSummary(token))
    .then(save);
});

Then("the summary shows categories, plants, sales and users", () => {
  const { categories, plants, sales, users } = response.body.data;

  expect(categories.mainCategories).to.be.a("number").and.at.least(0);
  expect(categories.subCategories).to.be.a("number").and.at.least(0);
  expect(plants.total).to.be.a("number").and.at.least(0);
  expect(plants.lowStock).to.be.a("number").and.at.most(plants.total);
  expect(sales.total).to.be.a("number").and.at.least(0);
  expect(sales.revenue).to.be.a("number").and.at.least(0);
  expect(users.total).to.equal(users.active + users.inactive);
});