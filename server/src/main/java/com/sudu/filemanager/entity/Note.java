package com.sudu.filemanager.entity;

import com.sudu.filemanager.util.HtmlPlainTextExtractor;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "notes")
public class Note {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "device_id", length = 64, nullable = false)
    private String deviceId;

    @Column(name = "folder_id", length = 36)
    private String folderId;

    @Column(name = "title", length = 200, nullable = false)
    private String title;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "content", columnDefinition = "TEXT", nullable = false)
    private String content;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "content_text", columnDefinition = "TEXT")
    private String contentText;

    @Column(name = "category", length = 40, nullable = false)
    private String category;

    @Column(name = "tags", length = 500, nullable = false)
    private String tags;

    @Column(name = "is_pinned", nullable = false)
    private boolean pinned;

    @Column(name = "is_archived", nullable = false)
    private boolean archived;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Note() {
    }

    public Note(
        String id,
        String deviceId,
        String folderId,
        String title,
        String content,
        String category,
        String tags,
        boolean pinned,
        boolean archived,
        Instant createdAt,
        Instant updatedAt
    ) {
        this.id = id;
        this.deviceId = deviceId;
        this.folderId = folderId;
        this.title = title;
        this.content = content;
        this.contentText = HtmlPlainTextExtractor.extract(content);
        this.category = category;
        this.tags = tags;
        this.pinned = pinned;
        this.archived = archived;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public String getId() {
        return id;
    }

    public String getDeviceId() {
        return deviceId;
    }

    public String getFolderId() {
        return folderId;
    }

    public void setFolderId(String folderId) {
        this.folderId = folderId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
        this.contentText = HtmlPlainTextExtractor.extract(content);
    }

    public String getContentText() {
        return contentText;
    }

    public void setContentText(String contentText) {
        this.contentText = contentText;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getTags() {
        return tags;
    }

    public void setTags(String tags) {
        this.tags = tags;
    }

    public boolean isPinned() {
        return pinned;
    }

    public void setPinned(boolean pinned) {
        this.pinned = pinned;
    }

    public boolean isArchived() {
        return archived;
    }

    public void setArchived(boolean archived) {
        this.archived = archived;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
