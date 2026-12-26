package com.group25.api.hooks;

import com.group25.api.clients.AuthApi;
import com.group25.api.clients.UserApi;
import com.group25.api.context.TestContext;
import com.group25.api.utils.SafeResponse;
import com.group25.api.utils.TestDataFactory;
import io.restassured.response.Response;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Checks the shared registration, login and cleanup helpers against the running application. */
class SharedSetupTest {

    private final AuthApi authApi = new AuthApi();
    private final UserApi userApi = new UserApi();
    private final TestContext context = new TestContext();
    private final Map<String, Object> client = TestDataFactory.newClient();
    private final String username = client.get("username").toString();
    private String adminToken;

    @BeforeEach
    void registerClient() {
        adminToken = authApi.adminToken();
        assertEquals(201, authApi.registerFromWebPage(client).getStatusCode());
    }

    @AfterEach
    void deactivateClient() {
        userApi.deactivateIfActive(adminToken, username);
    }

    @Test
    void login_registeredClient_returnsOwnAccount() {
        Response login = authApi.loginToClientApp(username, client.get("password"));

        assertEquals(200, login.getStatusCode());
        assertEquals(username, authApi.accountDetails(login.jsonPath().getString("data.token"))
                .jsonPath().getString("data.username"));
    }

    @Test
    void safeResponse_loginResponse_masksTheToken() {
        Response login = authApi.loginToClientApp(username, client.get("password"));
        String token = login.jsonPath().getString("data.token");

        assertFalse(SafeResponse.text(login).contains(token));
        assertFalse(SafeResponse.prettyText(login).contains(token));
    }

    @Test
    void cleanup_similarUsername_deactivatesOnlyTheExactAccount() {
        String similar = username + "_x";
        Map<String, Object> other = TestDataFactory.newClient();
        other.put("username", similar);
        assertEquals(201, authApi.registerFromWebPage(other).getStatusCode());
        context.createdAccounts.add(username);

        new Hooks(context).deactivateCreatedAccounts();

        try {
            assertEquals("INACTIVE", statusOf(username));
            assertEquals("ACTIVE", statusOf(similar));
        } finally {
            userApi.deactivateIfActive(adminToken, similar);
        }
    }

    @Test
    void lookup_rejectedToken_reportsTheFailure() {
        IllegalStateException error = assertThrows(IllegalStateException.class,
                () -> userApi.deactivateIfActive("not-a-token", username));

        assertEquals("Looking up user " + username + " failed with HTTP 401: "
                + "{\"success\":false,\"message\":\"Invalid or expired token\"}", error.getMessage());
    }

    private Object statusOf(String name) {
        return userApi.find(adminToken, name).orElseThrow().get("status");
    }
}
