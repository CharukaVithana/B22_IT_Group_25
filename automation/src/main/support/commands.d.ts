interface ClientCredentials {
  username: string;
  password: string;
}

interface RegisteredClient extends ClientCredentials {
  fullName: string;
  email: string;
  confirmPassword: string;
}

interface PurchaseSetup {
  plantName: string;
  unitPrice: number;
  stock: number;
  quantity: number;
}

declare namespace Cypress {
  interface Chainable {
    newClientDetails(): Chainable<RegisteredClient>;
    registerClient(options?: { headers?: Record<string, string> }): Chainable<RegisteredClient>;
    loginToClientApp(client: ClientCredentials): Chainable<void>;
    loginToAdminApp(): Chainable<void>;
    findUser(username: string): Chainable<{ id: number; username: string; status: string } | null>;
    changeUserStatus(username: string, action: "activate" | "deactivate"): Chainable<unknown>;
    buyPlantAs(client: ClientCredentials, purchase: PurchaseSetup): Chainable<unknown>;
    deactivateCreatedAccounts(): Chainable<unknown>;
  }
}
