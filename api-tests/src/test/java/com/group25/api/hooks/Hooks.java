package com.group25.api.hooks;

import com.group25.api.clients.AuthApi;
import com.group25.api.clients.UserApi;
import com.group25.api.context.TestContext;
import io.cucumber.java.After;
import io.cucumber.java.Scenario;

import java.util.List;
import java.util.Map;

public class Hooks {

    private final TestContext context;
    private final AuthApi authApi = new AuthApi();
    private final UserApi userApi = new UserApi();

    public Hooks(TestContext context) {
        this.context = context;
    }

    /** Runs even when a step fails. The app cannot delete users, so created accounts are deactivated instead. */
    @After(order = 1)
    public void deactivateCreatedAccounts() {
        if (context.createdAccounts.isEmpty()) {
            return;
        }
        String adminToken = authApi.adminToken();
        for (String account : context.createdAccounts) {
            List<Integer> activeIds = userApi.list(adminToken, Map.of("search", account, "status", "ACTIVE"))
                    .jsonPath().getList("data.content.id");
            activeIds.forEach(id -> userApi.deactivate(adminToken, id));
        }
    }

    /** Adds the last API response to the report, so a failure can be understood without running it again. */
    @After(order = 2)
    public void attachResponseOnFailure(Scenario scenario) {
        if (scenario.isFailed() && context.response != null) {
            scenario.attach(context.response.asPrettyString(), "text/plain",
                    "Last response - HTTP " + context.response.getStatusCode());
        }
    }
}
