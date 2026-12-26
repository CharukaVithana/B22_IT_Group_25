package com.group25.api.clients;

import io.restassured.response.Response;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Admin User Management endpoints (SRS 6.6). */
public class UserApi extends BaseApiClient {

    private static final String USERS = "/api/admin/users";

    public Response list(String token, Map<String, ?> filters) {
        return requestAs(token).queryParams(filters).when().get(USERS);
    }

    public Response listWithoutToken() {
        return request().when().get(USERS);
    }

    public Response deactivate(String token, int userId) {
        return requestAs(token).when().patch(USERS + "/{id}/deactivate", userId);
    }

    public Response activate(String token, int userId) {
        return requestAs(token).when().patch(USERS + "/{id}/activate", userId);
    }

    /** The search also returns partial matches, so only the account with exactly this username is used. */
    public Optional<Map<String, Object>> find(String token, String username) {
        Response response = requireOk(list(token, Map.of("search", username, "size", 100)),
                "Looking up user " + username);
        List<Map<String, Object>> users = response.jsonPath().getList("data.content");
        return users.stream().filter(user -> username.equals(user.get("username"))).findFirst();
    }

    public int idOf(String token, String username) {
        return find(token, username)
                .map(user -> (Integer) user.get("id"))
                .orElseThrow(() -> new IllegalStateException("User not found: " + username));
    }

    /** Cleanup: does nothing when the account was never created or is already inactive. */
    public void deactivateIfActive(String token, String username) {
        find(token, username)
                .filter(user -> "ACTIVE".equals(user.get("status")))
                .ifPresent(user -> requireOk(deactivate(token, (Integer) user.get("id")),
                        "Deactivating user " + username));
    }
}
