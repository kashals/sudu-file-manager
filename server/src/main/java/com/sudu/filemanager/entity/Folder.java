package com.sudu.filemanager.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "folders")
public class Folder {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "device_id", length = 64, nullable = false)
    private String deviceId;

    @Column(name = "name", length = 40, nullable = false)
    private String name;

    @Column(name = "color", length = 7, nullable = false)
    private String color;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Folder() {
    }

    public Folder(String id, String deviceId, String name, String color, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.deviceId = deviceId;
        this.name = name;
        this.color = color;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public String getId() {
        return id;
    }

    public String getDeviceId() {
        return deviceId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getColor() {
        return color;
    }

    public void setColor(String color) {
        this.color = color;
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
