import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { salesPage } from "../../../main/ui/pages/sales.page";
import { sellPlantPage } from "../../../main/ui/pages/sell-plant.page";

const red = "rgb(220, 53, 69)";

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
  cy.location("search").should("not.contain", "soldFrom").and("not.contain", "soldTo");
});

Then("the Plant error is {string} in red", (message: string) => {
  sellPlantPage.plantError().should("have.text", message).and("have.css", "color", red);
});

Then("the Quantity error is {string} in red", (message: string) => {
  sellPlantPage.quantityError().should("have.text", message).and("have.css", "color", red);
});

Then("I stay on the Sell Plant page and no sale is created", () => {
  cy.location("pathname").should("equal", "/admin/sales/new");
  sellPlantPage.saleRequests().should("have.length", 0);
});