import { categories } from "../../api/categories.client";
import { CATEGORY_LIST_PATH } from "./category-list.page";

const testId = (id: string) => cy.get(`[data-testid="${id}"]`);

export const categoryFormPage = {
  openAdd: () => cy.visit(`${CATEGORY_LIST_PATH}/add`),
  openEdit: (id: number | string) => cy.visit(`${CATEGORY_LIST_PATH}/edit/${id}`),
  title: () => testId("page-title"),
  tabTitle: () => cy.title(),
  pathname: () => cy.location("pathname"),
  breadcrumb: () => cy.get(".breadcrumb a"),
  name: () => testId("category-name"),
  parent: () => testId("category-parent"),
  save: () => testId("category-save"),
  error: () => testId("category-name-error"),
  missing: () => testId("category-not-found"),
  back: () => testId("back-to-categories"),
  panel: () => testId("category-form"),
  saveWhilePending: () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    cy.intercept({ method: "POST", pathname: categories, times: 1 }, () => gate).as("pendingSave");
    testId("category-save").click();
    testId("category-save").should("be.disabled").then(() => release());
    cy.wait("@pendingSave");
  },
};
