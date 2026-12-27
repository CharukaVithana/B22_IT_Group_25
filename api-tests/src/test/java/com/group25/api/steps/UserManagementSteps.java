package com.group25.api.steps;

import com.group25.api.clients.AuthApi;
import com.group25.api.clients.UserApi;
import com.group25.api.config.Config;
import com.group25.api.context.TestContext;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import io.restassured.path.json.JsonPath;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Admin User Management steps (SRS 6.6). */
public class UserManagementSteps {

    private final TestContext context;
    private final AuthApi authApi = new AuthApi();
    private final UserApi userApi = new UserApi();
    private String adminToken;

    public UserManagementSteps(TestContext context) {
        this.context = context;
    }

    @Given("the admin is logged in")
    public void adminIsLoggedIn() {
        adminToken = authApi.adminToken();
        assertTrue(adminToken != null, "Test setup: the admin could not log in");
    }

    @When("the admin deactivates the client")
    public void adminDeactivatesClient() {
        context.response = userApi.deactivate(adminToken, clientId());
    }

    @When("the admin activates the client")
    public void adminActivatesClient() {
        context.response = userApi.activate(adminToken, clientId());
    }

    @When("the admin deactivates the default admin account")
    public void adminDeactivatesAdmin() {
        int adminId = authApi.loginToAdminApp(Config.adminUsername(), Config.adminPassword())
                .jsonPath().getInt("data.user.id");
        context.response = userApi.deactivate(adminToken, adminId);
    }

    @When("the admin lists the users with status {string}")
    public void adminListsUsersByStatus(String status) {
        context.response = userApi.list(adminToken, Map.of("status", status, "size", 100));
    }

    @When("the client requests the user list")
    public void clientRequestsUserList() {
        context.response = userApi.list(context.clientToken, Map.of());
    }

    @When("a guest requests the user list")
    public void guestRequestsUserList() {
        context.response = userApi.listWithoutToken();
    }

    @Then("the user list should show the client with role {string} and status {string}")
    public void verifyClientInUserList(String role, String status) {
        JsonPath list = searchUsers(context.client.get("username").toString());
        assertAll(
                () -> assertEquals(1, list.getInt("data.totalElements")),
                () -> assertEquals(role, list.getString("data.content[0].role")),
                () -> assertEquals(status, list.getString("data.content[0].status")));
    }

    @Then("the response should contain the client's id")
    public void verifyClientId() {
        assertEquals(clientId(), context.response.jsonPath().getInt("data.id"));
    }

    @Then("no account should be created for the guest")
    public void verifyNoAccountCreated() {
        // The username and the email share the same unique text, so one of them still matches if a field was changed.
        assertEquals(0, searchUsers(context.createdAccounts.get(0)).getInt("data.totalElements"));
    }

    @Then("the returned users should all have status {string}")
    public void verifyAllStatuses(String status) {
        assertEquals(Set.of(status), Set.copyOf(context.response.jsonPath().getList("data.content.status")));
    }

    @Then("the client should be in the returned users")
    public void verifyClientReturned() {
        List<String> usernames = context.response.jsonPath().getList("data.content.username");
        assertTrue(usernames.contains(context.client.get("username").toString()),
                "Client missing from the returned users: " + usernames);
    }

    @Then("the default admin account should still be able to log in")
    public void verifyAdminCanLogIn() {
        assertEquals(200, authApi.loginToAdminApp(Config.adminUsername(), Config.adminPassword()).getStatusCode());
    }

    private int clientId() {
        return userApi.idOf(adminToken, context.client.get("username").toString());
    }

    private JsonPath searchUsers(String text) {
        return userApi.list(adminToken, Map.of("search", text)).jsonPath();
    }
}
