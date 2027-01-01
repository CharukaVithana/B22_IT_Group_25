import { appPage } from "./app.page";
import { plantListPath } from "./plant-list.page";

export const addPlantPath = `${plantListPath}/add`;
export const editPlantPath = (id: number | string) => `${plantListPath}/edit/${id}`;

const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

export type PlantFormField = "name" | "category" | "price" | "quantity";

export interface PlantFormValues {
  name: string;
  categoryLabel: string;
  price: string;
  quantity: string;
}

export interface FieldErrorInfo {
  text: string;
  isBelowInput: boolean;
  isRed: boolean;
}

export class PlantFormPage {
  visitAdd(): void {
    cy.visit(addPlantPath);
    byTestId("plant-form").should("be.visible");
  }

  visitEdit(id: number | string, expectNotFound = false): void {
    cy.visit(editPlantPath(id));
    if (expectNotFound) {
      byTestId("plant-not-found").should("be.visible");
    } else {
      byTestId("plant-form").should("be.visible");
    }
  }

  assertOnAddPage(): void {
    appPage.waitForPathname(addPlantPath);
    byTestId("plant-form").should("be.visible");
  }

  assertOnEditPage(id: number): void {
    appPage.waitForPathname(editPlantPath(id));
    byTestId("plant-form").should("be.visible");
  }

  nameInput() {
    return byTestId("plant-name");
  }

  categorySelect() {
    return byTestId("plant-category");
  }

  priceInput() {
    return byTestId("plant-price");
  }

  quantityInput() {
    return byTestId("plant-quantity");
  }

  fieldInput(field: PlantFormField) {
    return byTestId(`plant-${field}`);
  }

  fieldError(field: PlantFormField) {
    return byTestId(`plant-${field}-error`);
  }

  notFoundMessage() {
    return byTestId("plant-not-found");
  }

  formCard() {
    return cy.get("#form-card");
  }

  readCategoryOptionLabels(): Cypress.Chainable<string[]> {
    return this.categorySelect()
      .find("option")
      .then(($options) => Array.from($options, (opt) => opt.textContent?.trim() ?? ""));
  }

  readCurrentValues(): Cypress.Chainable<PlantFormValues> {
    return this.nameInput().then(($name) =>
      this.categorySelect().find("option:selected").then(($cat) =>
        this.priceInput().then(($price) =>
          this.quantityInput().then(($qty) => ({
            name: String($name.val() ?? ""),
            categoryLabel: $cat.text().trim(),
            price: String($price.val() ?? ""),
            quantity: String($qty.val() ?? ""),
          })),
        ),
      ),
    );
  }

  enterName(value: string): void {
    const input = this.nameInput().clear();
    if (value.length > 0) {
      input.type(value);
    }
  }

  selectCategory(label: string): void {
    this.categorySelect().find("option").should("have.length.greaterThan", 1);
    this.categorySelect().select(label);
  }

  enterPrice(value: string): void {
    const input = this.priceInput().clear();
    if (value.length > 0) {
      input.type(value);
    }
  }

  enterQuantity(value: string): void {
    const input = this.quantityInput().clear();
    if (value.length > 0) {
      input.type(value);
    }
  }

  fillForm(values: Partial<PlantFormValues>): void {
    if (values.name !== undefined) {
      this.enterName(values.name);
    }
    if (values.categoryLabel !== undefined) {
      this.selectCategory(values.categoryLabel);
    }
    if (values.price !== undefined) {
      this.enterPrice(values.price);
    }
    if (values.quantity !== undefined) {
      this.enterQuantity(values.quantity);
    }
  }

  clickSave(): void {
    byTestId("plant-save").click();
  }

  clickCancel(): void {
    byTestId("plant-cancel").click();
  }

  readFieldErrorInfo(field: PlantFormField): Cypress.Chainable<FieldErrorInfo> {
    return this.fieldError(field)
      .should("be.visible")
      .and(($el) => {
        if ($el.text().trim().length === 0) {
          throw new Error(`Waiting for ${field} error text`);
        }
      })
      .then(($error) =>
        this.fieldInput(field).then(($input) => {
          const rgb = $error.css("color").match(/\d+/g)?.map(Number) ?? [0, 0, 0];
          const isBelowInput =
            $error[0].getBoundingClientRect().top >= $input[0].getBoundingClientRect().bottom - 1;
          const isRed = rgb[0] > Math.max(rgb[1], rgb[2]);
          return {
            text: $error.text().trim(),
            isBelowInput,
            isRed,
          };
        }),
      );
  }
}

export const plantFormPage = new PlantFormPage();
