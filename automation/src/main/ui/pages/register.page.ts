import { ClientRegistration } from "../../api/auth.client";

const inputs = {
  fullName: '[data-testid="register-full-name"]',
  email: '[data-testid="register-email"]',
  username: '[data-testid="register-username"]',
  password: '[data-testid="register-password"]',
  confirmPassword: '[data-testid="register-confirm-password"]',
} as const;
const form = '[data-testid="register-form"]';
const submit = '[data-testid="register-submit"]';

export type RegistrationField = keyof typeof inputs;

export const registerPage = {
  path: "/client/register",
  visit: () => cy.visit("/client/register"),
  open: () => {
    return cy.visit("/client/register").then(() => cy.get(submit).should("be.visible"));
  },
  fillIn: (details: ClientRegistration) => {
    (Object.keys(inputs) as RegistrationField[]).forEach((field) => {
      cy.get(inputs[field]).clear().type(details[field]);
    });
    return cy.then(() => undefined);
  },
  submit: () => cy.get(submit).click().then(() => undefined),
  registerAs: (details: ClientRegistration) =>
    registerPage.fillIn(details).then(() => registerPage.submit()),
  form: () => cy.get(form),
  input: (field: RegistrationField) => cy.get(inputs[field]),
  errorFor: (field: RegistrationField) => cy.get(inputs[field].replace('"]', '-error"]')),
  readInputValue: (field: RegistrationField) =>
    cy.get(inputs[field]).then(($input) => String($input.val() ?? "")),
  readInputType: (field: RegistrationField) => cy.get(inputs[field]).then(($input) => $input.attr("type") ?? ""),
  readError: (field: RegistrationField) =>
    cy.get("body").then(($body) => {
      const $error = $body.find(inputs[field].replace('"]', '-error"]'));
      return {
        exists: $error.length > 0,
        visible: $error.is(":visible"),
        text: $error.text().trim(),
        color: $error.css("color"),
      };
    }),
};
