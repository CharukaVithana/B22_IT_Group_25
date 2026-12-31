import { When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { getDashboardSummary } from "../../../main/api/dashboard.client";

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