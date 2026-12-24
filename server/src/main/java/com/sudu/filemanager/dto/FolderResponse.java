package com.sudu.filemanager.dto;

import java.time.Instant;

public record FolderResponse(
    String id,
    String name,
    String color,
    long noteCount,
    Instant createdAt,
    Instant updatedAt
) {
}
