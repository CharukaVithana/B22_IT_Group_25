import { Before, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import {
  BuyInfo,
  createPurchase,
  getBuyInfo,
  loadPurchasePayload,
  PurchaseRecord,
} from "../../../main/api/purchases.client";
import { PurchaseWorld } from "../../support/purchases";

let world: PurchaseWorld;

Before(() => {
  world = new PurchaseWorld();
});

afterEach(() => {
  world?.clean();
});

Given("an authenticated client for purchase API tests", () => {
  return world.createAuthenticatedClient();
});

Given(
  "a purchase test plant {string} priced at {float} with stock {int}",
  (name: string, unitPrice: number, stock: number) => {
    return world.seedPlant(name, unitPrice, stock);
  },
);

When("the client requests buy-info for the seeded plant", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return getBuyInfo(world.client.token, world.plant!.id).then((res) => {
    world.response = res;
  });
});

When("the client requests buy-info for nonexistent plant ID {int}", (plantId: number) => {
  return getBuyInfo(world.client.token, plantId).then((res) => {
    world.response = res;
  });
});

When("the client submits a purchase with quantity omitted", () => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return loadPurchasePayload("purchase-missing-quantity.json", {
    plantId: world.plant!.id,
  }).then((payload) =>
    createPurchase(world.client.token, payload).then((res) => {
      world.response = res;
      const data = res.body?.data as PurchaseRecord | undefined;
      if (res.status === 201 && data?.id) {
        world.trackSale(data.id);
      }
    }),
  );
});

When("the client submits a purchase for quantity {float}", (quantity: number) => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return loadPurchasePayload("purchase-plant.json", {
    plantId: world.plant!.id,
    quantity,
  }).then((payload) =>
    createPurchase(world.client.token, payload).then((res) => {
      world.response = res;
      const data = res.body?.data as PurchaseRecord | undefined;
      if (res.status === 201 && data?.id) {
        world.trackSale(data.id);
      }
    }),
  );
});

Then(
  /^the purchase API response status is (\d+) and success is (true|false)$/,
  (statusText: string, successText: string) => {
    const expectedStatus = Number(statusText);
    const expectedSuccess = successText === "true";
    expect(world.response.status, "HTTP status").to.equal(expectedStatus);
    expect(world.response.body.success, "response.success").to.equal(expectedSuccess);
  },
);

Then("the purchase API response message is {string}", (message: string) => {
  expect(world.response.body.message, "response.message").to.equal(message);
});

Then(
  "the purchase API error for {string} is {string}",
  (field: string, expectedMessage: string) => {
    expect(world.response.body.errors, "response.errors").to.be.an("object");
    expect(world.response.body.errors?.[field], `errors.${field}`).to.equal(expectedMessage);
  },
);

Then(
  "the buy-info response matches the seeded plant name, unit price {float}, and stock {int}",
  (expectedUnitPrice: number, expectedStock: number) => {
    const data = world.response.body.data as BuyInfo | undefined;
    expect(data, "buy-info data").to.be.an("object");
    expect(data?.plantName, "data.plantName").to.equal(world.plant!.name);
    expect(data?.unitPrice, "data.unitPrice").to.equal(expectedUnitPrice);
    expect(data?.availableStock, "data.availableStock").to.equal(expectedStock);
  },
);

Then("the seeded plant still has {int} units in stock", (expectedStock: number) => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  return getBuyInfo(world.client.token, world.plant!.id).then((res) => {
    world.followUpResponse = res;
    expect(res.status, "Follow-up buy-info status").to.equal(200);
    expect(res.body.data?.availableStock, "Follow-up availableStock").to.equal(expectedStock);
  });
});
