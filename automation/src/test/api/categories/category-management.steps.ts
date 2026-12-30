import {Before, Given, When, Then} from "@badeball/cypress-cucumber-preprocessor";
import {loginAndGetToken} from "../../../main/api/auth.client";
import {Category, request} from "../../../main/api/categories.client";
import {CategoryWorld} from "../../support/categories";

let world: CategoryWorld;
Before(() => { world = new CategoryWorld(); });
// Cypress teardown also runs when a Gherkin step fails.
afterEach(() => { world?.clean(); });

Given(/^the category API role is (Admin|Client|Guest)$/, (role: "Admin" | "Client" | "Guest") => {
  if (role !== "Guest") loginAndGetToken(role).then(token => { world.token = token; });
});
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
Then(/^the (name|parentId) error is "([^"]+)"$/, (field: string, message: string) => {
  expect(world.response.body.errors).to.have.property(field, message);
});
Then("no category data is returned", () => { expect(world.response.body.data == null).to.equal(true); });
Then("only Cactus and CactusBlue are returned in order with their parent", () => {
  const rows: Category[] = world.response.body.data.content;
  expect(rows.map(row => row.name)).to.deep.equal(["Cactus", "CactusBlue"]);
  for (const row of rows) expect(row).to.include({id: world.id(row.name), parentId: world.id("Indoor"), parentName: "Indoor"});
});
Then("the main options are ordered and exclude Indoor and Ferns", () => {
  const rows: Category[] = world.response.body.data;
  const names = rows.map(row => row.name);
  expect(names).to.deep.equal([...names].sort((a,b) => a.localeCompare(b)));
  expect(rows.every(row => row.parentId == null)).to.equal(true);
  const ids = rows.map(row => row.id);
  expect(ids).to.include(world.id("Outdoor"));
  for (const name of ["Indoor", "Ferns"]) expect(ids).not.to.include(world.id(name));
});
Then("the child options are ordered by parent and name", () => {
  const rows: Category[] = world.response.body.data;
  expect(rows.every(row => !!row.parentId && !!row.parentName)).to.equal(true);
  expect(rows).to.deep.equal([...rows].sort((a,b) =>
    a.parentName!.localeCompare(b.parentName!) || a.name.localeCompare(b.name)));
  expect(rows.map(row => row.id)).to.include.members(["Cactus","Ferns","Roses"].map(name => world.id(name)));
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
Then(/^the original categories are unchanged: (.+)$/, (names: string) => {
  names.split(", ").forEach(name => world.call("GET", "/" + world.id(name)).then(r => {
    expect(r.status).to.equal(200);
    expect(r.body.data).to.deep.equal(world.records.get(name));
  }));
});
Then("the assigned plant is unchanged", () => {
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
