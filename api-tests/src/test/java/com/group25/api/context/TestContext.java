package com.group25.api.context;

import io.restassured.response.Response;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** State shared between the step classes of one scenario. PicoContainer creates a new one per scenario. */
public class TestContext {

    public Response response;

    /** Registration details of the client the scenario is about. */
    public Map<String, Object> client;
    public String clientToken;

    /** Search text of every account a scenario may have created, used by the cleanup hook. */
    public final List<String> createdAccounts = new ArrayList<>();
}
