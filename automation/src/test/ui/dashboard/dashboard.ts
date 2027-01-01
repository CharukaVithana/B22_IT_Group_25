import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { dashboardPage } from "../../../main/ui/pages/dashboard.page";
import { loginPage } from "../../../main/ui/pages/login.page";

Given("I am on the Admin login page", () => {
  loginPage.open("/admin/login");
});

When("I log in as the Admin", () => {
  cy.fixture("admin").then((admin) => {
    loginPage.username().type(Cypress.env("ADMIN_USERNAME") ?? admin.username);
    loginPage
      .password()
      .type(Cypress.env("ADMIN_PASSWORD") ?? admin.password, { log: false });
    loginPage.submit();
  });
});

When("I open the dashboard without logging in", () => {
  dashboardPage.visit();
});

Then("the dashboard opens with Dashboard highlighted in the menu", () => {
  loginPage.waitForPathname("/admin/dashboard");
  dashboardPage.activeMenuItem().should("have.text", "Dashboard");
});

Then("the Categories, Plants, Sales and Client Users cards are shown", () => {
  dashboardPage
    .cardTitles()
    .should("be.visible")
    .then(($titles) => {
      const titles = Array.from($titles, (title) => title.textContent);
      expect(titles).to.deep.equal([
        "Categories",
        "Plants",
        "Sales",
        "Client Users",
      ]);
    });
  dashboardPage
    .totalSales()
    .invoke("text")
    .should("match", /^[\d,]+$/);
});

Then("the Admin login page is shown", () => {
  loginPage.waitForPathname("/admin/login");
  loginPage.username().should("be.visible");
});

Then("no dashboard data is shown", () => {
  dashboardPage.totalSales().should("not.exist");
});

When("I click View users on the dashboard", () => {
  loginPage.waitForPathname("/admin/dashboard");
  dashboardPage.openUsers();
});

Then("the Users page opens", () => {
  loginPage.waitForPathname("/admin/users");
});
