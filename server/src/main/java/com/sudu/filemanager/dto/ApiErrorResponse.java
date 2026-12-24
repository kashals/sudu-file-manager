package com.sudu.filemanager.dto;

import java.time.Instant;
import java.util.List;

public record ApiErrorResponse(
    String error,
    String code,
    List<String> details,
    Instant timestamp
) {

    public static ApiErrorResponse of(String error, String code) {
        return new ApiErrorResponse(error, code, List.of(), Instant.now());
    }

    public static ApiErrorResponse of(String error, String code, List<String> details) {
        return new ApiErrorResponse(error, code, details == null ? List.of() : List.copyOf(details), Instant.now());
    }
}
