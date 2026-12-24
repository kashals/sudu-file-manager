package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotNull;

public record PinNoteRequest(
    @NotNull(message = "Pinned state is required")
    Boolean pinned
) {
}
