import {categories, Category, request} from "../../main/api/categories.client";

// A fresh instance per scenario. Cleanup uses only IDs returned by successful creates.
export class CategoryWorld {
  token = "";
  records = new Map<string, Category>();
  owned = new Set<number>();
  plant?: {id: number; categoryId: number};
  response!: Cypress.Response<any>;

  id(name: string) {
    const record = this.records.get(name);
    if (!record) throw new Error("Missing fixture category " + name);
    return record.id;
  }

  call(method: Cypress.HttpMethod, suffix = "", body?: object, qs?: Record<string, string | number>) {
    return request(method, categories + suffix, this.token, body, qs);
  }

  track(status: number, data?: Category) {
    if (status === 201 && data?.id) this.owned.add(data.id);
  }

  seed(name: string, parent?: string) {
    return this.call("POST", "", {name, parentId: parent ? this.id(parent) : null}).then(({status, body}) => {
      this.track(status, body.data);
      expect(status, "Create fixture " + name + " in the assignment database").to.equal(201);
      this.records.set(name, body.data);
    });
  }

  seedPlant() {
    return request("POST", "/api/admin/plants", this.token, {
      name: "Fern " + this.id("Ferns"), categoryId: this.id("Ferns"), price: 10, quantity: 3,
    }).then(({status, body}) => {
      expect(status).to.equal(201);
      this.plant = body.data;
    });
  }

  clean() {
    if (this.plant) request("DELETE", "/api/admin/plants/" + this.plant.id, this.token)
      .its("status").should("be.oneOf", [200, 404]);
    for (const id of [...this.owned].reverse()) {
      this.call("DELETE", "/" + id).its("status").should("be.oneOf", [200, 404]);
    }
  }
}
