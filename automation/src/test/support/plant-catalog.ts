import { categories, Category, login, request } from "../../main/api/categories.client";
import { createPlant, deletePlant, listPlants, Plant } from "../../main/api/plants.client";
import { readEnvelope, readPlantPage } from "./plants";

// The fixed records that the plant catalog cases check. Created before each catalog feature, deleted after it.
const catalogCategories: Array<{ name: string; parent?: string }> = [
  { name: "Indoor" },
  { name: "Outdoor" },
  { name: "Succulent", parent: "Indoor" },
  { name: "Ferns", parent: "Indoor" },
  { name: "Herbs", parent: "Outdoor" },
];

const catalogPlants = [
  { name: "Aloe Vera", category: "Succulent", price: 12.5, quantity: 20 },
  { name: "Basil Pot", category: "Herbs", price: 10, quantity: 0 },
  { name: "Boston Fern", category: "Ferns", price: 18.75, quantity: 4 },
  { name: "Jade Plant", category: "Succulent", price: 25, quantity: 5 },
  { name: "Maidenhair Fern", category: "Ferns", price: 30, quantity: 20 },
  { name: "Mint Pot", category: "Herbs", price: 8, quantity: 20 },
  ...Array.from({ length: 10 }, (_, index) => ({
    name: `Test Plant ${index + 7}`, category: "Succulent", price: 1, quantity: 20,
  })),
];

const isCatalogPlant = (plant: Plant) =>
  catalogPlants.some(({ name, category, price, quantity }) =>
    plant.name === name && plant.categoryName === category && plant.price === price && plant.quantity === quantity,
  );

const isCatalogCategory = (category: Category) =>
  catalogCategories.some(({ name, parent }) =>
    category.name === name && (category.parentName ?? undefined) === parent,
  );

function readPlants(token: string): Cypress.Chainable<Plant[]> {
  return listPlants(token, { size: 100 }).then((response) => {
    expect(response.status, "Read plants").to.equal(200);
    return readPlantPage(readEnvelope(response).data).content;
  });
}

function readCategories(token: string): Cypress.Chainable<Category[]> {
  return request("GET", categories, token, undefined, { size: 100 }).then(({ status, body }) => {
    expect(status, "Read categories").to.equal(200);
    return body.data.content as Category[];
  });
}

/** Deletes the catalog records. Only exact matches are deleted, so other members' records are kept. */
export function deleteCatalog(): void {
  login("Admin").then((token) => {
    readPlants(token).then((plants) => {
      plants.filter(isCatalogPlant).forEach(({ id, name }) => {
        deletePlant(token, id).then(({ status }) => {
          expect(status, `Delete catalog plant "${name}"`).to.equal(200);
        });
      });
    });
    readCategories(token).then((found) => {
      // Sub-categories first, because a main category with sub-categories cannot be deleted.
      const matches = found.filter(isCatalogCategory)
        .sort((a, b) => Number(b.parentId != null) - Number(a.parentId != null));
      matches.forEach(({ id, name }) => {
        request("DELETE", `${categories}/${id}`, token).then(({ status }) => {
          expect(status, `Delete catalog category "${name}"`).to.equal(200);
        });
      });
    });
  });
}

/** Starts from a clean catalog, also after an interrupted run, then creates the 5 categories and 16 plants. */
export function createCatalog(): void {
  deleteCatalog();
  login("Admin").then((token) => {
    readPlants(token).then((others) => {
      if (others.length > 0) {
        throw new Error(
          "The catalog cases need a database without other plants. Delete these first: " +
          others.map(({ name }) => name).join(", "),
        );
      }
    });

    const categoryIds = new Map<string, number>();
    catalogCategories.forEach(({ name, parent }) => {
      cy.then(() =>
        request("POST", categories, token, { name, parentId: parent ? categoryIds.get(parent) : null }),
      ).then(({ status, body }) => {
        expect(status, `Create catalog category "${name}"`).to.equal(201);
        categoryIds.set(name, body.data.id);
      });
    });
    catalogPlants.forEach(({ name, category, price, quantity }) => {
      cy.then(() =>
        createPlant(token, { name, categoryId: categoryIds.get(category)!, price, quantity }),
      ).then(({ status }) => {
        expect(status, `Create catalog plant "${name}"`).to.equal(201);
      });
    });
  });
}
