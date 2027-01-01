const byTestId = (id: string) => cy.get(`[data-testid="${id}"]`);

export const dashboardPage = {
  visit: () => cy.visit("/admin/dashboard"),
  cardTitles: () => cy.get("#dashboard-cards .card-title"),
  activeMenuItem: () => cy.get('#admin-menu [aria-current="page"]'),
  totalSales: () => byTestId("dashboard-total-sales"),
  openUsers: () => byTestId("dashboard-link-users").click(),
};
