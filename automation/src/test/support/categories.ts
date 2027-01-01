import {categories, Category, request} from "../../main/api/categories.client";
import {apiContext} from "./api-context";

// A fresh instance per scenario. Cleanup uses only IDs returned by successful creates.
export class CategoryWorld {
  token = "";
  records = new Map<string, Category>();
  owned = new Set<number>();
  plant?: {id: number; categoryId: number};
  response!: Cypress.Response<any>;

  private activeToken() {
    return this.token || apiContext.token || "";
  }

  private cleanupToken() {
    return this.token || apiContext.adminToken || apiContext.token || "";
  }

  id(name: string) {
    const record = this.records.get(name);
    if (!record) throw new Error("Missing fixture category " + name);
    return record.id;
  }

  call(method: Cypress.HttpMethod, suffix = "", body?: object, qs?: Record<string, string | number>) {
    return request(method, categories + suffix, this.activeToken(), body, qs);
  }

  requireEmpty() {
    return this.call("GET").then(({status, body}) => {
      expect(status, "Read category count before creating fixtures").to.equal(200);
      expect(body.data.totalElements, "Run this test on a dedicated database with zero categories").to.equal(0);
    });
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
    return request("POST", "/api/admin/plants", this.activeToken(), {
      name: "Fern " + this.id("Ferns"), categoryId: this.id("Ferns"), price: 10, quantity: 3,
    }).then(({status, body}) => {
      expect(status).to.equal(201);
      this.plant = body.data;
    });
  }

  clean() {
    const paths = [...this.owned].reverse().map(id => categories + "/" + id);
    if (this.plant) paths.unshift("/api/admin/plants/" + this.plant.id);
    if (paths.length === 0) return;

    const failures: string[] = [];
    for (const path of paths) {
      request("DELETE", path, this.cleanupToken()).then(({status}) => {
        if (status !== 200 && status !== 404) failures.push(path + " returned HTTP " + status);
      });
    }
    return cy.then(() => {
      expect(failures, "Failed to delete category fixtures").to.deep.equal([]);
    });
  }
}
