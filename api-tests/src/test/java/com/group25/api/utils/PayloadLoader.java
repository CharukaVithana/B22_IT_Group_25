package com.group25.api.utils;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** Reads a JSON request body from resources/payloads and replaces its {{placeholders}} with test values. */
public final class PayloadLoader {

    private PayloadLoader() {
    }

    public static String load(String fileName, Map<String, ?> values) {
        String json = read(fileName);
        for (Map.Entry<String, ?> entry : values.entrySet()) {
            json = json.replace("{{" + entry.getKey() + "}}", escape(entry.getValue().toString()));
        }
        if (json.contains("{{")) {
            throw new IllegalArgumentException("Missing a value for " + fileName + ": " + json);
        }
        return json;
    }

    private static String read(String fileName) {
        try (InputStream in = PayloadLoader.class.getResourceAsStream("/payloads/" + fileName)) {
            if (in == null) {
                throw new IllegalArgumentException("Missing payload file: " + fileName);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Keeps the JSON valid when a value contains a backslash or a quote. */
    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
