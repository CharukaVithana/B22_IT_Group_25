import { Before, DataTable, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import {
  AdminSaleRecord,
  BuyInfo,
  createPurchase,
  createPurchaseRaw,
  getBuyInfo,
  listAdminSales,
  listPurchases,
  loadPurchasePayload,
  PagedResponse,
  PurchaseRecord,
  updatePlantPrice,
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

Given("a second authenticated client for purchase API tests", () => {
  return world.createSecondAuthenticatedClient();
});

Given("the following client purchases exist:", (table: DataTable) => {
  for (const row of table.hashes()) {
    const plantName = row.plant;
    const price = Number(row.price);
    const stock = Number(row.stock);
    const quantity = Number(row.quantity);
    const isSecond = row.client === "second";
    world.seedPlant(plantName, price, stock).then((seeded) => {
      const token = isSecond ? world.secondClient!.token : world.client.token;
      return loadPurchasePayload("purchase-plant.json", {
        plantId: seeded.id,
        quantity,
      }).then((payload) =>
        createPurchase(token, payload).then((res) => {
          expect(res.status, `Seed ${row.client} purchase of ${plantName}`).to.equal(201);
          const id = res.body.data?.id as number;
          expect(id, "Seeded purchase ID").to.be.a("number");
          world.trackSale(id);
          if (isSecond) {
            world.clientBPurchaseId = id;
          } else {
            world.createdPurchaseIds.push(id);
            world.clientAPurchaseId = id;
          }
        }),
      );
    });
  }
});

Given(
  "the primary client has purchased {int} unit of {string}",
  (quantity: number, plantAlias: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    return loadPurchasePayload("purchase-plant.json", {
      plantId: plant!.id,
      quantity,
    }).then((payload) =>
      createPurchase(world.client.token, payload).then((res) => {
        expect(res.status, `Seed purchase of ${plantAlias}`).to.equal(201);
        const id = res.body.data?.id as number;
        expect(id, "Seeded purchase ID").to.be.a("number");
        world.trackSale(id);
        world.createdPurchaseIds.push(id);
        world.clientAPurchaseId = id;
      }),
    );
  },
);

Given(
  "the second client has purchased {int} unit of {string}",
  (quantity: number, plantAlias: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    expect(world.secondClient, "Second client session").to.not.be.undefined;
    return loadPurchasePayload("purchase-plant.json", {
      plantId: plant!.id,
      quantity,
    }).then((payload) =>
      createPurchase(world.secondClient!.token, payload).then((res) => {
        expect(res.status, `Seed second client purchase of ${plantAlias}`).to.equal(201);
        const id = res.body.data?.id as number;
        expect(id, "Second client purchase ID").to.be.a("number");
        world.trackSale(id);
        world.clientBPurchaseId = id;
      }),
    );
  },
);

Given(
  "the primary client has made {int} separate purchases of {int} unit of {string}",
  (count: number, quantity: number, plantAlias: string) => {
    const plant = world.plants.get(plantAlias);
    expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
    for (let i = 0; i < count; i += 1) {
      loadPurchasePayload("purchase-plant.json", {
        plantId: plant!.id,
        quantity,
      }).then((payload) =>
        createPurchase(world.client.token, payload).then((res) => {
          expect(res.status, `Seed purchase #${i + 1}`).to.equal(201);
          const id = res.body.data?.id as number;
          expect(id, `Purchase #${i + 1} ID`).to.be.a("number");
          world.trackSale(id);
          world.createdPurchaseIds.push(id);
        }),
      );
    }
  },
);

Given("an admin updates the price of {string} to {float}", (plantAlias: string, newPrice: number) => {
  const plant = world.plants.get(plantAlias);
  expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
  return world.ensureAdminToken().then((adminToken) =>
    updatePlantPrice(
      adminToken,
      {
        id: plant!.id,
        name: plant!.name,
        categoryId: plant!.subCategoryId,
        quantity: plant!.quantity,
      },
      newPrice,
    ).then((res) => {
      expect(res.status, "Admin update plant price status").to.equal(200);
    }),
  );
});

When("the client requests their purchase history", () => {
  return listPurchases(world.client.token).then((res) => {
    world.response = res;
  });
});

When("both clients request their purchase histories", () => {
  expect(world.secondClient, "Second client session").to.not.be.undefined;
  return listPurchases(world.client.token).then((resA) => {
    world.response = resA;
    return listPurchases(world.secondClient!.token).then((resB) => {
      world.secondResponse = resB;
    });
  });
});

When(
  "the client requests purchase history page {int} with size {int}",
  (page: number, size: number) => {
    return listPurchases(world.client.token, { page, size }).then((res) => {
      world.response = res;
    });
  },
);

When(
  "the client requests purchase history page {int} and page {int} with size {int}",
  (page1: number, page2: number, size: number) => {
    return listPurchases(world.client.token, { page: page1, size }).then((res1) => {
      world.response = res1;
      return listPurchases(world.client.token, { page: page2, size }).then((res2) => {
        world.secondResponse = res2;
      });
    });
  },
);

When("the client requests buy-info for {string} and then their purchase history", (plantAlias: string) => {
  const plant = world.plants.get(plantAlias);
  expect(plant, `Seeded plant ${plantAlias}`).to.not.be.undefined;
  return getBuyInfo(world.client.token, plant!.id).then((buyInfoRes) => {
    world.followUpResponse = buyInfoRes;
    return listPurchases(world.client.token).then((historyRes) => {
      world.response = historyRes;
    });
  });
});

Then(
  "the purchase response has quantity {int}, unit price {float}, and total price {float}",
  (expectedQty: number, expectedUnitPrice: number, expectedTotalPrice: number) => {
    const data = world.response.body.data as PurchaseRecord | undefined;
    expect(data, "purchase data").to.be.an("object");
    expect(data?.id, "data.id").to.be.a("number");
    expect(data?.quantity, "data.quantity").to.equal(expectedQty);
    expect(data?.unitPrice, "data.unitPrice").to.equal(expectedUnitPrice);
    expect(data?.totalPrice, "data.totalPrice").to.equal(expectedTotalPrice);
  },
);

Then(
  "Admin Sales lists the created purchase for the client with unit price {float} and total price {float}",
  (expectedUnitPrice: number, expectedTotalPrice: number) => {
    const created = world.response.body.data as PurchaseRecord | undefined;
    expect(created?.id, "Created purchase ID").to.be.a("number");
    return world.ensureAdminToken().then((adminToken) =>
      listAdminSales(adminToken, {
        customerType: "CLIENT",
        search: world.client.username,
      }).then((res) => {
        expect(res.status, "Admin sales status").to.equal(200);
        const rows = (res.body.data as PagedResponse<AdminSaleRecord> | undefined)?.content ?? [];
        const match = rows.find((item) => item.id === created!.id);
        expect(match, `Admin sale matching purchase ID ${created!.id}`).to.not.be.undefined;
        expect(match?.customer, "sale.customer").to.equal(world.client.username);
        expect(match?.unitPrice, "sale.unitPrice").to.equal(expectedUnitPrice);
        expect(match?.totalPrice, "sale.totalPrice").to.equal(expectedTotalPrice);
      }),
    );
  },
);

Then("the purchase history is empty with totalElements {int}", (expectedTotal: number) => {
  const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord> | undefined;
  expect(purchaseHistory, "history data").to.be.an("object");
  expect(purchaseHistory?.content, "data.content").to.be.an("array").and.have.length(0);
  expect(purchaseHistory?.totalElements, "data.totalElements").to.equal(expectedTotal);
});

Then("the primary client history contains only their Aloe purchase ID", () => {
  expect(world.response.status, "Client A history status").to.equal(200);
  expect(world.response.body.success, "Client A history success").to.equal(true);
  const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord> | undefined;
  const ids = (purchaseHistory?.content ?? []).map((row) => row.id);
  expect(ids, "Client A purchase IDs").to.deep.equal([world.clientAPurchaseId]);
});

Then("the second client history contains only their Fern purchase ID", () => {
  expect(world.secondResponse, "Client B history response").to.not.be.undefined;
  expect(world.secondResponse!.status, "Client B history status").to.equal(200);
  expect(world.secondResponse!.body.success, "Client B history success").to.equal(true);
  const purchaseHistory = world.secondResponse!.body.data as PagedResponse<PurchaseRecord> | undefined;
  const ids = (purchaseHistory?.content ?? []).map((row) => row.id);
  expect(ids, "Client B purchase IDs").to.deep.equal([world.clientBPurchaseId]);
});

Then(
  "the purchase history lists {string} before {string} in descending date order",
  (firstAlias: string, secondAlias: string) => {
    const firstPlant = world.plants.get(firstAlias);
    const secondPlant = world.plants.get(secondAlias);
    expect(firstPlant, `Plant ${firstAlias}`).to.not.be.undefined;
    expect(secondPlant, `Plant ${secondAlias}`).to.not.be.undefined;

    const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord> | undefined;
    const rows = purchaseHistory?.content ?? [];
    expect(rows.length, "Purchase history length").to.be.at.least(2);
    const firstIdx = rows.findIndex((r) => r.plantName === firstPlant!.name);
    const secondIdx = rows.findIndex((r) => r.plantName === secondPlant!.name);
    expect(firstIdx, `${firstAlias} index`).to.be.at.least(0);
    expect(secondIdx, `${secondAlias} index`).to.be.at.least(0);
    expect(firstIdx, `${firstAlias} should appear before ${secondAlias}`).to.be.lessThan(secondIdx);

    const firstTime = Date.parse(rows[firstIdx].purchaseDate ?? "");
    const secondTime = Date.parse(rows[secondIdx].purchaseDate ?? "");
    expect(firstTime, "purchaseDate descending").to.be.at.least(secondTime);
  },
);

Then("the purchase history page is {int} and content is empty", (expectedPage: number) => {
  const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord> | undefined;
  expect(purchaseHistory, "history data").to.be.an("object");
  expect(purchaseHistory?.page, "data.page").to.equal(expectedPage);
  expect(purchaseHistory?.content, "data.content").to.be.an("array").and.have.length(0);
});

Then(
  "page 1 contains the 2 newest purchases and page 2 contains only the oldest purchase",
  () => {
    expect(world.response.status, "Page 1 status").to.equal(200);
    expect(world.response.body.success, "Page 1 success").to.equal(true);
    expect(world.secondResponse, "Page 2 response").to.not.be.undefined;
    expect(world.secondResponse!.status, "Page 2 status").to.equal(200);
    expect(world.secondResponse!.body.success, "Page 2 success").to.equal(true);

    const page1 = world.response.body.data as PagedResponse<PurchaseRecord>;
    const page2 = world.secondResponse!.body.data as PagedResponse<PurchaseRecord>;
    const [p1, p2, p3] = world.createdPurchaseIds;

    expect(page1.page, "page 1 number").to.equal(1);
    expect(page1.content.map((r) => r.id), "page 1 IDs").to.deep.equal([p3, p2]);
    expect(page2.page, "page 2 number").to.equal(2);
    expect(page2.content.map((r) => r.id), "page 2 IDs").to.deep.equal([p1]);
  },
);

Then("buy-info shows the updated unit price {float}", (expectedPrice: number) => {
  expect(world.followUpResponse, "Buy-info response").to.not.be.undefined;
  expect(world.followUpResponse!.status, "Buy-info status").to.equal(200);
  const data = world.followUpResponse!.body.data as BuyInfo | undefined;
  expect(data?.unitPrice, "Updated buy-info unitPrice").to.equal(expectedPrice);
});

Then(
  "the purchase history has 1 item matching the original purchase ID with unit price {float} and total price {float}",
  (expectedUnitPrice: number, expectedTotalPrice: number) => {
    expect(world.response.status, "History status").to.equal(200);
    expect(world.response.body.success, "History success").to.equal(true);
    const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord>;
    expect(purchaseHistory.totalElements, "data.totalElements").to.equal(1);
    expect(purchaseHistory.content, "data.content").to.have.length(1);
    expect(purchaseHistory.content[0].id, "original purchase ID").to.equal(world.clientAPurchaseId);
    expect(purchaseHistory.content[0].unitPrice, "retained unitPrice").to.equal(expectedUnitPrice);
    expect(purchaseHistory.content[0].totalPrice, "retained totalPrice").to.equal(expectedTotalPrice);
  },
);

When(/^the client submits a raw purchase with quantity (.+)$/, (rawQuantity: string) => {
  expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
  const rawBody = `{"plantId":${world.plant!.id},"quantity":${rawQuantity}}`;
  return createPurchaseRaw(world.client.token, rawBody).then((res) => {
    world.response = res;
  });
});

When(
  "the client requests purchase history with query {string} set to {string}",
  (param: string, value: string) => {
    return listPurchases(world.client.token, { [param]: value }).then((res) => {
      world.response = res;
    });
  },
);

When(
  "a {string} submits a raw purchase body {string} with Content-Type {string}",
  (role: string, bodyType: string, contentType: string) => {
    expect(world.plant, "Seeded plant must exist").to.not.be.undefined;
    const rawBody =
      bodyType === "malformed"
        ? `{"plantId":${world.plant!.id},"quantity":`
        : JSON.stringify({ plantId: world.plant!.id, quantity: 1 });

    if (role === "Guest") {
      return createPurchaseRaw(undefined, rawBody, contentType).then((res) => {
        world.response = res;
      });
    }
    if (role === "Admin") {
      return world.ensureAdminToken().then((adminToken) =>
        createPurchaseRaw(adminToken, rawBody, contentType).then((res) => {
          world.response = res;
        }),
      );
    }
    return createPurchaseRaw(world.client.token, rawBody, contentType).then((res) => {
      world.response = res;
    });
  },
);
