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

function readHistory(
  res: Cypress.Response<{ success?: boolean; data?: unknown }> | undefined,
  label: string,
): PagedResponse<PurchaseRecord> {
  expect(res, `${label} response`).to.not.be.undefined;
  expect(res!.status, `${label} status`).to.equal(200);
  expect(res!.body.success, `${label} success`).to.equal(true);
  const data = res!.body.data as PagedResponse<PurchaseRecord> | undefined;
  expect(data, `${label} data`).to.be.an("object");
  return data!;
}

When("the client requests buy-info for the seeded plant", () => {
  return getBuyInfo(world.client.token, world.requirePlant().id).then((res) => {
    world.response = res;
  });
});

When("the client requests buy-info for nonexistent plant ID {int}", (plantId: number) => {
  return getBuyInfo(world.client.token, plantId).then((res) => {
    world.response = res;
  });
});

function submitPurchasePayload(
  fixtureName: "purchase-plant.json" | "purchase-missing-quantity.json",
  values: Record<string, string | number | boolean | null>,
) {
  return loadPurchasePayload(fixtureName, values).then((payload) =>
    createPurchase(world.client.token, payload).then((res) => {
      world.response = res;
      const data = res.body?.data as PurchaseRecord | undefined;
      if (res.status === 201 && data?.id) {
        world.trackSale(data.id);
      }
    }),
  );
}

When("the client submits a purchase with quantity omitted", () => {
  return submitPurchasePayload("purchase-missing-quantity.json", {
    plantId: world.requirePlant().id,
  });
});

When("the client submits a purchase for quantity {float}", (quantity: number) => {
  return submitPurchasePayload("purchase-plant.json", {
    plantId: world.requirePlant().id,
    quantity,
  });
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
  return getBuyInfo(world.client.token, world.requirePlant().id).then((res) => {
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
    const isSecond = row.client === "second";
    world.seedPlant(plantName, Number(row.price), Number(row.stock)).then((seeded) => {
      const token = isSecond ? world.secondClient!.token : world.client.token;
      return world
        .seedPurchase(token, seeded.id, Number(row.quantity), `Seed ${row.client} purchase of ${plantName}`)
        .then((created) => {
          if (isSecond) {
            world.clientBPurchaseId = created.id;
          } else {
            world.createdPurchaseIds.push(created.id);
            world.clientAPurchaseId = created.id;
          }
        });
    });
  }
});

Given(
  "the primary client has purchased {int} unit of {string}",
  (quantity: number, plantAlias: string) => {
    const plant = world.requirePlant(plantAlias);
    return world
      .seedPurchase(world.client.token, plant.id, quantity, `Seed purchase of ${plantAlias}`)
      .then((created) => {
        world.createdPurchaseIds.push(created.id);
        world.clientAPurchaseId = created.id;
      });
  },
);

Given(
  "the primary client has made {int} separate purchases of {int} unit of {string}",
  (count: number, quantity: number, plantAlias: string) => {
    const plant = world.requirePlant(plantAlias);
    for (let i = 0; i < count; i += 1) {
      world
        .seedPurchase(world.client.token, plant.id, quantity, `Seed purchase #${i + 1}`)
        .then((created) => {
          world.createdPurchaseIds.push(created.id);
        });
    }
  },
);

Given("an admin updates the price of {string} to {float}", (plantAlias: string, newPrice: number) => {
  const plant = world.requirePlant(plantAlias);
  return world.ensureAdminToken().then((adminToken) =>
    updatePlantPrice(
      adminToken,
      {
        id: plant.id,
        name: plant.name,
        categoryId: plant.subCategoryId,
        quantity: plant.quantity,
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
  const plant = world.requirePlant(plantAlias);
  return getBuyInfo(world.client.token, plant.id).then((buyInfoRes) => {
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
  const purchaseHistory = readHistory(world.response, "Client A history");
  const ids = (purchaseHistory.content ?? []).map((row) => row.id);
  expect(ids, "Client A purchase IDs").to.deep.equal([world.clientAPurchaseId]);
});

Then("the second client history contains only their Fern purchase ID", () => {
  const purchaseHistory = readHistory(world.secondResponse, "Client B history");
  const ids = (purchaseHistory.content ?? []).map((row) => row.id);
  expect(ids, "Client B purchase IDs").to.deep.equal([world.clientBPurchaseId]);
});

Then(
  "the purchase history lists {string} before {string} in descending date order",
  (firstAlias: string, secondAlias: string) => {
    const firstPlant = world.requirePlant(firstAlias);
    const secondPlant = world.requirePlant(secondAlias);

    const purchaseHistory = world.response.body.data as PagedResponse<PurchaseRecord> | undefined;
    const rows = purchaseHistory?.content ?? [];
    expect(rows.length, "Purchase history length").to.be.at.least(2);
    const firstIdx = rows.findIndex((r) => r.plantName === firstPlant.name);
    const secondIdx = rows.findIndex((r) => r.plantName === secondPlant.name);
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
    const page1 = readHistory(world.response, "Page 1");
    const page2 = readHistory(world.secondResponse, "Page 2");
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
    const purchaseHistory = readHistory(world.response, "History");
    expect(purchaseHistory.totalElements, "data.totalElements").to.equal(1);
    expect(purchaseHistory.content, "data.content").to.have.length(1);
    expect(purchaseHistory.content[0].id, "original purchase ID").to.equal(world.clientAPurchaseId);
    expect(purchaseHistory.content[0].unitPrice, "retained unitPrice").to.equal(expectedUnitPrice);
    expect(purchaseHistory.content[0].totalPrice, "retained totalPrice").to.equal(expectedTotalPrice);
  },
);

When(/^the client submits a raw purchase with quantity (.+)$/, (rawQuantity: string) => {
  const rawBody = `{"plantId":${world.requirePlant().id},"quantity":${rawQuantity}}`;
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
    const plantId = world.requirePlant().id;
    const rawBody =
      bodyType === "malformed"
        ? `{"plantId":${plantId},"quantity":`
        : JSON.stringify({ plantId, quantity: 1 });

    const submitWith = (token?: string) =>
      createPurchaseRaw(token, rawBody, contentType).then((res) => {
        world.response = res;
      });

    if (role === "Admin") {
      return world.ensureAdminToken().then(submitWith);
    }
    return submitWith(role === "Guest" ? undefined : world.client.token);
  },
);
