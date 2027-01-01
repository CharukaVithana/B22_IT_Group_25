interface ClientCredentials {
  username: string;
  password: string;
}

interface AdminApiSession {
  token: string;
  user: {
    id: number;
    username: string;
    fullName: string;
  };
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

interface PurchaseResult {
  id: number;
  plantId: number;
  plantName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  purchaseDate: string;
}

declare namespace Cypress {
  interface Chainable {
    newClientDetails(): Chainable<RegisteredClient>;
    registerClient(options?: { headers?: Record<string, string> }): Chainable<RegisteredClient>;
    loginToClientApp(client: ClientCredentials): Chainable<void>;
    loginToAdminApp(): Chainable<void>;
    adminApiSession(): Chainable<AdminApiSession>;
    findUser(username: string): Chainable<{ id: number; username: string; status: string } | null>;
    changeUserStatus(username: string, action: "activate" | "deactivate"): Chainable<unknown>;
    buyPlantAs(client: ClientCredentials, purchase: PurchaseSetup): Chainable<PurchaseResult>;
    cleanupCreatedFixtures(): Chainable<void>;
    deactivateCreatedAccounts(): Chainable<unknown>;
  }
}
