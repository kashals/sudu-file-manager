package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotNull;

public record ArchiveNoteRequest(
    @NotNull(message = "Archived state is required")
    Boolean archived
) {
}
