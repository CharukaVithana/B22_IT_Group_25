import { login } from "../../main/api/categories.client";
import { Plant } from "../../main/api/plants.client";
import { createPurchase } from "../../main/api/purchases.client";
import { PlantWorld } from "./plants";

/** Creates a plant with a unique name, in its own category. */
export function seedSalePlant(
  world: PlantWorld,
  price: number,
  stock: number,
): Cypress.Chainable<Plant> {
  const number = Cypress._.random(10000, 99999);
  const main = `Main${number}`;
  const sub = `Sub${number}`;

  world.seedCategory(main);
  cy.then(() => world.seedCategory(sub, main));
  return cy.then(() => world.seedPlant(`Sale Plant ${number}`, sub, price, stock));
}

/** Buys the plant as the default Client and returns the sale ID. */
export function seedClientPurchase(
  world: PlantWorld,
  plant: Plant,
  quantity: number,
): Cypress.Chainable<number> {
  return login("Client")
    .then((token) => createPurchase(token, { plantId: plant.id, quantity }))
    .then(({ status, body }) => {
      expect(status, "Client purchase").to.equal(201);
      const id = body.data!.id;
      world.createdSaleIds.push(id);
      return id;
    });
}

/** The date in Sri Lanka (YYYY-MM-DD). The SRS (4.9) filters sales by Sri Lanka days. */
export const sriLankaDay = (time: number) =>
  new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);