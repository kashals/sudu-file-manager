package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record BatchMoveRequest(
    @NotEmpty(message = "At least one note ID is required")
    @Size(max = 100, message = "Maximum 100 notes per batch")
    List<@NotBlank String> noteIds,

    @Size(max = 36, message = "Invalid folder ID")
    String folderId
) {
}
