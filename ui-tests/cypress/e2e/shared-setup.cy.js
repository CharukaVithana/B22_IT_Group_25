// Group 25 - checks the shared registration, login and cleanup commands.
import { purchase } from '../fixtures/shared-setup.json';

const storedClient = () =>
  cy.window().then((win) => JSON.parse(win.localStorage.getItem('qa.client.session')).username);

describe('Shared setup commands', () => {
  it('logs a new client in before the first visit', () => {
    cy.registerClient().then((client) => {
      cy.loginToClientApp(client);

      cy.visit('/client/purchases');

      cy.title().should('contain', 'My Purchases');
      cy.location('pathname').should('eq', '/client/purchases');
    });
  });

  it('logs the admin in before the first visit', () => {
    cy.loginToAdminApp();

    cy.visit('/admin/users');

    cy.title().should('contain', 'Users');
    cy.location('pathname').should('eq', '/admin/users');
  });

  it('buys a plant as another client without changing the browser login', () => {
    cy.registerClient().then((loggedIn) => {
      cy.registerClient().then((buyer) => {
        cy.loginToClientApp(loggedIn);

        cy.buyPlantAs(buyer, purchase);

        cy.visit('/client/plants');
        storedClient().should('eq', loggedIn.username);
      });
    });
  });

  it('cleans up only the account with the exact username', () => {
    cy.registerClient().then((client) => {
      const similar = `${client.username}x`;
      cy.request({
        method: 'POST',
        url: '/api/client/public/auth/register',
        body: { ...client, username: similar, email: `${similar}@example.com` },
      });

      cy.deactivateCreatedAccounts();

      cy.findUser(client.username).its('status').should('eq', 'INACTIVE');
      cy.findUser(similar).its('status').should('eq', 'ACTIVE');
      cy.changeUserStatus(similar, 'deactivate');
    });
  });
});
