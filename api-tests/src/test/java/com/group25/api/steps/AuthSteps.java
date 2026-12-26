package com.group25.api.steps;

import com.group25.api.clients.AuthApi;
import com.group25.api.context.TestContext;
import com.group25.api.utils.TestDataFactory;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;

import java.util.Locale;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

/** Registration, login and session steps. */
public class AuthSteps {

    private final TestContext context;
    private final AuthApi authApi = new AuthApi();

    public AuthSteps(TestContext context) {
        this.context = context;
    }

    @Given("a guest has valid registration details")
    public void guestHasValidDetails() {
        context.client = TestDataFactory.newClient();
        context.createdAccounts.add(username());
    }

    @Given("a client has registered on the Client App")
    public void clientRegisteredOnClientApp() {
        guestHasValidDetails();
        assertEquals(201, authApi.registerFromWebPage(context.client).getStatusCode(), "Test setup: registration");
    }

    @Given("a client has registered through the API")
    public void clientRegisteredThroughApi() {
        guestHasValidDetails();
        assertEquals(201, authApi.register(context.client).getStatusCode(), "Test setup: registration");
    }

    @Given("the client is logged in")
    public void clientIsLoggedIn() {
        context.clientToken = authApi.loginToClientApp(username(), password()).jsonPath().getString("data.token");
        assertFalse(context.clientToken == null, "Test setup: the client could not log in");
    }

    @When("the guest registers")
    public void guestRegisters() {
        context.response = authApi.register(context.client);
    }

    @When("the guest registers with these changes:")
    public void guestRegistersWith(Map<String, String> changes) {
        changes.forEach((field, value) -> context.client.put(field, value == null ? "" : value));
        guestRegisters();
    }

    @When("the guest registers with the extra role {string}")
    public void guestRegistersWithRole(String role) {
        context.response = authApi.registerWithRole(context.client, role);
    }

    @When("another guest registers with the email of that client")
    public void anotherGuestRegistersWithSameEmail() {
        Map<String, Object> details = TestDataFactory.newClient();
        context.createdAccounts.add(details.get("username").toString());
        details.put("email", context.client.get("email"));
        context.response = authApi.register(details);
    }

    @When("the client logs in to the Client App")
    public void clientLogsInToClientApp() {
        context.response = authApi.loginToClientApp(username(), password());
    }

    @When("the client logs in to the Client App with the username in upper case")
    public void clientLogsInWithUpperCaseUsername() {
        context.response = authApi.loginToClientApp(username().toUpperCase(Locale.ROOT), password());
    }

    @When("the client logs in to the Client App with the password {string}")
    public void clientLogsInWithPassword(String password) {
        context.response = authApi.loginToClientApp(username(), password);
    }

    @When("the client logs in to the Admin App")
    public void clientLogsInToAdminApp() {
        context.response = authApi.loginToAdminApp(username(), password());
    }

    @When("a guest logs in to the Client App with username {string} and password {string}")
    public void guestLogsIn(String username, String password) {
        context.response = authApi.loginToClientApp(username, password);
    }

    @When("the client requests their account details")
    public void clientRequestsAccountDetails() {
        context.response = authApi.accountDetails(context.clientToken);
    }

    @Then("the response should contain the client's details with role {string} and status {string}")
    public void verifyClientDetails(String role, String status) {
        Map<String, Object> data = context.response.jsonPath().getMap("data");
        assertAll(
                () -> assertEquals(context.client.get("username"), data.get("username")),
                () -> assertEquals(context.client.get("fullName"), data.get("fullName")),
                () -> assertEquals(context.client.get("email"), data.get("email")),
                () -> assertEquals(role, data.get("role")),
                () -> assertEquals(status, data.get("status")));
    }

    @Then("a login token should be issued to the client")
    public void verifyTokenIssued() {
        String token = context.response.jsonPath().getString("data.token");
        assertFalse(token == null || token.isBlank(), "No login token in the response");
        assertEquals(username(), authApi.accountDetails(token).jsonPath().getString("data.username"),
                "The token does not belong to the client");
    }

    @Then("no data should be returned")
    public void verifyNoData() {
        assertNull(context.response.jsonPath().get("data"));
    }

    private String username() {
        return context.client.get("username").toString();
    }

    private String password() {
        return context.client.get("password").toString();
    }
}
