package com.sudu.filemanager.dto;

import jakarta.validation.constraints.Size;

public record MoveNoteFolderRequest(
    @Size(max = 36, message = "Invalid folder ID")
    String folderId
) {
}
