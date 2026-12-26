package com.group25.api.clients;

import io.restassured.response.Response;

import java.util.Map;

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

    public int idOf(String token, String username) {
        return list(token, Map.of("search", username)).jsonPath().getInt("data.content[0].id");
    }
}
