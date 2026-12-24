package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateFolderRequest(
    @NotBlank(message = "Folder name is required")
    @Size(max = 40, message = "Folder name must not exceed 40 characters")
    String name,

    @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Color must be a 6-digit hex code")
    String color
) {
}
