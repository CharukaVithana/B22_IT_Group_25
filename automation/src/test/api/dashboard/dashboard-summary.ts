import { When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { getDashboardSummary } from "../../../main/api/dashboard.client";
import { login } from "../../../main/api/categories.client";

let response: Cypress.Response<any>;

When("a Guest requests the dashboard summary", () => {
  getDashboardSummary().then((result) => {
    response = result;
  });
});

Then("the response is {int} with message {string}", (status: number, message: string) => {
  expect(response.status).to.equal(status);
  expect(response.body.success).to.equal(status < 300);
  expect(response.body.message).to.equal(message);
});

Then("no dashboard data is returned", () => {
  expect(response.body.data == null).to.equal(true);
});

When("a Client requests the dashboard summary", () => {
  login("Client")
    .then((token) => getDashboardSummary(token))
    .then((result) => {
      response = result;
    });
});

When("someone with a fake token requests the dashboard summary", () => {
  getDashboardSummary("fake-token").then((result) => {
    response = result;
  });
});

When("an Admin requests the dashboard summary", () => {
  login("Admin")
    .then((token) => getDashboardSummary(token))
    .then((result) => {
      response = result;
    });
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