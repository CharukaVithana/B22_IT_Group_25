import {DataTable, When, Then} from "@badeball/cypress-cucumber-preprocessor";
import {plants} from "../../../main/api/plants.client";
import {apiContext, parseApiEnvelope} from "../../support/api-context";
import {createCatalog, deleteCatalog} from "../../support/plant-catalog";

type JsonRecord = Record<string, unknown>;

before(() => {
  createCatalog();
});

after(() => {
  deleteCatalog();
});

function record(value: unknown, label: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(label + " must be an object");
  }
  return value as JsonRecord;
}

function records(value: unknown, label: string): JsonRecord[] {
  if (!Array.isArray(value)) {
    throw new Error(label + " must be an array");
  }
  return value.map((item, index) => record(item, label + " row " + index));
}

const page = () => record(apiContext.readEnvelope().data, "Plant page data");
const plantRows = () => records(page().content, "Plant page content");

function exactPlant(name: string) {
  const matches = plantRows().filter(row => row.name === name);
  expect(matches, "exact plant match for " + name).to.have.length(1);
  return matches[0];
}

/** Table cells are text. Numbers and true/false are converted, so the type in the response is checked too. */
function cellValue(cell: string): string | number | boolean {
  return /^(true|false|-?\d+(\.\d+)?)$/.test(cell) ? JSON.parse(cell) : cell;
}

function expectFields(actual: JsonRecord, table: DataTable) {
  Object.entries(table.rowsHash()).forEach(([field, expected]) => {
    expect(actual[field], field).to.equal(cellValue(expected));
  });
}

/** Keeps the response for the shared steps in common/api.steps.ts. */
function save(call: Cypress.Chainable<Cypress.Response<unknown>>) {
  return call.then(response => apiContext.setResponse(response));
}

When("I request the plant list without query parameters", () => save(plants.list()));

When("I request page {int} of the plant list", (page: number) => save(plants.list({page})));

When("I request {int} plants per page", (size: number) => save(plants.list({size})));

When("I request the plant list sorted by {string}", (sortBy: string) => save(plants.list({sortBy})));

When("I search the plant list for {string}", (search: string) => save(plants.list({search})));

When("I request three plants sorted by descending price", () =>
  save(plants.list({sortBy: "price", sortDir: "desc", size: 3})));

When("I request plant details for ID {int}", (id: number) => save(plants.byId(id)));

When("I filter the plant list by the Indoor main category", () =>
  plants.categories().then(response => {
    expect(response.status).to.equal(200);
    const indoor = records(parseApiEnvelope(response).data, "Public category data")
      .find(item => item.name === "Indoor" && item.parentId == null);
    if (!indoor || typeof indoor.id !== "number") {
      throw new Error("Main category Indoor was not found");
    }
    return save(plants.list({categoryId: indoor.id}));
  }));

When("I request Aloe Vera details with that token", () => {
  const token = apiContext.requireToken();
  return plants.list({search: "Aloe Vera", size: 100}).then(response => {
    expect(response.status).to.equal(200);
    const data = record(parseApiEnvelope(response).data, "Plant list data");
    const aloe = records(data.content, "Plant list content").find(row => row.name === "Aloe Vera");
    if (!aloe || typeof aloe.id !== "number") {
      throw new Error("Aloe Vera was not found in the public plant list");
    }
    return save(plants.byId(aloe.id, token));
  });
});

Then("the plant page shows:", (table: DataTable) => {
  expectFields({...page(), plants: plantRows().length}, table);
});

Then("the plants are listed in this order:", (table: DataTable) => {
  expect(plantRows().map(row => row.name)).to.deep.equal(table.raw().flat());
});

Then("the plants are listed with these prices:", (table: DataTable) => {
  const expected = table.hashes().map(({name, price}) => ({name, price: Number(price)}));
  expect(plantRows().map(({name, price}) => ({name, price}))).to.deep.equal(expected);
});

Then("the sort error lists the allowed fields name and price", () => {
  const {message} = apiContext.readEnvelope();
  expect(message).to.match(/^Invalid sortBy value\. Allowed:/);
  expect(message).to.include("name");
  expect(message).to.include("price");
});

Then("exactly Boston Fern and Maidenhair Fern are returned", () => {
  expect(page().totalElements).to.equal(2);
  expect(plantRows().map(row => row.name)).to.deep.equal(["Boston Fern", "Maidenhair Fern"]);
});

Then("no plants match the percent character", () => {
  expect(page().content).to.deep.equal([]);
  expect(page().totalElements).to.equal(0);
});

Then("14 Indoor plants match across the sub-categories", () => {
  expect(page().totalElements).to.equal(14);
  const names = plantRows().map(row => row.name);
  expect(names).to.have.length(12);
  expect(names).to.include.members(["Aloe Vera", "Boston Fern", "Jade Plant", "Maidenhair Fern"]);
  // Checked one by one: "not.include.members" fails only when both plants are in the list.
  expect(names).not.to.include("Basil Pot");
  expect(names).not.to.include("Mint Pot");
});

Then("{string} has stock status {string} and label {string}", (name: string, status: string, label: string) => {
  const row = exactPlant(name);
  expect(row.stockStatus).to.equal(status);
  expect(row.stockLabel).to.equal(label);
});

Then("{string} shows available quantity {string}", (name: string, quantity: string) => {
  const expected = quantity === "hidden" ? null : Number(quantity);
  // A hidden quantity may be null or missing from the response.
  expect(exactPlant(name).availableQuantity ?? null, "available quantity").to.equal(expected);
});

Then("{string} can be bought: {string}", (name: string, canBuy: string) => {
  expect(canBuy, "value in the feature file").to.be.oneOf(["yes", "no"]);
  expect(exactPlant(name).canBuy, "can be bought").to.equal(canBuy === "yes");
});

Then("the plant details include:", (table: DataTable) => {
  expectFields(record(apiContext.readEnvelope().data, "Plant details"), table);
});
