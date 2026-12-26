package com.group25.api.clients;

import com.group25.api.config.Config;
import com.group25.api.utils.SafeResponse;
import io.restassured.builder.RequestSpecBuilder;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;

import static io.restassured.RestAssured.given;

/** Request settings shared by all API clients. Clients only send requests; the steps make the assertions. */
public abstract class BaseApiClient {

    protected RequestSpecification request() {
        return given().spec(new RequestSpecBuilder()
                .setBaseUri(Config.baseUrl())
                .setContentType(ContentType.JSON)
                .build());
    }

    protected RequestSpecification requestAs(String token) {
        return request().header("Authorization", "Bearer " + token);
    }

    /** For setup and cleanup helpers: stops with a clear message when a request they depend on fails. */
    protected static Response requireOk(Response response, String action) {
        if (response.getStatusCode() != 200) {
            throw new IllegalStateException(action + " failed with HTTP " + response.getStatusCode()
                    + ": " + SafeResponse.text(response));
        }
        return response;
    }
}
