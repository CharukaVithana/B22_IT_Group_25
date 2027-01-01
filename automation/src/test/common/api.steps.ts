import { Before, Given, Then } from "@badeball/cypress-cucumber-preprocessor";
import { apiContext, DefaultApiRole } from "../support/api-context";

Before(() => {
  apiContext.reset();
});

Given(/^the user is authenticated as (?:an? )?(Admin|Client|Guest)$/, (role: DefaultApiRole) => {
  apiContext.authenticateRole(role);
});

Then("the response is {int} with message {string}", (status: number, message: string) => {
  const response = apiContext.requireResponse();
  expect(response.status, "HTTP status").to.equal(status);
  const envelope = apiContext.readEnvelope();
  expect(envelope.success, "response.success").to.equal(status < 300);
  expect(envelope.message, "response.message").to.equal(message);
});

Then("the response status is {int}", (status: number) => {
  const response = apiContext.requireResponse();
  expect(response.status, "HTTP status").to.equal(status);
});

Then(
  /^the response status is (\d+) and success is (true|false)$/,
  (statusText: string, successText: string) => {
    const response = apiContext.requireResponse();
    expect(response.status, "HTTP status").to.equal(Number(statusText));
    const envelope = apiContext.readEnvelope();
    expect(envelope.success, "response.success").to.equal(successText === "true");
  },
);

Then(/^the response success is (true|false)$/, (expected: string) => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.success, "response.success").to.equal(expected === "true");
});

Then("the response message is {string}", (message: string) => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.message, "response.message").to.equal(message);
});

Then("the field error for {string} is {string}", (field: string, expectedMessage: string) => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.errors, "response.errors").to.be.an("object");
  expect(envelope.errors).to.have.property(field, expectedMessage);
});

Then("the field errors contain a message for {string}", (field: string) => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.errors, "response.errors").to.be.an("object");
  expect(envelope.errors?.[field]).to.be.a("string").and.not.empty;
});

Then(
  "the only field error is {string} for {string}",
  (expectedMessage: string, field: string) => {
    const envelope = apiContext.readEnvelope();
    expect(envelope.errors, "response.errors").to.deep.equal({ [field]: expectedMessage });
  },
);

Then("the response data is absent or null", () => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.data == null, "response.data absent or null").to.equal(true);
});

Then("the response omits the data property", () => {
  const envelope = apiContext.readEnvelope();
  expect(envelope.hasData, "response body omits data property").to.equal(false);
});
