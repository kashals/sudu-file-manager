package com.sudu.filemanager.dto;

import java.time.Instant;
import java.util.List;

public record NoteResponse(
    String id,
    String title,
    String content,
    String category,
    List<String> tags,
    boolean pinned,
    boolean archived,
    String folderId,
    Instant createdAt,
    Instant updatedAt
) {
}
