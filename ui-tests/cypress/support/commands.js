// Group 25 - reusable setup through the API, so UI tests only click through what they check.

const createdAccounts = [];

const requestAs = (token, method, url, body) =>
  cy.request({ method, url, body, headers: { Authorization: `Bearer ${token}` } }).its('body.data');

const login = (url, username, password) =>
  cy.request('POST', url, { username, password }).its('body.data');

const saveSession = (key, { token, expiresAt, user }) => {
  window.localStorage.setItem(
    key,
    JSON.stringify({ token, expiresAt, username: user.username, fullName: user.fullName }),
  );
};

const adminLogin = () =>
  cy.fixture('admin').then(({ username, password }) => login('/api/admin/auth/login', username, password));

/** Unique, valid registration details. Nothing is created yet. */
Cypress.Commands.add('newClientDetails', () => {
  const username = `ui_${Date.now().toString(36)}${Cypress._.random(1e4, 1e5 - 1)}`;
  createdAccounts.push(username);
  return cy.fixture('client').then((client) => ({ ...client, username, email: `${username}@example.com` }));
});

/**
 * Registers a new client. The X-Requested-With header is what the Register page sends; accounts created
 * without it cannot log in (BUG-CRAUM-01).
 */
Cypress.Commands.add('registerClient', ({ headers = { 'X-Requested-With': 'XMLHttpRequest' } } = {}) =>
  cy.newClientDetails().then((client) =>
    cy
      .request({ method: 'POST', url: '/api/client/public/auth/register', body: client, headers })
      .then(() => client),
  ),
);

Cypress.Commands.add('loginToClientApp', ({ username, password }) =>
  login('/api/client/public/auth/login', username, password).then((data) => {
    saveSession('qa.client.session', data);
    return cy.wrap(data.token, { log: false });
  }),
);

Cypress.Commands.add('loginToAdminApp', () =>
  adminLogin().then((data) => saveSession('qa.admin.session', data)),
);

/** action: "activate" or "deactivate" */
Cypress.Commands.add('changeUserStatus', (username, action) =>
  adminLogin().then(({ token }) =>
    requestAs(token, 'GET', `/api/admin/users?search=${username}`).then(({ content }) =>
      requestAs(token, 'PATCH', `/api/admin/users/${content[0].id}/${action}`),
    ),
  ),
);

/** Creates a plant in its own category and buys it as the given client. */
Cypress.Commands.add('buyPlantAs', (client, { plantName, unitPrice, stock, quantity }) => {
  const suffix = Cypress._.random(1e5, 1e6 - 1);
  return adminLogin().then(({ token }) =>
    requestAs(token, 'POST', '/api/admin/categories', { name: `Main${suffix}` })
      .then((main) =>
        requestAs(token, 'POST', '/api/admin/categories', { name: `Sub${suffix}`, parentId: main.id }),
      )
      .then((sub) =>
        requestAs(token, 'POST', '/api/admin/plants', {
          name: plantName,
          categoryId: sub.id,
          price: unitPrice,
          quantity: stock,
        }),
      )
      .then((plant) =>
        cy
          .loginToClientApp(client)
          .then((clientToken) =>
            requestAs(clientToken, 'POST', '/api/client/purchases', { plantId: plant.id, quantity }),
          ),
      ),
  );
});

/** The app cannot delete users, so the accounts a test created are deactivated. */
Cypress.Commands.add('deactivateCreatedAccounts', () => {
  const usernames = createdAccounts.splice(0);
  if (usernames.length === 0) {
    return;
  }
  adminLogin().then(({ token }) => {
    usernames.forEach((username) => {
      requestAs(token, 'GET', `/api/admin/users?status=ACTIVE&search=${username}`).then(({ content }) => {
        content.forEach(({ id }) => requestAs(token, 'PATCH', `/api/admin/users/${id}/deactivate`));
      });
    });
  });
});
