import { defineConfig } from "cypress";
import createBundler from "@bahmutov/cypress-esbuild-preprocessor";
import { addCucumberPreprocessorPlugin } from "@badeball/cypress-cucumber-preprocessor";
import { createEsbuildPlugin } from "@badeball/cypress-cucumber-preprocessor/esbuild";
import { allureCypress } from "allure-cypress/reporter";
import cypressOnFix from "cypress-on-fix";

export default defineConfig({
  fixturesFolder: "src/test/fixtures",
  viewportWidth: 1280,
  viewportHeight: 800,
  defaultCommandTimeout: 10000,
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL || "http://localhost:8080",
    specPattern: "src/test/{api,ui}/**/*.feature",
    supportFile: "src/main/support/e2e.js",
        async setupNodeEvents(cypressOn, config) {
      // Lets the Cucumber and Allure plugins listen to the same Cypress events.
      const on = cypressOnFix(cypressOn);
      await addCucumberPreprocessorPlugin(on, config);
      on("file:preprocessor", createBundler({ plugins: [createEsbuildPlugin(config)] }));
      allureCypress(on, config, { resultsDir: "allure-results" });
      return config;
    },
  },
});
