import {Before, Given, When, Then} from "@badeball/cypress-cucumber-preprocessor";
import {categories, login} from "../../../main/api/categories.client";
import {form, list, listPath} from "../../../main/ui/pages/categories.page";
import {CategoryWorld} from "../../support/categories";

let world: CategoryWorld;
Before(() => { world = new CategoryWorld(); });
// Cypress teardown also runs when a Gherkin step fails.
afterEach(() => { world?.clean(); });

Given("an admin is using the isolated category test database", () => {
  login("Admin").then(token => { world.token = token; });
  cy.then(() => world.requireEmpty());
  cy.loginToAdminApp();
  // Capture generated IDs even if an assertion after Save fails.
  cy.intercept("POST", categories, req => {
    req.on("response", res => world.track(res.statusCode, res.body?.data));
  });
});
Given(/^the fixture is (.+)$/, (entries: string) => {
  entries.split(", ").forEach(entry => {
    const [name, parent] = entry.split("/");
    cy.then(() => world.seed(name, parent));
  });
});
function numbered(count: number) {
  return Array.from({length: count}, (_, i) => "Cat" + String(i + 1).padStart(2, "0"));
}
function seedNumbered(count: number) {
  numbered(count).forEach(name => cy.then(() => world.seed(name)));
}
Given("twelve numbered categories exist", () => { seedNumbered(12); });
Given("ten numbered categories and Herbs exist", () => {
  seedNumbered(10);
  cy.then(() => world.seed("Herbs"));
});

function names(expected: string[]) {
  list.rows().should(rows => {
    expect(Array.from(rows, r => r.cells[1].textContent)).to.deep.equal(expected);
  });
}
function options(select: Cypress.Chainable<JQuery<HTMLElement>>, values: string[]) {
  select.find("option").should(opts => {
    expect(Array.from(opts, o => o.textContent)).to.deep.equal(values);
  });
}
function sorted(key: string, direction: "ascending" | "descending") {
  list.header(key).should("have.attr", "aria-sort", direction);
  list.header(key).find(direction === "ascending" ? ".bi-arrow-up" : ".bi-arrow-down").should("be.visible");
}
function formHeading(title: string) {
  form.title().should("have.text", title);
  cy.title().should("equal", title + " | QA Training App Admin");
  form.breadcrumb().should("have.text", "Categories").and("have.attr", "href", listPath);
}
function mainSelected() {
  form.parent().find("option:selected").should("have.text", "None (main category)");
}
function onList() { cy.location("pathname").should("equal", listPath); }
function numberedRows(expected: string[]) {
  names(expected);
  list.rows().should(rows => {
    Array.from(rows).forEach((row, i) => {
      expect(row.cells[0].textContent).to.equal(String(world.id(expected[i])));
      expect(row.cells[2].textContent).to.equal("—");
      expect(row.cells[3].textContent).to.contain("Edit").and.contain("Delete");
    });
  });
}
When("I open the category list", () => list.visit());
When("I go to the next page", () => list.pages().contains("button", "Next").click());
When("I go to the previous page", () => list.pages().contains("button", "Previous").click());
Then("the desktop layout and first ten rows match the workbook", () => {
  cy.title().should("equal", "Categories | QA Training App Admin");
  list.logo().should("be.visible");
  list.username().should("be.visible").and("have.text", Cypress.env("ADMIN_USERNAME") ?? "admin");
  list.logout().should("be.visible");
  list.activeNav().should("have.text", "Categories");
  list.headers().should(th => {
    expect(Array.from(th, h => h.textContent?.trim())).to.deep.equal(["ID", "Name", "Parent", "Actions"]);
  });
  numberedRows(numbered(10));
  list.summary().should("have.text", "Showing 1–10 of 12 categories");
  list.pages().find("button").should(buttons => {
    expect(Array.from(buttons, b => b.textContent)).to.deep.equal(["Previous","1","2","Next"]);
  });
});
Then("the last two rows are shown", () => {
  numberedRows(["Cat11","Cat12"]);
  list.summary().should("have.text", "Showing 11–12 of 12 categories");
});
Then("the layout adapts at 991 and 575 pixels", () => {
  function checkResponsiveTable() {
    list.headers().each(header => { expect(header.css("white-space")).to.equal("nowrap"); });
    list.tableContainer().should(([panel]) => {
      if (panel.scrollWidth > panel.clientWidth) {
        expect(getComputedStyle(panel).overflowX).to.be.oneOf(["auto", "scroll"]);
      }
    });
  }
  cy.viewport(991, 800);
  list.nav().should("not.be.visible");
  list.menu().click();
  list.nav().should("have.class", "show");
  list.activeNav().should("be.visible");
  list.closeMenu().click();
  list.nav().should("not.be.visible");
  checkResponsiveTable();
  cy.viewport(575, 800);
  list.username().should("not.be.visible");
  list.logout().find("span").should("not.be.visible");
  list.logout().find("i").should("be.visible");
  checkResponsiveTable();
});
Then("at 360 pixels I can scroll to the Actions buttons and edit Cat01", () => {
  const id = world.id("Cat01");
  cy.viewport(360, 800);
  list.tableContainer().should(([panel]) => {
    expect(panel.scrollWidth, "table content width").to.be.greaterThan(panel.clientWidth);
    expect(panel.scrollLeft, "starting scroll position").to.equal(0);
  });
  list.tableContainer().scrollTo("right");
  list.tableContainer().should(([panel]) => {
    expect(panel.scrollLeft, "horizontal scroll position").to.be.greaterThan(0);
  }).then(([panel]) => {
    list.actions(id).should(buttons => {
      expect(buttons).to.have.length(2);
      const visibleLeft = panel.getBoundingClientRect().left;
      const visibleRight = visibleLeft + panel.clientWidth;
      for (const button of buttons) {
        const {left, right} = button.getBoundingClientRect();
        expect(left).to.be.at.least(visibleLeft - 1);
        expect(right).to.be.at.most(visibleRight + 1);
      }
    });
  });
  list.edit(id);
  cy.location("pathname").should("equal", listPath + "/edit/" + id);
  form.name().should("have.value", "Cat01");
  cy.viewport(1280, 800);
  cy.go("back");
  onList();
});
Then("the category list shows the required Admin branding", () => {
  list.brand().should("contain.text", "QA Training App · Admin");
});

When(/^I search for "([^"]+)" using (the button|Enter)$/, (text: string, mode: string) => {
  list.search().clear().type(text);
  if (mode === "Enter") list.search().type("{enter}");
  else list.submit();
});
function verifySearch(text: string, expected: string[]) {
  list.search().should("have.value", text);
  cy.location("search").should(query => expect(new URLSearchParams(query).get("search")).to.equal(text));
  names(expected);
}
Then("the search for {string} shows {string}", (text: string, expected: string) => verifySearch(text, expected.split(", ")));
Then("refresh, Back and a bookmarked URL restore the search", () => {
  cy.url().then(bookmark => {
    cy.reload();
    verifySearch("dOo", ["Indoor","Outdoor"]);
    list.add();
    form.name().should("be.visible");
    cy.go("back");
    verifySearch("dOo", ["Indoor","Outdoor"]);
    cy.visit(bookmark);
    verifySearch("dOo", ["Indoor","Outdoor"]);
  });
});
Then("the filter offers All and the two main categories", () => options(list.filter(), ["All","Indoor","Outdoor"]));
When("I filter by Indoor", () => list.filter().select("Indoor"));
Then("only the two Indoor children appear", () => {
  names(["Ferns","Cactus"]);
  list.rows().should(rows => { expect(Array.from(rows, row => row.cells[2].textContent)).to.deep.equal(["Indoor", "Indoor"]); });
});
When("I sort Name descending and reset", () => {
  names(["Cactus"]);
  list.header("name").find("button").click();
  sorted("name","ascending");
  list.header("name").find("button").click();
  sorted("name","descending");
  list.reset();
});
Then("all rows and default controls are restored", () => {
  list.search().should("have.value","");
  list.filter().find("option:selected").should("have.text","All");
  sorted("id","ascending");
  cy.location("search").should(query => {
    const params = new URLSearchParams(query);
    expect(params.get("search") || "").to.equal("");
    expect(params.get("parentId") || "").to.equal("");
    expect(params.get("page") || "1").to.equal("1");
    expect(params.get("sortBy") || "id").to.equal("id");
    expect(params.get("sortDir") || "asc").to.equal("asc");
  });
  names([...world.records.keys()]);
});
Then("ID is sorted ascending", () => sorted("id","ascending"));
When("I sort by Parent", () => list.header("parent").find("button").click());
Then("main categories precede Indoor and Outdoor children", () => {
  sorted("parent","ascending");
  names(["Indoor","Outdoor","Ferns","Roses"]);
  cy.location("search").should("include","sortBy=parent");
});
Then("children precede main categories and refresh retains the sort", () => {
  function verify() {
    sorted("parent","descending");
    list.rows().should(rows => {
      const ordered = Array.from(rows, r => r.cells[1].textContent);
      expect(ordered.slice(0,2)).to.deep.equal(["Roses","Ferns"]);
      expect(ordered.slice(2)).to.have.members(["Indoor","Outdoor"]);
    });
  }
  verify();
  list.rows().then(rows => {
    const order = Array.from(rows, row => row.cells[1].textContent!);
    cy.reload();
    verify();
    names(order);
  });
  list.headers().contains("Actions").find("button, a").should("not.exist");
});
Then("Indoor is visible in the unfiltered list", () => {
  list.rows().should("be.visible");
  names(["Indoor"]);
});
Then("the empty state has no records or summary", () => {
  list.search().should("have.value","zzznomatch");
  list.empty().should("have.text","No category found");
  list.rows().should("not.exist");
  list.summary().should("have.text","");
});

When("I open Add Category", () => {
  form.openAdd();
  formHeading("Add Category");
  form.name().should("be.visible").and("have.value","");
  mainSelected();
});
When("I enter {string}", (name: string) => form.name().clear().type(name).should("have.value",name));
When("I select parent {string}", (name: string) => {
  form.parent().select(name);
  form.parent().find("option:selected").should("have.text",name);
});
When("I save the form", () => form.save().click());
When("I save while observing the pending request", () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  cy.intercept({method:"POST", pathname:categories, times:1}, () => gate).as("pendingSave");
  form.save().click();
  form.save().should("be.disabled").then(() => release());
  cy.wait("@pendingSave");
});
Then("the category is created", () => {
  onList();
  list.alert().should("contain.text","Category created successfully");
});
Then("dismissing the alert leaves trimmed Herbs in the list and edit form", () => {
  list.dismiss();
  list.alert().should("not.exist");
  names(["Herbs"]);
  list.rows().then(rows => list.edit(Number(rows[0].cells[0].textContent)));
  form.name().should("have.value","Herbs");
  mainSelected();
});
Then("only main categories are offered as parents", () => options(form.parent(), ["None (main category)","Indoor","Outdoor"]));
Then("the list shows {string} under {string}", (name: string, parent: string) => {
  list.rows().should(rows => {
    expect(Array.from(rows).some(r => r.cells[1].textContent === name && r.cells[2].textContent === parent)).to.equal(true);
  });
});
Then("the name error is {string}", (message: string) => {
  cy.location("pathname").should("equal",listPath + "/add");
  form.error().should("be.visible").and("have.text",message);
  form.name().then(input => form.error().should(error => {
    expect(error[0].getBoundingClientRect().top).to.be.at.least(input[0].getBoundingClientRect().bottom - 1);
    const [red, green, blue] = error.css("color").match(/\d+/g)!.map(Number);
    expect(red).to.be.greaterThan(Math.max(green,blue));
  }));
});
Then("no category exists", () => { world.call("GET").its("body.data.totalElements").should("equal",0); });
Then("the original Ferns is the only child", () => {
  world.call("GET","",undefined,{parentId:world.id("Indoor")}).then(r => {
    expect(r.body.data.totalElements).to.equal(1);
    expect(r.body.data.content[0]).to.include({name:"Ferns",id:world.id("Ferns")});
  });
});
When("I edit Herbs", () => form.openEdit(world.id("Herbs")));
Then("the edit form excludes Herbs from its parent options", () => {
  formHeading("Edit Category");
  form.name().should("have.value","Herbs");
  mainSelected();
  options(form.parent(),["None (main category)","Indoor"]);
});
Then("the renamed main category retains its ID", () => {
  onList();
  list.alert().should("contain.text","Category updated successfully");
  list.rows().should(rows => {
    const row = Array.from(rows).find(r => Number(r.cells[0].textContent) === world.id("Herbs"));
    expect(row?.cells[1].textContent).to.equal("Greens");
    expect(row?.cells[2].textContent).to.equal("—");
  });
  list.edit(world.id("Herbs"));
  form.name().should("have.value","Greens");
  mainSelected();
});
Then("missing numeric and nonnumeric edit IDs offer a way back", () => {
  world.seed("Missing").then(() => {
    const missing = world.id("Missing");
    world.call("DELETE","/" + missing).its("status").should("equal",200);
    for (const id of [missing,"not-a-number"]) {
      form.openEdit(id);
      form.missing().should("be.visible").and("have.text","Category not found");
      form.panel().should("not.be.visible");
      form.back().should("have.text","Back to Categories").click();
      onList();
      names(["Greens","Indoor"]);
    }
  });
});
Then("only Herbs is on the last page", () => {
  names(["Herbs"]);
  list.summary().should("have.text","Showing 11 of 11 categories");
});
When("I open the delete dialog for {string}", (name: string) => {
  list.openDeleteDialog(world.id(name));
  list.prompt().should("be.visible").and("have.text",'Are you sure you want to delete the category "' + name + '"?');
  list.cancel().should("have.text","Cancel");
  list.confirm().should("have.text","Delete");
});
When("I cancel deletion", () => { list.cancel().click(); list.dialog().should("not.be.visible"); });
When("I confirm deletion", () => list.confirm().click());
Then("page one returns with ten categories and no paging", () => {
  list.alert().should("contain.text","Category deleted successfully");
  numberedRows(numbered(10));
  list.summary().should("have.text","Showing 1–10 of 10 categories");
  list.pages().find("button").should("not.exist");
});
Then("the dismissible error reports two children and all records remain", () => {
  onList();
  list.alert().should("have.class","alert-danger").and("contain.text","Category cannot be deleted because it has 2 sub-categories.");
  list.dismiss();
  list.alert().should("not.exist");
  names(["Indoor","Ferns","Cactus"]);
  list.rows().should(rows => expect(Array.from(rows,r => r.cells[2].textContent)).to.deep.equal(["—","Indoor","Indoor"]));
});
