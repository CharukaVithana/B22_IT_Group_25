export class BuyPlantPage {
  private readonly buyCard = '[data-testid="buy-card"]';
  private readonly plantName = '[data-testid="buy-plant-name"]';
  private readonly outOfStockBanner = '[data-testid="out-of-stock-message"]';
  private readonly unitPrice = '[data-testid="buy-unit-price"]';
  private readonly availableStock = '[data-testid="buy-available-stock"]';
  private readonly quantityInput = '[data-testid="buy-quantity"]';
  private readonly quantityError = '[data-testid="buy-quantity-error"]';
  private readonly totalPrice = '[data-testid="buy-total-price"]';
  private readonly confirmButton = '[data-testid="confirm-purchase"]';
  private readonly cancelLink = '[data-testid="cancel-purchase"]';
  private readonly notFoundCard = '[data-testid="plant-not-found"]';
  private readonly notFoundMessage = '[data-testid="not-found-message"]';
  private readonly backToCatalogLink = '[data-testid="back-to-catalog"]';
  private readonly pageAlert = '[data-testid="page-alert"]';
  private readonly detailBuyButton = '[data-testid="buy-button"]';
  private readonly purchasesNavLink = 'a[href="/client/purchases"]';

  openFromPlantDetails(plantId: number): void {
    cy.visit(`/client/plants/${plantId}`);
    cy.get(this.detailBuyButton).should("be.visible").click();
    cy.get(this.buyCard).should("be.visible");
  }

  visitDirect(plantId: number | string, expectNotFound = false): void {
    cy.visit(`/client/plants/${plantId}/buy`);
    if (expectNotFound) {
      cy.get(this.notFoundCard).should("be.visible");
    } else {
      cy.get(this.buyCard).should("be.visible");
    }
  }

  enterQuantity(value: string): void {
    cy.get(this.quantityInput).should("be.visible").clear();
    if (value !== "") {
      cy.get(this.quantityInput).type(value);
    }
  }

  submitIfEnabled(): void {
    cy.get(this.confirmButton).then(($btn) => {
      if (!$btn.is(":disabled")) {
        cy.wrap($btn).click();
      }
    });
  }

  clickCancel(): void {
    cy.get(this.cancelLink).should("be.visible").click();
  }

  clickBackToCatalog(): void {
    cy.get(this.backToCatalogLink).should("be.visible").click();
  }

  clickMyPurchasesNav(): void {
    cy.get(this.purchasesNavLink).should("be.visible").click();
  }

  readFormSummary(): Cypress.Chainable<{
    plantName: string;
    unitPrice: string;
    availableStock: string;
    quantity: string;
    totalPrice: string;
    confirmDisabled: boolean;
  }> {
    return cy.get(this.buyCard).should("be.visible").then(($card) => ({
      plantName: $card.find(this.plantName).text().trim(),
      unitPrice: $card.find(this.unitPrice).text().trim(),
      availableStock: $card.find(this.availableStock).text().trim(),
      quantity: String($card.find(this.quantityInput).val() ?? ""),
      totalPrice: $card.find(this.totalPrice).text().trim(),
      confirmDisabled: $card.find(this.confirmButton).is(":disabled"),
    }));
  }

  readQuantityValidation(): Cypress.Chainable<{
    errorText: string;
    totalPrice: string;
  }> {
    return cy.get(this.buyCard).should("be.visible").then(($card) => ({
      errorText: $card.find(this.quantityError).text().trim(),
      totalPrice: $card.find(this.totalPrice).text().trim(),
    }));
  }

  readOutOfStockState(): Cypress.Chainable<{
    bannerVisible: boolean;
    bannerText: string;
    isWarningBanner: boolean;
    confirmDisabled: boolean;
  }> {
    return cy.get(this.buyCard).should("be.visible").then(($card) => {
      const $banner = $card.find(this.outOfStockBanner);
      return {
        bannerVisible: $banner.is(":visible"),
        bannerText: $banner.text().trim(),
        isWarningBanner: $banner.hasClass("alert-warning"),
        confirmDisabled: $card.find(this.confirmButton).is(":disabled"),
      };
    });
  }

  readNotFoundState(): Cypress.Chainable<{
    message: string;
    backToCatalogVisible: boolean;
  }> {
    return cy.get(this.notFoundCard).should("be.visible").then(($card) => ({
      message: $card.find(this.notFoundMessage).text().trim(),
      backToCatalogVisible: $card.find(this.backToCatalogLink).is(":visible"),
    }));
  }

  readPageAlert(): Cypress.Chainable<string> {
    return cy.get(this.pageAlert).then(($el) => $el.text().trim());
  }

  currentPathname(): Cypress.Chainable<string> {
    return cy.location("pathname");
  }
}
