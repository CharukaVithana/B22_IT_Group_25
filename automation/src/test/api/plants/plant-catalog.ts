import {Before, When, Then} from "@badeball/cypress-cucumber-preprocessor";
import {plants} from "../../../main/api/plants.client";
import {apiContext} from "../../support/api-context";
import {createCatalog, deleteCatalog} from "../../support/plant-catalog";

declare global {
  namespace Mocha {
    interface Context {
      plantApiState?: {
        response?: Cypress.Response<unknown>;
        token?: string;
      };
    }
  }
}

type JsonRecord = Record<string, unknown>;

before(() => {
  createCatalog();
});

after(() => {
  deleteCatalog();
});

Before(function () {
  this.plantApiState = {};
});

function state(context: Mocha.Context) {
  if (!context.plantApiState) {
    throw new Error("Plant API scenario state was not initialized");
  }
  return context.plantApiState;
}

function response(context: Mocha.Context) {
  const result = state(context).response;
  if (!result) {
    throw new Error("The scenario has not received an API response");
  }
  return result;
}

function record(value: unknown, label: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(label + " must be an object");
  }
  return value as JsonRecord;
}

function envelope(context: Mocha.Context) {
  const body = record(response(context).body, "API response body");
  expect(body.success).to.be.a("boolean");
  expect(body.message).to.be.a("string");
  return body;
}

function page(context: Mocha.Context) {
  const data = record(envelope(context).data, "Plant page data");
  expect(data.content).to.be.an("array");
  return data;
}

function plantRows(context: Mocha.Context) {
  const rows = page(context).content;
  if (!Array.isArray(rows)) {
    throw new Error("Plant page content must be an array");
  }
  return rows.map((row, index) => record(row, "Plant row " + index));
}

function exactPlant(context: Mocha.Context, name: string) {
  const matches = plantRows(context).filter(row => row.name === name);
  expect(matches, "exact plant match for " + name).to.have.length(1);
  return matches[0];
}

function save(context: Mocha.Context, call: Cypress.Chainable<Cypress.Response<unknown>>) {
  return call.then(result => {
    state(context).response = result;
    apiContext.setResponse(result);
  });
}

When("I request the plant list without query parameters", function () {
  return save(this, plants.list());
});

Then("the first page contains 12 plants with the expected paging details", function () {
  const data = page(this);
  expect(data.content).to.have.length(12);
  expect(data.size).to.equal(12);
  expect(data.page).to.equal(1);
  expect(data.totalElements).to.equal(16);
  expect(data.totalPages).to.equal(2);
  expect(data.first).to.equal(true);
  expect(data.last).to.equal(false);
});

Then("the plant names are in the documented default order", function () {
  expect(plantRows(this).map(row => row.name)).to.deep.equal([
    "Aloe Vera", "Basil Pot", "Boston Fern", "Jade Plant", "Maidenhair Fern", "Mint Pot",
    "Test Plant 10", "Test Plant 11", "Test Plant 12", "Test Plant 13", "Test Plant 14", "Test Plant 15",
  ]);
});

When("I request page {int} of the plant list", function (pageNumber: number) {
  return save(this, plants.list({page: pageNumber}));
});

Then("page two contains the documented last four plants", function () {
  const data = page(this);
  expect(data.content).to.have.length(4);
  expect(data.page).to.equal(2);
  expect(data.first).to.equal(false);
  expect(data.last).to.equal(true);
  expect(plantRows(this).map(row => row.name)).to.deep.equal([
    "Test Plant 16", "Test Plant 7", "Test Plant 8", "Test Plant 9",
  ]);
});

When("I request {int} plants per page", function (size: number) {
  return save(this, plants.list({size}));
});

When("I request the plant list sorted by {string}", function (sortBy: string) {
  return save(this, plants.list({sortBy}));
});

Then("the sort error lists the allowed fields name and price", function () {
  const message = envelope(this).message;
  expect(message).to.match(/^Invalid sortBy value\. Allowed:/);
  expect(message).to.include("name");
  expect(message).to.include("price");
});

When("I search the plant list for {string}", function (search: string) {
  return save(this, plants.list({search}));
});

Then("exactly Boston Fern and Maidenhair Fern are returned", function () {
  const data = page(this);
  expect(data.totalElements).to.equal(2);
  expect(plantRows(this).map(row => row.name)).to.deep.equal(["Boston Fern", "Maidenhair Fern"]);
});

When("I search the plant list for the percent character", function () {
  return save(this, plants.list({search: "%"}));
});

Then("no plants match the percent character", function () {
  const data = page(this);
  expect(data.content).to.deep.equal([]);
  expect(data.totalElements).to.equal(0);
});

When("I filter the plant list by the Indoor main category", function () {
  const context = this;
  return plants.categories().then(categoryResponse => {
    expect(categoryResponse.status).to.equal(200);
    const body = record(categoryResponse.body, "Public category response");
    expect(body.success).to.equal(true);
    if (!Array.isArray(body.data)) {
      throw new Error("Public category data must be an array");
    }
    const indoor = body.data
      .map((item, index) => record(item, "Category row " + index))
      .find(item => item.name === "Indoor" && item.parentId == null);
    if (!indoor || typeof indoor.id !== "number") {
      throw new Error("Main category Indoor was not found");
    }
    return save(context, plants.list({categoryId: indoor.id}));
  });
});

Then("14 Indoor plants match across the sub-categories", function () {
  const data = page(this);
  expect(data.totalElements).to.equal(14);
  expect(data.content).to.have.length(12);
  const names = plantRows(this).map(row => row.name);
  expect(names).to.include.members(["Aloe Vera", "Boston Fern", "Jade Plant", "Maidenhair Fern"]);
  expect(names).not.to.include.members(["Basil Pot", "Mint Pot"]);
});

When("I request three plants sorted by descending price", function () {
  return save(this, plants.list({sortBy: "price", sortDir: "desc", size: 3}));
});

Then("the three highest-priced plants are returned in order", function () {
  const rows = plantRows(this);
  expect(rows).to.have.length(3);
  expect(rows.map(row => [row.name, row.price])).to.deep.equal([
    ["Maidenhair Fern", 30],
    ["Jade Plant", 25],
    ["Boston Fern", 18.75],
  ]);
});

Then("Boston Fern reports low stock with four available", function () {
  const row = exactPlant(this, "Boston Fern");
  expect(row.stockStatus).to.equal("LOW_STOCK");
  expect(row.stockLabel).to.equal("Only 4 left");
  expect(row.availableQuantity).to.equal(4);
  expect(row.canBuy).to.equal(true);
});

Then("Jade Plant reports in stock without revealing its quantity", function () {
  const row = exactPlant(this, "Jade Plant");
  expect(row.stockStatus).to.equal("IN_STOCK");
  expect(row.stockLabel).to.equal("In Stock");
  expect(row.canBuy).to.equal(true);
  expect(row.availableQuantity == null).to.equal(true);
});

Then("Basil Pot reports out of stock and hides its quantity", function () {
  const row = exactPlant(this, "Basil Pot");
  expect(row.stockStatus).to.equal("OUT_OF_STOCK");
  expect(row.stockLabel).to.equal("Out of Stock");
  expect(row.canBuy).to.equal(false);
  expect(row.availableQuantity == null).to.equal(true);
});

When("I request Aloe Vera details with that token", function () {
  const context = this;
  const token = apiContext.requireToken();
  return plants.list({search: "Aloe Vera", size: 100}).then(listResponse => {
    expect(listResponse.status).to.equal(200);
    const rows = record(record(listResponse.body, "Plant list response").data, "Plant list data").content;
    if (!Array.isArray(rows)) {
      throw new Error("Plant list content must be an array");
    }
    const aloe = rows.map((row, index) => record(row, "Plant row " + index))
      .find(row => row.name === "Aloe Vera");
    if (!aloe || typeof aloe.id !== "number") {
      throw new Error("Aloe Vera was not found in the public plant list");
    }
    return save(context, plants.byId(aloe.id, token));
  });
});

Then("Aloe Vera details include its category path, price, and stock status", function () {
  const data = record(envelope(this).data, "Plant details");
  expect(data.name).to.equal("Aloe Vera");
  expect(data.categoryName).to.equal("Succulent");
  expect(data.parentCategoryName).to.equal("Indoor");
  expect(data.categoryPath).to.equal("Indoor > Succulent");
  expect(data.price).to.equal(12.5);
  expect(data.stockStatus).to.equal("IN_STOCK");
  expect(data.canBuy).to.equal(true);
});

When("I request plant details for ID {int}", function (id: number) {
  return save(this, plants.byId(id));
});
