package com.sudu.filemanager.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateNoteRequest(
    @NotBlank(message = "Title is required")
    @Size(max = 200, message = "Title must not exceed 200 characters")
    String title,

    @Size(max = 20000, message = "Content must not exceed 20000 characters")
    String content,

    @Size(max = 40, message = "Category must not exceed 40 characters")
    String category,

    @Size(max = 8, message = "At most 8 tags are allowed")
    List<@Size(max = 24, message = "Tag must not exceed 24 characters") String> tags,

    Boolean pinned,

    Boolean archived,

    @Size(max = 36, message = "Invalid folder ID")
    String folderId
) {
}
