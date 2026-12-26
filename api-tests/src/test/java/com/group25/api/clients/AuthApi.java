package com.group25.api.clients;

import com.group25.api.config.Config;
import com.group25.api.utils.PayloadLoader;
import io.restassured.response.Response;

import java.util.HashMap;
import java.util.Map;

/** Registration, login and the logged-in Client's own account. */
public class AuthApi extends BaseApiClient {

    public Response register(Map<String, Object> details) {
        return request().body(PayloadLoader.load("register.json", details))
                .when().post("/api/client/public/auth/register");
    }

    /** Sends an extra "role" field, which the Register page never does. */
    public Response registerWithRole(Map<String, Object> details, String role) {
        Map<String, Object> values = new HashMap<>(details);
        values.put("role", role);
        return request().body(PayloadLoader.load("register-with-role.json", values))
                .when().post("/api/client/public/auth/register");
    }

    /**
     * Registers the way the Client App page does. The page adds the X-Requested-With header, and accounts
     * created without it cannot log in (BUG-CRAUM-01), so scenarios that need a working login use this one.
     */
    public Response registerFromWebPage(Map<String, Object> details) {
        return request().header("X-Requested-With", "XMLHttpRequest")
                .body(PayloadLoader.load("register.json", details))
                .when().post("/api/client/public/auth/register");
    }

    public Response loginToClientApp(Object username, Object password) {
        return request().body(credentials(username, password)).when().post("/api/client/public/auth/login");
    }

    public Response loginToAdminApp(Object username, Object password) {
        return request().body(credentials(username, password)).when().post("/api/admin/auth/login");
    }

    public String adminToken() {
        return loginToAdminApp(Config.adminUsername(), Config.adminPassword()).jsonPath().getString("data.token");
    }

    public Response accountDetails(String clientToken) {
        return requestAs(clientToken).when().get("/api/client/me");
    }

    private String credentials(Object username, Object password) {
        return PayloadLoader.load("login.json", Map.of("username", username, "password", password));
    }
}
