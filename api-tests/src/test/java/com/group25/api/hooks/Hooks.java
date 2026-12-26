package com.group25.api.hooks;

import com.group25.api.clients.AuthApi;
import com.group25.api.clients.UserApi;
import com.group25.api.context.TestContext;
import com.group25.api.utils.SafeResponse;
import io.cucumber.java.After;
import io.cucumber.java.Scenario;

import java.util.ArrayList;
import java.util.List;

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
        List<String> failures = new ArrayList<>();
        for (String username : context.createdAccounts) {
            try {
                userApi.deactivateIfActive(adminToken, username);
            } catch (IllegalStateException e) {
                failures.add(e.getMessage());
            }
        }
        if (!failures.isEmpty()) {
            throw new IllegalStateException("Cleanup left accounts active: " + failures);
        }
    }

    /** Adds the last API response to the report, so a failure can be understood without running it again. */
    @After(order = 2)
    public void attachResponseOnFailure(Scenario scenario) {
        if (scenario.isFailed() && context.response != null) {
            scenario.attach(SafeResponse.prettyText(context.response), "text/plain",
                    "Last response - HTTP " + context.response.getStatusCode());
        }
    }
}
