export const appPage = {
  pathname: () => cy.location().then((location) => location.pathname),
  waitForPathname: (pathname: string) => cy.location("pathname").should("equal", pathname),
};
