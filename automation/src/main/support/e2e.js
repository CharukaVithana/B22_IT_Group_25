// Global Cypress support hooks and custom commands live here.
import './commands';

afterEach(() => {
  cy.cleanupCreatedFixtures();
  cy.deactivateCreatedAccounts();
});
