package com.group25.api.utils;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Reads a JSON request body from resources/payloads and replaces its "{{placeholders}}" with test values. */
public final class PayloadLoader {

    private static final Pattern PLACEHOLDER = Pattern.compile("\"\\{\\{(\\w+)}}\"");
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private PayloadLoader() {
    }

    /** A null value is sent as a JSON null. A placeholder without a value is an error. */
    public static String load(String fileName, Map<String, ?> values) {
        return PLACEHOLDER.matcher(read(fileName)).replaceAll(placeholder -> {
            String field = placeholder.group(1);
            if (!values.containsKey(field)) {
                throw new IllegalArgumentException("Missing a value for \"" + field + "\" in " + fileName);
            }
            return Matcher.quoteReplacement(toJson(values.get(field)));
        });
    }

    private static String toJson(Object value) {
        try {
            return MAPPER.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new UncheckedIOException(e);
        }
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
}
