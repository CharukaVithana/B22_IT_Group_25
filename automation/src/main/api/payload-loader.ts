export type JsonPrimitive = string | number | boolean | null;

const PLACEHOLDER_PATTERN = /"\{\{([a-zA-Z0-9_]+)\}\}"/g;

export function renderPayloadTemplate(
  template: Record<string, unknown>,
  values: Record<string, JsonPrimitive>,
): Record<string, unknown> {
  const serialized = JSON.stringify(template);
  const replaced = serialized.replace(PLACEHOLDER_PATTERN, (_match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      throw new Error(`Missing payload placeholder value for "${key}"`);
    }
    return JSON.stringify(values[key]);
  });

  if (/\{\{[a-zA-Z0-9_]+\}\}/.test(replaced)) {
    throw new Error("Unresolved placeholder remaining in rendered payload");
  }

  return JSON.parse(replaced) as Record<string, unknown>;
}

export function loadPayload(
  fixturePath: string,
  values: Record<string, JsonPrimitive>,
): Cypress.Chainable<Record<string, unknown>> {
  return cy.fixture<Record<string, unknown>>(fixturePath).then((template) =>
    renderPayloadTemplate(template, values),
  );
}
