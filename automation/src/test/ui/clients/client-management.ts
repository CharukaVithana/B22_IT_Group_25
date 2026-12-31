import { Before, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { ClientRegistration } from "../../../main/api/auth.client";
import { appPage } from "../../../main/ui/pages/app.page";
import { clientHeader } from "../../../main/ui/pages/client-header.page";
import { loginPage } from "../../../main/ui/pages/login.page";
import { catalog } from "../../../main/ui/pages/plant-catalog.page";
import { purchasesPage } from "../../../main/ui/pages/purchases.page";
import { registerPage, RegistrationField } from "../../../main/ui/pages/register.page";
import { usersPage } from "../../../main/ui/pages/users.page";
import { ClientWorld } from "../../support/client-world";

const ACTIVE_GREEN = "rgb(25, 135, 84)";
const INACTIVE_GREY = "rgb(108, 117, 125)";
const SUCCESS_MESSAGE = "Registration successful. Please log in.";
const ERROR_RED = "rgb(220, 53, 69)";
let world: ClientWorld;

Before(() => {
  world = new ClientWorld();
});

function currentClient(): ClientRegistration {
  if (!world.client) {
    throw new Error("This scenario has no registered client");
  }
  return world.client;
}

function createAndLogInClient() {
  return cy.registerClient().then((client) => {
    world.client = client;
    return cy.loginToClientApp(client).then(() => catalog.visit());
  });
}

function registerThroughPage(details: ClientRegistration) {
  world.client = details;
  return registerPage.registerAs(details);
}

function showError(field: RegistrationField, message: string) {
  return registerPage.errorFor(field).should(($error) => {
    expect($error).to.be.visible;
    expect($error.text().trim()).to.equal(message);
    expect($error.css("color")).to.equal(ERROR_RED);
  });
}

function assertPathname(expected: string) {
  return appPage.waitForPathname(expected)
    .then(() => appPage.pathname())
    .then((pathname) => {
      expect(pathname).to.equal(expected);
    });
}

Given("a registered client is logged in to the Client App", createAndLogInClient);

Given("a guest is on the Registration page", () => registerPage.open());

Given("a client with an existing username is registered", () =>
  cy.registerClient().then((client) => {
    world.client = client;
  }),
);

Given("a client is registered and the admin is logged in", () =>
  cy.registerClient().then((client) => {
    world.client = client;
    return cy.loginToAdminApp();
  }),
);

Given("an inactive client is registered and the admin is logged in", () =>
  cy.registerClient().then((client) => {
    world.client = client;
    return cy.loginToAdminApp().then(() => cy.changeUserStatus(client.username, "deactivate"));
  }),
);

Given("a registered client has an earlier purchase", () =>
  cy.registerClient().then((client) => {
    world.client = client;
    return cy.fixture("purchase").then((purchase: PurchaseSetup) =>
      cy.buyPlantAs(client, purchase).then((result) => {
        world.purchase = result;
      }),
    );
  }),
);

Given("a client is registered through the API without the browser header", () =>
  cy.registerClient({ headers: {} }).then((client) => {
    world.client = client;
  }),
);

When("the client opens the Registration page", () => registerPage.visit());

When("the guest registers with valid details", () =>
  cy.newClientDetails().then((details) => {
    world.client = details;
    return registerPage.readInputType("password")
      .then((type) => expect(type).to.equal("password"))
      .then(() => registerPage.readInputType("confirmPassword"))
      .then((type) => expect(type).to.equal("password"))
      .then(() => registerPage.fillIn(details))
      .then(() => registerPage.readInputValue("fullName"))
      .then((value) => expect(value).to.equal(details.fullName))
      .then(() => registerPage.readInputValue("email"))
      .then((value) => expect(value).to.equal(details.email))
      .then(() => registerPage.readInputValue("username"))
      .then((value) => expect(value).to.equal(details.username))
      .then(() => registerPage.submit());
  }),
);

When("the guest submits the empty form", () => registerPage.submit());

When("the guest submits a mismatched password", () =>
  cy.newClientDetails().then((details) =>
    registerThroughPage({ ...details, confirmPassword: "Kasun@124" }),
  ),
);

When("the guest registers with spaces around Full Name, Email and Username", () =>
  cy.newClientDetails().then((details) =>
    registerThroughPage({
      ...details,
      fullName: `  ${details.fullName}  `,
      email: `  ${details.email}  `,
      username: `  ${details.username}  `,
    }),
  ),
);

When("the guest enters a trailing space in the password only", () =>
  cy.newClientDetails().then((details) => {
    world.client = details;
    const entered = { ...details, password: `${details.password} ` };
    return registerPage.fillIn(entered)
      .then(() => registerPage.readInputType("password"))
      .then((type) => expect(type).to.equal("password"))
      .then(() => registerPage.readInputType("confirmPassword"))
      .then((type) => expect(type).to.equal("password"))
      .then(() => registerPage.readInputValue("password"))
      .then((value) => expect(value).to.equal(entered.password))
      .then(() => registerPage.submit());
  }),
);

When("a guest registers with that username in upper case", () =>
  cy.newClientDetails().then((details) =>
    registerThroughPage({ ...details, username: currentClient().username.toUpperCase() }),
  ),
);

When("the admin opens the user list and searches for the admin account", () => {
  usersPage.openAndFind(currentClient().username);
  usersPage.searchFor("admin@qatraining.local");
});

When("the admin changes the client's status from Active to Inactive", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.readActions(username))
    .then((actions) => {
      expect(actions.count).to.equal(1);
      expect(actions.text).to.contain("Deactivate");
    })
    .then(() => cy.changeUserStatus(username, "deactivate"))
    .then(() => usersPage.openAndFind(username));
});

When("the admin searches for a missing user", () => {
  usersPage.open();
  usersPage.searchFor("zzz999");
});

When("the admin opens and cancels the deactivation confirmation", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.clickDeactivate(username))
    .then(() => usersPage.readDialogMessage())
    .then((message) => expect(message).to.equal(`Are you sure you want to deactivate ${username}?`))
    .then(() => usersPage.cancelDialog());
});

When("the admin confirms client deactivation", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.clickDeactivate(username))
    .then(() => usersPage.readDialogMessage())
    .then((message) => expect(message).to.equal(`Are you sure you want to deactivate ${username}?`))
    .then(() => usersPage.confirmDialog());
});

When("the admin activates the client", () => {
  const username = currentClient().username;
  usersPage.openAndFind(username);
  usersPage.clickActivate(username);
});

When("the admin deactivates the client and the client opens Purchases", () =>
  cy.changeUserStatus(currentClient().username, "deactivate")
    .then(() => clientHeader.openPurchases()),
);

When("the admin deactivates and reactivates the client", () => {
  const username = currentClient().username;
  return cy.changeUserStatus(username, "deactivate").then(() =>
    cy.changeUserStatus(username, "activate"),
  );
});

When("the client logs in again and opens Purchases", () => {
  const client = currentClient();
  return cy.loginToClientApp(client).then(() => {
    catalog.visit();
    clientHeader.openPurchases();
    purchasesPage.waitUntilLoaded();
  });
});

When("the client logs in through the Client App", () => {
  const client = currentClient();
  return loginPage.open(loginPage.clientPath)
    .then(() => loginPage.loginAs(client.username, client.password));
});

When("the client logs in through the Admin App", () => {
  const client = currentClient();
  return loginPage.open(loginPage.adminPath)
    .then(() => loginPage.loginAs(client.username, client.password));
});

When("the admin dismisses the deactivation confirmation", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.clickDeactivate(username))
    .then(() => usersPage.dismissDialog());
});

Then("the client is sent to the Plant Catalog", () => {
  return assertPathname("/client/plants")
    .then(() => catalog.readTitleText())
    .then((title) => expect(title).not.to.equal(""))
    .then(() => clientHeader.username().should("have.text", currentClient().username));
});

Then("the guest is sent to the Client login page with a success message", () => {
  return assertPathname("/client/login")
    .then(() => loginPage.readMessageText())
    .then((message) => expect(message).to.contain(SUCCESS_MESSAGE))
    .then(() => clientHeader.readAccountLinks())
    .then((header) => {
      expect(header.loginVisible).to.equal(true);
      expect(header.registerVisible).to.equal(true);
      expect(header.usernameVisible).to.equal(false);
      expect(header.purchasesVisible).to.equal(false);
      expect(header.logoutVisible).to.equal(false);
    });
});

Then("every required field shows its red validation message", () => {
  return showError("fullName", "Full name is required")
    .then(() => showError("email", "Email is required"))
    .then(() => showError("username", "Username is required"))
    .then(() => showError("password", "Password is required"))
    .then(() => showError("confirmPassword", "Please confirm your password"))
    .then(() => assertPathname("/client/register"));
});

Then("only Confirm Password shows the mismatch message", () => {
  return showError("confirmPassword", "Passwords do not match")
    .then(() => registerPage.readError("password"))
    .then((error) => expect(error.visible).to.equal(false))
    .then(() => assertPathname("/client/register"));
});

Then("the admin user list shows the trimmed values", () => {
  const client = currentClient();
  const expected = {
    username: client.username.trim(),
    fullName: client.fullName.trim(),
    email: client.email.trim(),
  };
  return loginPage.readMessageText()
    .then((message) => expect(message).to.contain(SUCCESS_MESSAGE))
    .then(() => cy.loginToAdminApp())
    .then(() => usersPage.openAndFind(expected.username))
    .then(() => usersPage.readRow(expected.username))
    .then((row) => expect(row).to.deep.equal(expected));
});

Then("the mismatch message is shown below Confirm Password", () => {
  return showError("confirmPassword", "Passwords do not match")
    .then(() => assertPathname("/client/register"));
});

Then("the username validation message is shown", () => {
  return showError("username", "Username is already taken")
    .then(() => assertPathname("/client/register"));
});

Then("no user row is found for the admin account", () =>
  usersPage.readEmptyMessage().then((message) => expect(message).to.equal("No users found")),
);

Then("the client row offers only the Activate action", () => {
  const username = currentClient().username;
  return usersPage.readActions(username).then((actions) => {
    expect(actions.count).to.equal(1);
    expect(actions.text).to.contain("Activate");
  });
});

Then("the user list shows the empty state", () =>
  usersPage.readSearchText().then((value) => expect(value).to.equal("zzz999"))
    .then(() => usersPage.readEmptyMessage())
    .then((message) => expect(message).to.equal("No users found")),
);

Then("the client remains Active with the Deactivate action", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.statusOf(username)
      .should("have.text", "Active")
      .and("have.css", "background-color", ACTIVE_GREEN))
    .then(() => usersPage.actionsFor(username).should("contain.text", "Deactivate"));
});

Then("the client is Inactive and the Activate action is shown", () => {
  const username = currentClient().username;
  return usersPage.readMessage()
    .then((message) => expect(message).to.contain("User deactivated successfully."))
    .then(() => usersPage.statusOf(username)
      .should("have.text", "Inactive")
      .and("have.css", "background-color", INACTIVE_GREY))
    .then(() => usersPage.actionsFor(username).should("contain.text", "Activate"));
});

Then("the client is Active without a confirmation dialog", () => {
  const username = currentClient().username;
  return usersPage.readMessage()
    .then((message) => expect(message).to.contain("User activated successfully."))
    .then(() => usersPage.readDialogExists())
    .then((exists) => expect(exists).to.equal(false))
    .then(() => usersPage.statusOf(username)
      .should("have.text", "Active")
      .and("have.css", "background-color", ACTIVE_GREEN))
    .then(() => usersPage.actionsFor(username).should("contain.text", "Deactivate"));
});

Then("the client is redirected to login with the inactive-account message", () => {
  return assertPathname("/client/login")
    .then(() => loginPage.readMessageText())
    .then((message) => expect(message).to.contain("Your account is inactive. Please contact support."))
    .then(() => clientHeader.readAccountLinks())
    .then((header) => expect(header.usernameVisible).to.equal(false));
});

Then("the earlier purchase and its purchase date are displayed", () => {
  const purchase = world.purchase;
  if (!purchase) {
    throw new Error("No purchase was created for this scenario");
  }
  return assertPathname("/client/purchases")
    .then(() => purchasesPage.readCellText(purchase.plantName, "quantity"))
    .then((quantity) => expect(quantity).to.equal(String(purchase.quantity)))
    .then(() => purchasesPage.readCellText(purchase.plantName, "unit-price"))
    .then((unitPrice) => expect(unitPrice).to.contain("25.00"))
    .then(() => purchasesPage.readCellText(purchase.plantName, "total"))
    .then((total) => expect(total).to.contain("50.00"))
    .then(() => purchasesPage.readCellText(purchase.plantName, "date"))
    .then((date) => {
      expect(date).to.match(/^\d{2} [A-Z][a-z]{2,3} \d{4}, \d{2}:\d{2}$/);
    })
    .then(() => purchasesPage.readEmptyMessageExists())
    .then((exists) => expect(exists).to.equal(false));
});

Then("the Plant Catalog is displayed", () => {
  return assertPathname("/client/plants")
    .then(() => catalog.readTitleText())
    .then((title) => expect(title).not.to.equal(""));
});

Then("the Admin App authorization message is displayed", () =>
  loginPage.readMessageText().then((message) =>
    expect(message).to.contain("You are not authorized to access the Admin App."),
  ),
);

Then("the client remains Active", () => {
  const username = currentClient().username;
  return usersPage.openAndFind(username)
    .then(() => usersPage.readStatus(username))
    .then((status) => expect(status.text).to.equal("Active"));
});
