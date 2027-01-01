// Global Cypress support hooks and custom commands live here.
import 'allure-cypress';
import './commands';

afterEach(() => {
  cy.cleanupCreatedFixtures();
  cy.deactivateCreatedAccounts();
});
