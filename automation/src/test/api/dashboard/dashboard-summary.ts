import { When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { getDashboardSummary } from "../../../main/api/dashboard.client";
import { login } from "../../../main/api/categories.client";

let response: Cypress.Response<any>;

When("a Guest requests the dashboard summary", () => {
  getDashboardSummary().then((result) => {
    response = result;
  });
});

When("a Client requests the dashboard summary", () => {
  login("Client")
    .then((token) => getDashboardSummary(token))
    .then((result) => {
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

When("someone with a fake token requests the dashboard summary", () => {
  getDashboardSummary("fake-token").then((result) => {
    response = result;
  });
});