import {Before, Given, When, Then} from "@badeball/cypress-cucumber-preprocessor";
import {Category, login, request} from "../../../main/api/categories.client";
import {CategoryWorld} from "../../support/categories";

let world: CategoryWorld;
Before(() => { world = new CategoryWorld(); });
// Cypress teardown also runs when a Gherkin step fails.
afterEach(() => { world?.clean(); });

Given(/^the category API role is (Admin|Client|Guest)$/, (role: "Admin" | "Client" | "Guest") => {
  if (role !== "Guest") login(role).then(token => { world.token = token; });
});
Given("the category database starts empty", () => world.requireEmpty());
Given(/^the category fixtures are (.+)$/, (entries: string) => {
  entries.split(", ").forEach(entry => {
    const [name, parent] = entry.split("/");
    cy.then(() => world.seed(name, parent));
  });
});
Given("Ferns contains a plant", () => world.seedPlant());

function capture(response: Cypress.Chainable<Cypress.Response<any>>, creation = false) {
  return response.then(result => {
    world.response = result;
    if (creation) world.track(result.status, result.body.data);
  });
}
function payload(name: string, parent: string) {
  return {name, parentId: parent === "none" ? null : world.id(parent)};
}
When("I search for cAc under Indoor by ascending name", () => capture(world.call("GET", "", undefined,
  {search: "cAc", parentId: world.id("Indoor"), page: 1, size: 10, sortBy: "name", sortDir: "asc"})));
When("I list main categories excluding Indoor", () => capture(world.call("GET", "/main", undefined,
  {excludeId: world.id("Indoor")})));
When("I list subcategories", () => capture(world.call("GET", "/sub")));
When("I retrieve a removed fixture ID", () => {
  const suffix = "/" + world.id("Missing");
  world.call("DELETE", suffix).its("status").should("equal", 200);
  return capture(world.call("GET", suffix));
});
When("I create {string} with parent {string}", (name: string, parent: string) =>
  capture(world.call("POST", "", payload(name, parent)), true));
When("I move {string} under {string}", (name: string, parent: string) =>
  capture(world.call("PUT", "/" + world.id(name), payload(name, parent))));
When("I delete Herbs", () => capture(world.call("DELETE", "/" + world.id("Herbs"))));
When("I request the category list", () => capture(world.call("GET")));

function verifyStatus(status: number) {
  expect(world.response.status).to.equal(status);
  expect(world.response.body.success).to.equal(status < 300);
}
Then("the status is {int}", verifyStatus);
Then("the response is {int} with message {string}", (status: number, message: string) => {
  verifyStatus(status);
  expect(world.response.body.message).to.equal(message);
});
function verifyFieldError(field: string, message: string) {
  expect(world.response.body.errors).to.have.property(field, message);
}
Then(/^the (name|parentId) error is "([^"]+)"$/, verifyFieldError);
Then("the status is {int} with parentId error {string}", (status: number, message: string) => {
  verifyStatus(status);
  verifyFieldError("parentId", message);
});
Then("no category data is returned", () => { expect(world.response.body.data == null).to.equal(true); });
Then("only Cactus and CactusBlue are returned in order with their parent", () => {
  const rows: Category[] = world.response.body.data.content;
  expect(rows.map(row => row.name)).to.deep.equal(["Cactus", "CactusBlue"]);
  for (const row of rows) expect(row).to.include({id: world.id(row.name), parentId: world.id("Indoor"), parentName: "Indoor"});
});
Then("only the main categories Alpine and Outdoor are returned in that order", () => {
  const rows: Category[] = world.response.body.data;
  expect(rows.map(({id, name, parentId}) => ({id, name, parentId: parentId ?? null}))).to.deep.equal([
    {id: world.id("Alpine"), name: "Alpine", parentId: null},
    {id: world.id("Outdoor"), name: "Outdoor", parentId: null},
  ]);
});
Then("only Cactus, Ferns and Roses are returned in parent and name order", () => {
  const rows: Category[] = world.response.body.data;
  expect(rows.map(({id, name, parentId, parentName}) => ({id, name, parentId, parentName}))).to.deep.equal([
    {id: world.id("Cactus"), name: "Cactus", parentId: world.id("Indoor"), parentName: "Indoor"},
    {id: world.id("Ferns"), name: "Ferns", parentId: world.id("Indoor"), parentName: "Indoor"},
    {id: world.id("Roses"), name: "Roses", parentId: world.id("Outdoor"), parentName: "Outdoor"},
  ]);
});
Then("the response and saved category match {string} with parent {string}", (name: string, parent: string) => {
  const created: Category = world.response.body.data;
  expect(created.id).to.be.a("number").and.greaterThan(0);
  function verify(row: Category) {
    expect(row.id).to.equal(created.id);
    expect(row.name).to.equal(name);
    expect(row.parentId ?? null).to.equal(payload(name, parent).parentId);
    if (parent !== "none") expect(row.parentName).to.equal(parent);
  }
  verify(created);
  world.call("GET", "/" + created.id).then(r => { expect(r.status).to.equal(200); verify(r.body.data); });
});
Then("the category {string} is absent", (name: string) => {
  world.call("GET", "", undefined, {search: name}).then(r => {
    expect(r.status).to.equal(200);
    expect(r.body.data.totalElements).to.equal(0);
  });
});
Then("only the original Ferns remains under Indoor", () => {
  world.call("GET", "", undefined, {search:"ferns", parentId:world.id("Indoor")}).then(r => {
    expect(r.status).to.equal(200);
    expect(r.body.data.totalElements).to.equal(1);
    expect(r.body.data.content[0]).to.include({id:world.id("Ferns"), name:"Ferns"});
  });
});
function verifyCategoryUnchanged(name: string) {
  return world.call("GET", "/" + world.id(name)).then(r => {
    expect(r.status).to.equal(200);
    expect(r.body.data).to.deep.equal(world.records.get(name));
  });
}
Then(/^the original categories are unchanged: (.+)$/, (names: string) => {
  names.split(", ").forEach(verifyCategoryUnchanged);
});
Then("Ferns and its assigned plant are unchanged", () => {
  verifyCategoryUnchanged("Ferns");
  request("GET", "/api/admin/plants/" + world.plant!.id, world.token).then(r => {
    expect(r.status).to.equal(200);
    expect(r.body.data).to.deep.equal(world.plant);
  });
});
Then("the response omits data and Herbs cannot be retrieved", () => {
  expect(world.response.body).not.to.have.property("data");
  world.call("GET", "/" + world.id("Herbs")).then(r => {
    expect(r.status).to.equal(404);
    expect(r.body.message).to.equal("Category not found");
  });
});
