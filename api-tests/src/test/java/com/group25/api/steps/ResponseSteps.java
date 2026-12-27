package com.group25.api.steps;

import com.group25.api.context.TestContext;
import com.group25.api.utils.SafeResponse;
import io.cucumber.java.en.Then;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Checks that apply to every API response, shared by all features. */
public class ResponseSteps {

    private final TestContext context;

    public ResponseSteps(TestContext context) {
        this.context = context;
    }

    @Then("the response status code should be {int}")
    public void verifyStatusCode(int expectedStatus) {
        assertEquals(expectedStatus, context.response.getStatusCode(),
                "Unexpected HTTP status code. Response: " + SafeResponse.text(context.response));
    }

    @Then("the response success flag should be {string}")
    public void verifySuccessFlag(String expected) {
        assertEquals(expected, context.response.jsonPath().getString("success"), "Unexpected \"success\" value");
    }

    @Then("the response message should be {string}")
    public void verifyMessage(String expectedMessage) {
        assertEquals(expectedMessage, context.response.jsonPath().getString("message"));
    }

    @Then("the only field error should be {string} for {string}")
    public void verifyOnlyFieldError(String expectedError, String field) {
        assertEquals(Map.of(field, expectedError), context.response.jsonPath().getMap("errors"));
    }
}
