CREATE TABLE folders (
    id VARCHAR(36) PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL,
    name VARCHAR(40) NOT NULL,
    color VARCHAR(7) NOT NULL DEFAULT '#10b981',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE notes (
    id VARCHAR(36) PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL,
    folder_id VARCHAR(36) NULL,
    title VARCHAR(200) NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'Personal',
    tags VARCHAR(500) NOT NULL DEFAULT '[]',
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notes_folder FOREIGN KEY (folder_id) REFERENCES folders (id) ON DELETE SET NULL
);

CREATE INDEX idx_folders_device_created ON folders (device_id, created_at);
CREATE INDEX idx_notes_device_archived_pinned_updated ON notes (device_id, is_archived, is_pinned, updated_at);
CREATE INDEX idx_notes_device_folder ON notes (device_id, folder_id);
