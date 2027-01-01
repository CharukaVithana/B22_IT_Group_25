import { Then } from "@badeball/cypress-cucumber-preprocessor";
import { appPage } from "../../main/ui/pages/app.page";

Then("the browser is on {string}", (expectedPath: string) => {
  appPage.waitForPathname(expectedPath);
});
