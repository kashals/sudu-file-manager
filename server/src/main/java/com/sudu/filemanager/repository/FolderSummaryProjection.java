package com.sudu.filemanager.repository;

public interface FolderSummaryProjection {

    String getId();

    String getName();

    String getColor();

    Object getCreatedAt();

    Object getUpdatedAt();

    long getNoteCount();
}
