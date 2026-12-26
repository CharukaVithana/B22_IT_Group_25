package com.group25.api.utils;

import io.restassured.path.json.JsonPath;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PayloadLoaderTest {

    @Test
    void load_specialCharacters_keepsTheExactValue() {
        String password = "a\"b\\c\nd\te$1{{username}}";

        String json = PayloadLoader.load("login.json", Map.of("username", "kasun_07", "password", password));

        assertEquals(password, JsonPath.from(json).getString("password"));
    }

    @Test
    void load_nullValue_sendsJsonNull() {
        Map<String, Object> values = new HashMap<>();
        values.put("username", null);
        values.put("password", "Kasun@123");

        String json = PayloadLoader.load("login.json", values);

        assertTrue(json.contains("\"username\": null"), json);
    }

    @Test
    void load_missingValue_namesTheField() {
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> PayloadLoader.load("login.json", Map.of("username", "kasun_07")));

        assertEquals("Missing a value for \"password\" in login.json", error.getMessage());
    }
}
