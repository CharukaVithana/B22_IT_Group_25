import { Before, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { DataTable } from "@cucumber/cucumber";
import { AuthClient, ClientRegistration } from "../../../main/api/auth.client";
import { ApiEnvelope } from "../../../main/api/http.client";
import { UsersClient } from "../../../main/api/users.client";
import { ClientWorld } from "../../support/client-world";

const auth = new AuthClient();
const users = new UsersClient();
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

function currentResponse(): Cypress.Response<ApiEnvelope> {
  if (!world.response) {
    throw new Error("This scenario has not received an API response");
  }
  return world.response;
}

function currentAdminToken(): string {
  if (!world.adminToken) {
    throw new Error("The admin is not logged in for this scenario");
  }
  return world.adminToken;
}

function currentClientToken(): string {
  if (!world.clientToken) {
    throw new Error("The client is not logged in for this scenario");
  }
  return world.clientToken;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dataRecord(): Record<string, unknown> {
  const data = currentResponse().body.data;
  if (!isRecord(data)) {
    throw new Error("The response does not contain an object in data");
  }
  return data;
}

function userRecords(): Record<string, unknown>[] {
  const content = dataRecord().content;
  if (!Array.isArray(content) || !content.every(isRecord)) {
    throw new Error("The response does not contain a user list");
  }
  return content;
}

function saveResponse(response: Cypress.Response<ApiEnvelope>): void {
  world.response = response;
}

function register(details: object) {
  return auth.register(details).then(saveResponse);
}

function loginAdmin() {
  return cy.adminApiSession().then((session) => {
    world.adminToken = session.token;
    world.adminId = session.user.id;
  });
}

function findClientId() {
  const client = currentClient();
  return users.findByUsername(currentAdminToken(), client.username).then((user) => {
    if (!user) {
      throw new Error(`User not found: ${client.username}`);
    }
    return user.id;
  });
}

function setClientStatus(action: "activate" | "deactivate") {
  return findClientId().then((id) =>
    users.setStatus(currentAdminToken(), id, action).then(saveResponse),
  );
}

Given("a guest has valid registration details", () =>
  cy.newClientDetails().then((client) => {
    world.client = client;
  }),
);

Given("a client has registered on the Client App", () =>
  cy.registerClient().then((client) => {
    world.client = client;
  }),
);

Given("a client has registered through the API", () =>
  cy.newClientDetails().then((client) => {
    world.client = client;
    return auth.register(client).then(saveResponse);
  }),
);

Given("the admin is logged in", loginAdmin);

Given("the client is logged in", () => {
  const client = currentClient();
  return auth.loginClient(client.username, client.password).then(({ status, body }) => {
    const token = body.data?.token;
    if (status !== 200 || !token) {
      throw new Error(`Client setup login failed with HTTP ${status}`);
    }
    world.clientToken = token;
  });
});

When("the guest registers", () => register(currentClient()));

When("the guest registers with the extra role {string}", (role: string) =>
  register({ ...currentClient(), role }),
);

When("the guest registers with these changes:", (changes: DataTable) => {
  const payload: Record<string, unknown> = { ...currentClient() };
  Object.entries(changes.rowsHash()).forEach(([field, value]) => {
    payload[field] = value;
  });
  return register(payload);
});

When("another guest registers with the email of that client", () =>
  cy.newClientDetails().then((details) =>
    register({ ...details, email: currentClient().email }),
  ),
);

When("the client logs in to the Client App", () => {
  const client = currentClient();
  return auth.loginClient(client.username, client.password).then((response) => {
    world.clientToken = response.body.data?.token;
    saveResponse(response);
  });
});

When("the client logs in to the Client App with the username in upper case", () => {
  const client = currentClient();
  return auth.loginClient(client.username.toUpperCase(), client.password).then((response) => {
    world.clientToken = response.body.data?.token;
    saveResponse(response);
  });
});

When("the client logs in to the Client App with the password {string}", (password: string) => {
  const client = currentClient();
  return auth.loginClient(client.username, password).then((response) => {
    world.clientToken = response.body.data?.token;
    saveResponse(response);
  });
});

When("the client logs in to the Admin App", () => {
  const client = currentClient();
  return auth.loginAdmin(client.username, client.password).then(saveResponse);
});

When(
  "a guest logs in to the Client App with username {string} and password {string}",
  (username: string, password: string) =>
    auth.loginClient(username, password).then(saveResponse),
);

When("the client requests their account details", () =>
  auth.accountDetails(currentClientToken()).then(saveResponse),
);

When("the client requests the user list", () =>
  users.list(currentClientToken()).then(saveResponse),
);

When("a guest requests the user list", () => users.list().then(saveResponse));

When("the admin lists the users with status {string}", (status: string) =>
  users.list(currentAdminToken(), { status, size: 100 }).then(saveResponse),
);

When("the admin deactivates the client", () => setClientStatus("deactivate"));

When("the admin activates the client", () => setClientStatus("activate"));

When("the admin deactivates the default admin account", () => {
  const adminId = world.adminId;
  if (adminId === undefined) {
    throw new Error("The admin is not logged in for this scenario");
  }
  return users.setStatus(currentAdminToken(), adminId, "deactivate").then(saveResponse);
});

Then("the response status code should be {int}", (status: number) => {
  expect(currentResponse().status).to.equal(status);
});

Then("the response success flag should be {string}", (expected: string) => {
  expect(currentResponse().body.success).to.equal(expected === "true");
});

Then("the response message should be {string}", (message: string) => {
  expect(currentResponse().body.message).to.equal(message);
});

Then("the only field error should be {string} for {string}", (message: string, field: string) => {
  expect(currentResponse().body.errors).to.deep.equal({ [field]: message });
});

Then("no data should be returned", () => {
  const data = currentResponse().body.data;
  expect(data === undefined || data === null).to.equal(true);
});

Then("no account should be created for the guest", () => {
  const client = currentClient();
  return users.findByUsername(currentAdminToken(), client.username).then((user) => {
    expect(user).to.equal(null);
  });
});

Then(
  "the response should contain the client's details with role {string} and status {string}",
  (role: string, status: string) => {
    const client = currentClient();
    const data = dataRecord();
    expect(data).to.include({
      username: client.username,
      fullName: client.fullName,
      email: client.email,
      role,
      status,
    });
  },
);

Then("the response should contain the client's id", () =>
  findClientId().then((id) => {
    expect(dataRecord().id).to.equal(id);
  }),
);

Then("the user list should show the client with role {string} and status {string}", (role: string, status: string) =>
  users.findByUsername(currentAdminToken(), currentClient().username).then((user) => {
    if (!user) {
      throw new Error(`User not found: ${currentClient().username}`);
    }
    expect(user).to.include({
      username: currentClient().username,
      role,
      status,
    });
  }),
);

Then("the returned users should all have status {string}", (status: string) => {
  expect(userRecords().every((user) => user.status === status)).to.equal(true);
});

Then("the client should be in the returned users", () => {
  expect(userRecords().some((user) => user.username === currentClient().username)).to.equal(true);
});

Then("a login token should be issued to the client", () => {
  const token = dataRecord().token;
  expect(token).to.be.a("string").and.not.empty;
  if (typeof token !== "string" || token.length === 0) {
    throw new Error("The login response did not contain a token");
  }
  return auth.accountDetails(token).then(({ status, body }) => {
    expect(status).to.equal(200);
    expect(body.data).to.include({ username: currentClient().username });
  });
});

Then("the default admin account should still be able to log in", () =>
  cy.adminApiSession().then((session) => {
    expect(session.token).to.be.a("string").and.not.empty;
  }),
);
