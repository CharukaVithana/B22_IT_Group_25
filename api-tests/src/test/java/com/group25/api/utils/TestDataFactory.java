package com.group25.api.utils;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Builds unique test data, so scenarios never clash with each other or with earlier runs. */
public final class TestDataFactory {

    private TestDataFactory() {
    }

    /** Valid registration details with a new username and email. The email starts with the username. */
    public static Map<String, Object> newClient() {
        String username = "qa_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return new HashMap<>(Map.of(
                "fullName", "Kasun Perera",
                "email", username + "@example.com",
                "username", username,
                "password", "Kasun@123",
                "confirmPassword", "Kasun@123"));
    }
}
