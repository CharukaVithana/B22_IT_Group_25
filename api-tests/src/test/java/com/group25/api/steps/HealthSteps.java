package com.group25.api.steps;

import com.group25.api.clients.HealthApi;
import com.group25.api.context.TestContext;
import io.cucumber.java.en.When;

public class HealthSteps {

    private final TestContext context;
    private final HealthApi healthApi = new HealthApi();

    public HealthSteps(TestContext context) {
        this.context = context;
    }

    @When("I send a GET request to {string}")
    public void sendGetRequest(String path) {
        context.response = healthApi.get(path);
    }
}
