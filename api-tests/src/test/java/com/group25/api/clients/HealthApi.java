package com.group25.api.clients;

import io.restassured.response.Response;

public class HealthApi extends BaseApiClient {

    public Response get(String path) {
        return request().when().get(path);
    }
}
