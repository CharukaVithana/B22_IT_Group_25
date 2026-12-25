package com.group25.api.steps;

import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import io.restassured.RestAssured;
import io.restassured.response.Response;

import static org.junit.jupiter.api.Assertions.assertEquals;

public class HealthSteps {

    private static final String BASE_URL = resolveBaseUrl();

    private static String resolveBaseUrl() {
        String prop = System.getProperty("app.base.url");
        if (prop != null && !prop.isBlank()) {
            return prop;
        }
        String env = System.getenv("APP_BASE_URL");
        if (env != null && !env.isBlank()) {
            return env;
        }
        return "http://localhost:8080";
    }

    private Response response;

    @When("I send a GET request to {string}")
    public void sendGetRequest(String path) {
        response = RestAssured
                .given()
                .baseUri(BASE_URL)
                .when()
                .get(path);
    }

    @Then("the response status code should be {int}")
    public void verifyStatusCode(int expectedStatus) {
        assertEquals(expectedStatus, response.getStatusCode(),
                "Unexpected HTTP status code for " + BASE_URL);
    }
}
