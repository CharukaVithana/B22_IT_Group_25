import { Before, DataTable, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { ApiRole, PlantWorld, readEnvelope, readPlant, readPlantPage } from "../../support/plants";

let world: PlantWorld;

Before(() => {
  world = new PlantWorld();
});

// Runs after each scenario, including failed assertions, so created test data is cleaned up.
afterEach(() => {
  world?.clean();
});

function parseScalarValue(raw: string): number | string | null {
  if (raw === "null") {
    return null;
  }
  if (raw.startsWith('"') && raw.endsWith('"')) {
    return raw.slice(1, -1);
  }
  const numeric = Number(raw);
  if (!Number.isNaN(numeric) && raw.trim() !== "") {
    return numeric;
  }
  return raw;
}

function buildRawPlantJson(fields: {
  name: string;
  categoryIdToken: string;
  priceToken: string;
  quantityToken: string;
}): string {
  return `{"name":${JSON.stringify(fields.name)},"categoryId":${fields.categoryIdToken},"price":${fields.priceToken},"quantity":${fields.quantityToken}}`;
}

// --- Preconditions ---

Given(/^the plant API role is (Admin|Client|Guest)$/, (role: ApiRole) => world.authenticate(role));

Given(/^the plant categories are (.+)$/, (entries: string) => {
  const parsed = entries.split(", ").map((entry) => {
    const [name, parent] = entry.split("/");
    return { name, parent };
  });
  return world.seedCategories(parsed);
});

Given(
  "the plant {string} exists in category {string} with price {float} and quantity {int}",
  (name: string, category: string, price: number, quantity: number) =>
    world.seedPlant(name, category, price, quantity),
);

Given("the following plants exist:", (table: DataTable) => {
  const entries = table.hashes().map((row) => ({
    name: row.name,
    category: row.category,
    price: Number(row.price),
    quantity: Number(row.quantity),
  }));
  world.seedPlants(entries);
});

Given("{int} alphabetical plants exist in category {string}", (count: number, category: string) => {
  world.seedAlphabeticalPlants(count, category);
});

Given(
  "a sale of quantity {int} exists for plant {string}",
  (quantity: number, plantName: string) => world.seedSaleForPlant(plantName, quantity),
);

Given("category ID {int} does not exist", (id: number) => world.verifyCategoryAbsent(id));

Given("plant ID {int} does not exist", (id: number) => world.verifyPlantAbsent(id));

// --- Actions: Create ---

When(
  "I create a plant named {string} in category {string} with price {float} and quantity {int}",
  (name: string, category: string, price: number, quantity: number) =>
    world.submitCreatePlant({
      name,
      categoryId: world.categoryId(category),
      price,
      quantity,
    }),
);

When(
  "I create a plant named {string} in category {string} with string price {string} and string quantity {string}",
  (name: string, category: string, price: string, quantity: string) =>
    world.submitCreatePlant({
      name,
      categoryId: world.categoryId(category),
      price,
      quantity,
    }),
);

When(
  "I create a plant named {string} in category {string} with raw price {string} and quantity {int}",
  (name: string, category: string, rawPrice: string, quantity: number) =>
    world.submitCreatePlant({
      name,
      categoryId: world.categoryId(category),
      price: parseScalarValue(rawPrice),
      quantity,
    }),
);

When(
  "I create a plant named {string} in category {string} with price {float} and raw quantity {string}",
  (name: string, category: string, price: number, rawQuantity: string) => {
    if (rawQuantity === "null") {
      return world.submitCreatePlant({
        name,
        categoryId: world.categoryId(category),
        price,
        quantity: null,
      });
    }
    const rawBody = buildRawPlantJson({
      name,
      categoryIdToken: String(world.categoryId(category)),
      priceToken: String(price),
      quantityToken: rawQuantity,
    });
    return world.submitCreatePlantRaw(rawBody);
  },
);

When(
  "I create a plant named {string} with raw categoryId {string}, price {float} and quantity {int}",
  (name: string, rawCategoryId: string, price: number, quantity: number) => {
    const rawBody = buildRawPlantJson({
      name,
      categoryIdToken: rawCategoryId,
      priceToken: String(price),
      quantityToken: String(quantity),
    });
    return world.submitCreatePlantRaw(rawBody);
  },
);

When(
  "I send a raw plant creation body {string} with Content-Type {string}",
  (rawBody: string, contentType: string) => world.submitCreatePlantRaw(rawBody, contentType),
);

// --- Actions: Read / List / Search / Filter ---

When("I retrieve the default admin plant list", () => world.submitListPlants());

When("I retrieve page {int} and page {int} of the admin plant list", (firstPage: number, secondPage: number) =>
  world
    .submitListPlants({ page: firstPage })
    .then(() => world.submitListPlants({ page: secondPage }, true)),
);

When("I search admin plants with {string}", (search: string) => world.submitListPlants({ search }));

When("I filter admin plants by category {string}", (category: string) =>
  world.submitListPlants({ categoryId: world.categoryId(category) }),
);

When("I filter admin plants by category ID {int}", (categoryId: number) =>
  world.submitListPlants({ categoryId }),
);

When("I query admin plants with {string} set to {string}", (param: string, value: string) =>
  world.submitListPlants({ [param]: value }),
);

When("I retrieve plant by ID {string}", (id: string) => world.submitGetPlant(id));

// --- Actions: Update / Delete ---

When(
  "I update plant {string} to name {string} in category {string} with price {float} and quantity {int}",
  (existingName: string, newName: string, category: string, price: number, quantity: number) =>
    world.submitUpdatePlant(world.plant(existingName).id, {
      name: newName,
      categoryId: world.categoryId(category),
      price,
      quantity,
    }),
);

When(
  "I update plant {string} in category {string} with price {float} and raw quantity {string}",
  (existingName: string, category: string, price: number, rawQuantity: string) => {
    const existing = world.plant(existingName);
    const rawBody = buildRawPlantJson({
      name: existing.name,
      categoryIdToken: String(world.categoryId(category)),
      priceToken: String(price),
      quantityToken: rawQuantity,
    });
    return world.submitUpdatePlantRaw(existing.id, rawBody);
  },
);

When("I delete plant {string}", (name: string) => world.submitDeletePlant(world.plant(name).id));

When("I remove the sale and delete plant {string} again", (name: string) =>
  world.removeSeededSale().then(() => world.submitDeletePlant(world.plant(name).id)),
);

// --- Assertions: Envelope & Errors ---

Then("the plant API status is {int} with message {string}", (status: number, message: string) => {
  const response = world.requireResponse();
  expect(response.status).to.equal(status);
  const envelope = readEnvelope(response);
  expect(envelope.success).to.equal(status < 300);
  expect(envelope.message).to.equal(message);
});

Then("the plant API status is {int} with success {word}", (status: number, expectedSuccess: string) => {
  const response = world.requireResponse();
  expect(response.status).to.equal(status);
  const envelope = readEnvelope(response);
  expect(envelope.success).to.equal(expectedSuccess === "true");
  expect(envelope.message).to.be.a("string").and.not.empty;
});

Then(
  "the plant validation error for {string} is {string}",
  (field: string, expectedMessage: string) => {
    const envelope = readEnvelope(world.requireResponse());
    expect(envelope.errors, "Response errors object").to.be.an("object");
    expect(envelope.errors).to.have.property(field, expectedMessage);
  },
);

Then("the plant validation errors contain a message for {string}", (field: string) => {
  const envelope = readEnvelope(world.requireResponse());
  expect(envelope.errors, "Response errors object").to.be.an("object");
  expect(envelope.errors?.[field]).to.be.a("string").and.not.empty;
});

Then(
  "the plant validation errors contain only {string} with message {string}",
  (field: string, expectedMessage: string) => {
    const envelope = readEnvelope(world.requireResponse());
    expect(envelope.errors).to.deep.equal({ [field]: expectedMessage });
  },
);

Then("the plant response omits data", () => {
  const envelope = readEnvelope(world.requireResponse());
  expect(envelope).not.to.have.property("data");
});

// --- Assertions: Plant Data & Persistence ---

Then(
  "the returned plant has name {string}, category {string} under {string}, price {float}, quantity {int} and lowStock {word}",
  (
    name: string,
    categoryName: string,
    parentCategoryName: string,
    price: number,
    quantity: number,
    lowStockWord: string,
  ) => {
    const envelope = readEnvelope(world.requireResponse());
    const plant = readPlant(envelope.data);
    expect(plant.id).to.be.a("number").and.greaterThan(0);
    expect(plant).to.include({
      name,
      categoryId: world.categoryId(categoryName),
      categoryName,
      parentCategoryId: world.categoryId(parentCategoryName),
      parentCategoryName,
      price,
      quantity,
      lowStock: lowStockWord === "true",
    });
  },
);

Then(
  "the returned plant has name {string}, price {float}, quantity {int} and lowStock {word}",
  (name: string, price: number, quantity: number, lowStockWord: string) => {
    const envelope = readEnvelope(world.requireResponse());
    const plant = readPlant(envelope.data);
    expect(plant.id).to.be.a("number").and.greaterThan(0);
    expect(plant).to.include({
      name,
      price,
      quantity,
      lowStock: lowStockWord === "true",
    });
  },
);

Then("fetching the returned plant by ID returns identical details", () => {
  const created = readPlant(readEnvelope(world.requireResponse()).data);
  return world.submitGetPlant(created.id, true).then(() => {
    const followUp = world.requireFollowUpResponse();
    expect(followUp.status).to.equal(200);
    const fetched = readPlant(readEnvelope(followUp).data);
    expect(fetched).to.deep.equal(created);
  });
});

Then("fetching plant {string} still shows quantity {int}", (name: string, expectedQty: number) => {
  const target = world.plant(name);
  return world.submitGetPlant(target.id, true).then(() => {
    const followUp = world.requireFollowUpResponse();
    expect(followUp.status).to.equal(200);
    const fetched = readPlant(readEnvelope(followUp).data);
    expect(fetched.quantity).to.equal(expectedQty);
  });
});

Then("fetching and deleting plant {string} both return 404 {string}", (name: string, message: string) => {
  const target = world.plant(name);
  return world
    .submitGetPlant(target.id, true)
    .then(() => {
      const getRes = world.requireFollowUpResponse();
      expect(getRes.status).to.equal(404);
      expect(readEnvelope(getRes)).to.include({ success: false, message });
      return world.submitDeletePlant(target.id, true);
    })
    .then(() => {
      const delRes = world.requireFollowUpResponse();
      expect(delRes.status).to.equal(404);
      expect(readEnvelope(delRes)).to.include({ success: false, message });
    });
});

// --- Assertions: Lists & Pagination ---

Then(
  "the plant list page {int} has size {int}, totalElements {int} and plants in order:",
  (pageNum: number, size: number, totalElements: number, table: DataTable) => {
    const page = readPlantPage(readEnvelope(world.requireResponse()).data);
    expect(page.page).to.equal(pageNum);
    expect(page.size).to.equal(size);
    expect(page.totalElements).to.equal(totalElements);

    const expected = table.hashes().map((row) => ({
      name: row.name,
      lowStock: row.lowStock === "true",
    }));
    const actual = page.content.map((plant) => ({
      name: plant.name,
      lowStock: plant.lowStock,
    }));
    expect(actual).to.deep.equal(expected);
  },
);

Then(
  "page 1 returns {int} plants and page 2 returns the remaining {int} plants of {int} total",
  (page1Count: number, page2Count: number, total: number) => {
    const page1 = readPlantPage(readEnvelope(world.requireResponse()).data);
    expect(page1.page).to.equal(1);
    expect(page1.size).to.equal(10);
    expect(page1.totalElements).to.equal(total);
    expect(page1.totalPages).to.equal(2);
    expect(page1.first).to.equal(true);
    expect(page1.last).to.equal(false);
    expect(page1.content).to.have.length(page1Count);

    if (!world.secondaryResponse) {
      throw new Error("Expected page 2 response to be recorded");
    }
    expect(world.secondaryResponse.status).to.equal(200);
    const page2 = readPlantPage(readEnvelope(world.secondaryResponse).data);
    expect(page2.page).to.equal(2);
    expect(page2.size).to.equal(10);
    expect(page2.totalElements).to.equal(total);
    expect(page2.totalPages).to.equal(2);
    expect(page2.first).to.equal(false);
    expect(page2.last).to.equal(true);
    expect(page2.content).to.have.length(page2Count);

    const combinedIds = new Set([...page1.content, ...page2.content].map((p) => p.id));
    expect(combinedIds.size).to.equal(total);
  },
);

Then("the plant list returns totalElements {int} with names {string}", (total: number, csvNames: string) => {
  const page = readPlantPage(readEnvelope(world.requireResponse()).data);
  expect(page.totalElements).to.equal(total);
  const expectedNames = csvNames ? csvNames.split(", ") : [];
  expect(page.content.map((p) => p.name)).to.deep.equal(expectedNames);
});

Then("the plant list is empty with totalElements 0", () => {
  const page = readPlantPage(readEnvelope(world.requireResponse()).data);
  expect(page.totalElements).to.equal(0);
  expect(page.content).to.deep.equal([]);
});
