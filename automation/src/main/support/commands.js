// Group 25 - reusable setup through the API, so UI tests only click through what they check.

import { send } from '../api/setup-request';

const createdAccounts = [];
const createdSales = [];
const createdPlants = [];
const createdCategories = [];

const clientLogin = ({ username, password }) =>
  send({ method: 'POST', url: '/api/client/public/auth/login', body: { username, password } });

const adminLogin = () =>
  cy
    .fixture('admin')
    .then(({ username, password }) =>
      send({ method: 'POST', url: '/api/admin/auth/login', body: { username: Cypress.env('ADMIN_USERNAME') ?? username, password: Cypress.env('ADMIN_PASSWORD') ?? password } }),
    )
    .then((session) => {
      if (!session || typeof session.token !== 'string' || !session.user || typeof session.user.id !== 'number') {
        throw new Error('Admin setup login returned an invalid session');
      }
      return cy.wrap(session, { log: false });
    });

Cypress.Commands.add('adminApiSession', () => adminLogin());

/**
 * Stores a login for the next cy.visit(). Cypress runs the spec on the baseUrl origin, so the spec and the app
 * share the same local storage, also before the first visit.
 */
const saveSession = (key, { token, expiresAt, user }) => {
  window.localStorage.setItem(
    key,
    JSON.stringify({ token, expiresAt, username: user.username, fullName: user.fullName }),
  );
};

/** The search also returns partial matches, so only the account with exactly this username is used. */
const findUser = (token, username) =>
  send({ url: `/api/admin/users?size=100&search=${encodeURIComponent(username)}`, token }).then(({ content }) =>
    cy.wrap(content.find((user) => user.username === username) ?? null, { log: false }),
  );

/** Unique, valid registration details. Nothing is created yet. */
Cypress.Commands.add('newClientDetails', () => {
  const username = `ui_${Date.now().toString(36)}${Cypress._.random(1e4, 1e5 - 1)}`;
  createdAccounts.push(username);
  return cy.fixture('client').then((client) => ({ ...client, username, email: `${username}@example.com` }));
});

/**
 * Registers a new client. The X-Requested-With header is what the Register page sends; accounts created
 * without it cannot log in.
 */
Cypress.Commands.add('registerClient', ({ headers = { 'X-Requested-With': 'XMLHttpRequest' } } = {}) =>
  cy.newClientDetails().then((client) =>
    send({ method: 'POST', url: '/api/client/public/auth/register', body: client, headers }).then(() => client),
  ),
);

/** Logs the browser in to the Client App. */
Cypress.Commands.add('loginToClientApp', (client) =>
  clientLogin(client).then((data) => saveSession('qa.client.session', data)),
);

/** Logs the browser in to the Admin App. */
Cypress.Commands.add('loginToAdminApp', () =>
  adminLogin().then((data) => saveSession('qa.admin.session', data)),
);

/** Returns the user as the admin sees it, or null. */
Cypress.Commands.add('findUser', (username) => adminLogin().then(({ token }) => findUser(token, username)));

/** action: "activate" or "deactivate" */
Cypress.Commands.add('changeUserStatus', (username, action) =>
  adminLogin().then(({ token }) =>
    findUser(token, username).then((user) => {
      if (!user) {
        throw new Error(`User not found: ${username}`);
      }
      return send({ method: 'PATCH', url: `/api/admin/users/${user.id}/${action}`, token });
    }),
  ),
);

/**
 * Creates a plant in its own category and buys it as the given client. A number is added to the plant name,
 * because names must be unique. The browser's login is not changed.
 */
Cypress.Commands.add('buyPlantAs', (client, { plantName, unitPrice, stock, quantity }) => {
  const suffix = Cypress._.random(1e5, 1e6 - 1);
  return adminLogin().then(({ token }) => {
    const create = (url, body) => send({ method: 'POST', url, body, token });
    return create('/api/admin/categories', { name: `Main${suffix}` })
      .then((main) => {
        if (!main || typeof main.id !== 'number') {
          throw new Error('Creating the purchase test category returned no ID');
        }
        createdCategories.push(main.id);
        return create('/api/admin/categories', { name: `Sub${suffix}`, parentId: main.id });
      })
      .then((sub) => {
        if (!sub || typeof sub.id !== 'number') {
          throw new Error('Creating the purchase test sub-category returned no ID');
        }
        createdCategories.push(sub.id);
        return sub;
      })
      .then((sub) =>
        create('/api/admin/plants', {
          name: `${plantName} ${suffix}`,
          categoryId: sub.id,
          price: unitPrice,
          quantity: stock,
        }),
      )
      .then((plant) => {
        if (!plant || typeof plant.id !== 'number') {
          throw new Error('Creating the purchase test plant returned no ID');
        }
        createdPlants.push(plant.id);
        return clientLogin(client).then((login) =>
          send({
            method: 'POST',
            url: '/api/client/purchases',
            body: { plantId: plant.id, quantity },
            token: login.token,
          }).then((purchaseResult) => {
            if (!purchaseResult || typeof purchaseResult.id !== 'number') {
              throw new Error('Creating the purchase test sale returned no ID');
            }
            createdSales.push(purchaseResult.id);
            return purchaseResult;
          }),
        );
      });
  });
});

/** Deletes test sales before their plants and categories, including after a failed scenario. */
Cypress.Commands.add('cleanupCreatedFixtures', () => {
  const sales = createdSales.slice().reverse();
  const plants = createdPlants.slice().reverse();
  const categories = createdCategories.slice().reverse();
  if (sales.length + plants.length + categories.length === 0) {
    return;
  }

  const failures = [];
  const remove = (token, url) =>
    cy
      .request({
        method: 'DELETE',
        url,
        headers: { Authorization: `Bearer ${token}` },
        failOnStatusCode: false,
        log: false,
      })
      .then(({ status, body }) => {
        if (status !== 200 && status !== 404) {
          failures.push(`DELETE ${url} failed with HTTP ${status}: ${body?.message}`);
        }
      });

  return adminLogin()
    .then(({ token }) => {
      let chain = cy.wrap(null, { log: false });
      sales.forEach((id) => {
        chain = chain.then(() => remove(token, `/api/admin/sales/${id}`));
      });
      plants.forEach((id) => {
        chain = chain.then(() => remove(token, `/api/admin/plants/${id}`));
      });
      categories.forEach((id) => {
        chain = chain.then(() => remove(token, `/api/admin/categories/${id}`));
      });
      return chain;
    })
    .then(() => {
      if (failures.length > 0) {
        throw new Error(`Test fixture cleanup failed: ${failures.join('; ')}`);
      }
      createdSales.length = 0;
      createdPlants.length = 0;
      createdCategories.length = 0;
    });
});

/** The app cannot delete users, so the accounts a test created are deactivated. */
Cypress.Commands.add('deactivateCreatedAccounts', () => {
  const usernames = createdAccounts.splice(0);
  if (usernames.length === 0) {
    return;
  }
  adminLogin().then(({ token }) => {
    usernames.forEach((username) => {
      findUser(token, username).then((user) => {
        if (user?.status === 'ACTIVE') {
          send({ method: 'PATCH', url: `/api/admin/users/${user.id}/deactivate`, token });
        }
      });
    });
  });
});
