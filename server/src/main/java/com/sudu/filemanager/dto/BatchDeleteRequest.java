package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record BatchDeleteRequest(
    @NotEmpty(message = "At least one note ID is required")
    @Size(max = 100, message = "Maximum 100 notes per batch")
    List<@NotBlank String> noteIds
) {
}
