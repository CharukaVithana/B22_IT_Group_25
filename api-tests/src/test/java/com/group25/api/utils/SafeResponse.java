package com.group25.api.utils;

import io.restassured.response.Response;

import java.util.regex.Pattern;

/** Response text that is safe to put in logs and reports: login tokens are masked. */
public final class SafeResponse {

    private static final Pattern TOKEN_FIELD =
            Pattern.compile("(\"(?:token|accessToken|refreshToken)\"\\s*:\\s*)\"[^\"]*\"", Pattern.CASE_INSENSITIVE);
    private static final Pattern JWT = Pattern.compile("eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+");

    private SafeResponse() {
    }

    public static String text(Response response) {
        return mask(response.asString());
    }

    public static String prettyText(Response response) {
        return mask(response.asPrettyString());
    }

    static String mask(String text) {
        return JWT.matcher(TOKEN_FIELD.matcher(text).replaceAll("$1\"***\"")).replaceAll("***");
    }
}
