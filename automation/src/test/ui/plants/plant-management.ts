import { Before, DataTable, Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import {
  addPlantPath,
  editPlantPath,
  PlantFormField,
  plantFormPage,
} from "../../../main/ui/pages/plant-form.page";
import {
  adminLoginPath,
  plantListPage,
  plantListPath,
  PlantRowSnapshot,
} from "../../../main/ui/pages/plant-list.page";
import { parseCategorySpecs } from "../../support/category-spec";
import { PlantWorld } from "../../support/plants";

let world: PlantWorld;

Before(() => {
  world = new PlantWorld();
});

// Runs after each scenario, including failed assertions, so seeded and UI-created records are removed.
afterEach(() => {
  world?.clean();
});

function findRow(rows: PlantRowSnapshot[], name: string): PlantRowSnapshot {
  const match = rows.find((row) => row.name === name);
  if (!match) {
    throw new Error(
      `Expected plant row "${name}" in table, found: ${rows.map((r) => r.name).join(", ")}`,
    );
  }
  return match;
}

// --- Preconditions ---

Given("an authenticated admin is using the admin plant UI", () => {
  plantListPage.loginAsAdmin();
  plantListPage.trackCreatedPlantIds((id) => {
    if (!world.createdPlantIds.includes(id)) {
      world.createdPlantIds.push(id);
    }
  });
});

Given("the browser has no admin session", () => {
  plantListPage.clearAdminSession();
});

Given(/^the UI plant categories are (.+)$/, (entries: string) => {
  world.seedCategories(parseCategorySpecs(entries));
});

Given(
  "the UI plant {string} exists in category {string} with price {float} and quantity {int}",
  (name: string, category: string, price: number, quantity: number) =>
    world.seedPlant(name, category, price, quantity),
);

Given("the following UI plants exist:", (table: DataTable) => {
  const entries = table.hashes().map((row) => ({
    name: row.name,
    category: row.category,
    price: Number(row.price),
    quantity: Number(row.quantity),
  }));
  world.seedPlants(entries);
});

Given(
  "{int} UI plants exist in category {string} including {string} priced at {float} with quantity {int}",
  (count: number, category: string, featuredName: string, price: number, quantity: number) => {
    const entries: Array<{ name: string; category: string; price: number; quantity: number }> = [
      { name: featuredName, category, price, quantity },
    ];
    for (let i = 1; i < count; i++) {
      entries.push({
        name: `Catalog Plant ${String(i).padStart(2, "0")}`,
        category,
        price: 10 + i,
        quantity: 5 + i,
      });
    }
    world.seedPlants(entries);
  },
);

Given(
  "a UI sale of quantity {int} exists for plant {string}",
  (quantity: number, plantName: string) => world.seedSaleForPlant(plantName, quantity),
);

Given("UI plant ID {int} does not exist", (id: number) => world.verifyPlantAbsent(id));

// --- Navigation & List Actions ---

When("I open the admin plant list", () => {
  plantListPage.open();
});

When("I navigate directly to the admin plant list as a guest", () => {
  plantListPage.openAsGuest();
});

When("I open page {int} of the admin plant list", (pageNumber: number) => {
  plantListPage.goToPage(pageNumber);
});

When("I search the plant list for {string}", (term: string) => {
  plantListPage.searchByName(term);
});

When("I filter the plant list by {string}", (categoryLabel: string) => {
  plantListPage.selectCategoryFilter(categoryLabel);
});

When(/^I click the (name|price|quantity) sort header$/, (column: "name" | "price" | "quantity") => {
  plantListPage.sortBy(column);
});

When("I click Delete on plant {string} and cancel confirmation", (name: string) => {
  plantListPage.openDeleteDialog(world.plant(name).id).then((prompt) => {
    expect(prompt).to.contain(name);
    plantListPage.cancelDelete();
  });
});

When("I click Delete on plant {string} and confirm deletion", (name: string) => {
  plantListPage.openDeleteDialog(world.plant(name).id).then(() => {
    plantListPage.confirmDelete();
  });
});

When("I click Add Plant from the plant list", () => {
  plantListPage.openAddPlant();
});

When("I open the Add Plant form directly", () => {
  plantFormPage.openAdd();
});

When("I click Edit on plant {string}", (name: string) => {
  plantListPage.openEditForPlant(world.plant(name).id);
});

When("I open the Edit Plant form for {string}", (name: string) => {
  plantFormPage.openEdit(world.plant(name).id);
});

When("I navigate directly to the Edit Plant page for nonexistent ID {int}", (id: number) => {
  plantFormPage.openEdit(id, true);
});

// --- Form Actions ---

When(
  "I submit the Add Plant form with name {string}, category {string}, price {string} and quantity {string}",
  (name: string, category: string, price: string, quantity: string) => {
    plantFormPage.submitPlant({
      name,
      categoryLabel: category || undefined,
      price,
      quantity,
    });
  },
);

When("I submit the plant form without filling fields", () => {
  plantFormPage.submitPlant();
});

When(
  "I update the Edit Plant form to name {string}, category {string}, price {string} and quantity {string} and save",
  (name: string, category: string, price: string, quantity: string) => {
    plantFormPage.saveAndReturnToList({ name, categoryLabel: category, price, quantity });
  },
);

When(
  "I fill the plant form with name {string}, category {string}, price {string}, quantity {string} and click Cancel",
  (name: string, category: string, price: string, quantity: string) => {
    plantFormPage.cancelForm({
      name,
      categoryLabel: category || undefined,
      price,
      quantity,
    });
  },
);

When(
  "I change the Edit Plant price to {string} and quantity to {string} and click Cancel",
  (price: string, quantity: string) => {
    plantFormPage.cancelForm({ price, quantity });
  },
);

// --- List Assertions ---

Then(
  "the plant list shows the Add Plant button, expected columns, and {int} alphabetically sorted rows",
  (expectedCount: number) => {
    plantListPage.readPathname().then((pathname) => {
      expect(pathname).to.equal(plantListPath);
    });
    plantListPage.readAddButton().then((button) => {
      expect(button.visible, "Add Plant button visible").to.equal(true);
      expect(button.text).to.contain("Add Plant");
    });
    plantListPage.readHeaderLabels().then((labels) => {
      expect(labels).to.deep.equal(["Name", "Category", "Price", "Quantity", "Actions"]);
    });
    plantListPage.readRows().then((rows) => {
      expect(rows).to.have.length(expectedCount);
      const names = rows.map((row) => row.name);
      expect(names).to.deep.equal([...names].sort((a, b) => a.localeCompare(b)));
      for (const row of rows) {
        expect(row.hasEditAction, `Edit action for ${row.name}`).to.equal(true);
        expect(row.hasDeleteAction, `Delete action for ${row.name}`).to.equal(true);
      }
    });
  },
);

Then("the plant list displays {int} rows", (expectedCount: number) => {
  plantListPage.readRows().then((rows) => {
    expect(rows).to.have.length(expectedCount);
  });
});

Then("the plant list shows plants in order {string}", (csvNames: string) => {
  const expected = csvNames.split(", ");
  plantListPage.readRows().then((rows) => {
    expect(rows.map((row) => row.name)).to.deep.equal(expected);
  });
});

Then(
  "the plant row {string} displays price {string}, quantity {string} and Low badge {word}",
  (name: string, price: string, quantity: string, lowWord: string) => {
    plantListPage.readRows().then((rows) => {
      const row = findRow(rows, name);
      expect(row.price).to.equal(price);
      expect(row.quantity).to.equal(quantity);
      expect(row.hasLowBadge).to.equal(lowWord === "true");
    });
  },
);

Then(
  "the plant row {string} displays category {string}, price {string}, quantity {string} and Low badge {word}",
  (name: string, category: string, price: string, quantity: string, lowWord: string) => {
    plantListPage.readRows().then((rows) => {
      const row = findRow(rows, name);
      expect(row.categorySub).to.equal(category);
      expect(row.price).to.equal(price);
      expect(row.quantity).to.equal(quantity);
      expect(row.hasLowBadge).to.equal(lowWord === "true");
    });
  },
);

Then("the plant list displays the empty message {string}", (message: string) => {
  plantListPage.readRows().then((rows) => {
    expect(rows).to.have.length(0);
  });
  plantListPage.readEmptyMessage().then((empty) => {
    expect(empty.visible, "Empty state visible").to.equal(true);
    expect(empty.text).to.equal(message);
  });
});

Then("the plant list does not contain {string}", (name: string) => {
  plantListPage.readPathname().then((pathname) => {
    expect(pathname).to.equal(plantListPath);
  });
  plantListPage.readRows().then((rows) => {
    expect(rows.map((row) => row.name)).not.to.include(name);
  });
});

Then("the plant list contains {string}", (name: string) => {
  plantListPage.readPathname().then((pathname) => {
    expect(pathname).to.equal(plantListPath);
  });
  plantListPage.readRows().then((rows) => {
    expect(rows.map((row) => row.name)).to.include(name);
  });
});

Then("the plant page shows alert {string}", (message: string) => {
  plantListPage.readAlert().then((alert) => {
    expect(alert.visible, "Alert visible").to.equal(true);
    expect(alert.text).to.contain(message);
  });
});

Then("the browser is redirected to the admin login page", () => {
  plantListPage.readGuestRedirectState().then((state) => {
    expect(state.pathname).to.equal(adminLoginPath);
    expect(state.tableExists, "Plant table absent on login page").to.equal(false);
  });
});

// --- Form Assertions ---

Then(
  "the Add Plant page opens with category option {string} and excludes main category {string}",
  (subCategory: string, mainCategory: string) => {
    plantFormPage.readPathname().then((pathname) => {
      expect(pathname).to.equal(addPlantPath);
    });
    plantFormPage.readCategoryOptionLabels().then((options) => {
      expect(options).to.include(subCategory);
      expect(options).not.to.include(mainCategory);
    });
  },
);

Then(
  /^the red inline error below (name|category|price|quantity) is "([^"]+)"$/,
  (field: PlantFormField, expectedMessage: string) => {
    plantFormPage.readFieldErrorInfo(field).then((info) => {
      expect(info.text).to.equal(expectedMessage);
      expect(info.isBelowInput, `Error below ${field} input`).to.equal(true);
      expect(info.isRed, `Red error text for ${field}`).to.equal(true);
    });
  },
);

Then(
  "the Edit Plant form for {string} is pre-filled with category {string}, price {string} and quantity {string}",
  (name: string, category: string, price: string, quantity: string) => {
    plantFormPage.readPathname().then((pathname) => {
      expect(pathname).to.equal(editPlantPath(world.plant(name).id));
    });
    plantFormPage.readCurrentValues().then((values) => {
      expect(values).to.deep.equal({
        name,
        categoryLabel: category,
        price,
        quantity,
      });
    });
  },
);

Then("the Edit Plant page displays {string} without the form", (message: string) => {
  plantFormPage.readNotFoundState().then((state) => {
    expect(state.visible, "Not-found message visible").to.equal(true);
    expect(state.message).to.equal(message);
    expect(state.formVisible, "Edit form hidden").to.equal(false);
  });
});
