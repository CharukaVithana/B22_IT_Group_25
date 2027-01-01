import { appPage } from "./app.page";
import { plantListPath } from "./plant-list.page";

export const addPlantPath = `${plantListPath}/add`;
export const editPlantPath = (id: number | string) => `${plantListPath}/edit/${id}`;

const SELECTORS = {
  form: '[data-testid="plant-form"]',
  formCard: "#form-card",
  name: '[data-testid="plant-name"]',
  category: '[data-testid="plant-category"]',
  price: '[data-testid="plant-price"]',
  quantity: '[data-testid="plant-quantity"]',
  save: '[data-testid="plant-save"]',
  cancel: '[data-testid="plant-cancel"]',
  notFound: '[data-testid="plant-not-found"]',
  listBody: "#plants-body",
} as const;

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

export interface NotFoundState {
  visible: boolean;
  message: string;
  formVisible: boolean;
}

export class PlantFormPage {
  private fieldInput(field: PlantFormField) {
    return cy.get(`[data-testid="plant-${field}"]`);
  }

  private fieldError(field: PlantFormField) {
    return cy.get(`[data-testid="plant-${field}-error"]`);
  }

  private enterText(selector: string, value: string): void {
    const input = cy.get(selector).clear();
    if (value.length > 0) {
      input.type(value);
    }
  }

  private selectCategory(label: string): void {
    cy.get(SELECTORS.category).find("option").should("have.length.greaterThan", 1);
    cy.get(SELECTORS.category).select(label);
  }

  private fillFields(values: Partial<PlantFormValues>): void {
    if (values.name !== undefined) {
      this.enterText(SELECTORS.name, values.name);
    }
    if (values.categoryLabel !== undefined) {
      this.selectCategory(values.categoryLabel);
    }
    if (values.price !== undefined) {
      this.enterText(SELECTORS.price, values.price);
    }
    if (values.quantity !== undefined) {
      this.enterText(SELECTORS.quantity, values.quantity);
    }
  }

  openAdd(): void {
    cy.intercept("GET", "/api/admin/categories/sub").as("loadSubCategories");
    cy.visit(addPlantPath);
    cy.wait("@loadSubCategories");
    cy.get(SELECTORS.form).should("be.visible");
  }

  openEdit(id: number | string, expectNotFound = false): void {
    cy.intercept("GET", `/api/admin/plants/${id}`).as("loadEditPlant");
    if (!expectNotFound) {
      cy.intercept("GET", "/api/admin/categories/sub").as("loadSubCategories");
    }
    cy.visit(editPlantPath(id));
    cy.wait("@loadEditPlant");
    if (expectNotFound) {
      cy.get(SELECTORS.notFound).should("be.visible");
    } else {
      cy.wait("@loadSubCategories");
      cy.get(SELECTORS.form).should("be.visible");
    }
  }

  submitPlant(values?: Partial<PlantFormValues>): void {
    if (values) {
      this.fillFields(values);
    }
    cy.get(SELECTORS.save).click();
  }

  saveAndReturnToList(values: Partial<PlantFormValues>): void {
    cy.intercept("GET", "/api/admin/plants*").as("returnToPlantList");
    this.fillFields(values);
    cy.get(SELECTORS.save).click();
    cy.wait("@returnToPlantList");
    cy.get(SELECTORS.listBody).should("not.contain.text", "Loading");
  }

  cancelForm(values?: Partial<PlantFormValues>): void {
    if (values) {
      this.fillFields(values);
    }
    cy.intercept("GET", "/api/admin/plants*").as("cancelToPlantList");
    cy.get(SELECTORS.cancel).click();
    cy.wait("@cancelToPlantList");
    cy.get(SELECTORS.listBody).should("not.contain.text", "Loading");
  }

  readPathname(): Cypress.Chainable<string> {
    return appPage.pathname();
  }

  readCategoryOptionLabels(): Cypress.Chainable<string[]> {
    return cy
      .get(SELECTORS.category)
      .find("option")
      .then(($options) => Array.from($options, (opt) => opt.textContent?.trim() ?? ""));
  }

  readCurrentValues(): Cypress.Chainable<PlantFormValues> {
    return cy.get(SELECTORS.name).then(($name) =>
      cy.get(SELECTORS.category).find("option:selected").then(($cat) =>
        cy.get(SELECTORS.price).then(($price) =>
          cy.get(SELECTORS.quantity).then(($qty) => ({
            name: String($name.val() ?? ""),
            categoryLabel: $cat.text().trim(),
            price: String($price.val() ?? ""),
            quantity: String($qty.val() ?? ""),
          })),
        ),
      ),
    );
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

  readNotFoundState(): Cypress.Chainable<NotFoundState> {
    return cy.get(SELECTORS.notFound).then(($notFound) =>
      cy.get(SELECTORS.formCard).then(($formCard) => ({
        visible: $notFound.is(":visible"),
        message: $notFound.text().trim(),
        formVisible: $formCard.is(":visible"),
      })),
    );
  }
}

export const plantFormPage = new PlantFormPage();
