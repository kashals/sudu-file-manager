package com.sudu.filemanager.service;

import com.sudu.filemanager.dto.CreateFolderRequest;
import com.sudu.filemanager.dto.FolderResponse;
import com.sudu.filemanager.dto.UpdateFolderRequest;
import com.sudu.filemanager.entity.Folder;
import com.sudu.filemanager.exception.BadRequestException;
import com.sudu.filemanager.exception.ConflictException;
import com.sudu.filemanager.exception.ResourceNotFoundException;
import com.sudu.filemanager.repository.FolderRepository;
import com.sudu.filemanager.repository.FolderSummaryProjection;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class FolderService {

    private static final String DEFAULT_COLOR = "#10b981";

    private final FolderRepository folderRepository;

    public FolderService(FolderRepository folderRepository) {
        this.folderRepository = folderRepository;
    }

    @Transactional(readOnly = true)
    public List<FolderResponse> listFolders(String deviceId) {
        return folderRepository.findAllWithActiveNoteCountByDeviceId(deviceId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public FolderResponse createFolder(String deviceId, CreateFolderRequest request) {
        String cleanName = normalizeName(request.name());
        if (folderRepository.existsByDeviceIdAndNameIgnoreCase(deviceId, cleanName)) {
            throw new ConflictException("Folder name already exists");
        }

        String color = request.color() == null ? DEFAULT_COLOR : normalizeColor(request.color());
        Instant now = Instant.now();
        Folder folder = new Folder(UUID.randomUUID().toString(), deviceId, cleanName, color, now, now);
        Folder saved = folderRepository.save(folder);

        return new FolderResponse(
            saved.getId(),
            saved.getName(),
            saved.getColor(),
            0L,
            saved.getCreatedAt(),
            saved.getUpdatedAt()
        );
    }

    @Transactional
    public FolderResponse updateFolder(String deviceId, String folderId, UpdateFolderRequest request) {
        if (request.name() == null && request.color() == null) {
            throw new BadRequestException("At least one field must be provided");
        }

        Folder existing = folderRepository.findByIdAndDeviceId(folderId, deviceId)
            .orElseThrow(() -> new ResourceNotFoundException("Folder not found"));

        if (request.name() != null) {
            String cleanName = normalizeName(request.name());
            if (folderRepository.existsByDeviceIdAndNameIgnoreCaseAndIdNot(deviceId, cleanName, folderId)) {
                throw new ConflictException("Folder name already exists");
            }
            existing.setName(cleanName);
        }

        if (request.color() != null) {
            existing.setColor(normalizeColor(request.color()));
        }

        existing.setUpdatedAt(Instant.now());
        Folder saved = folderRepository.save(existing);
        long activeCount = folderRepository.countActiveNotes(folderId, deviceId);

        return new FolderResponse(
            saved.getId(),
            saved.getName(),
            saved.getColor(),
            activeCount,
            saved.getCreatedAt(),
            saved.getUpdatedAt()
        );
    }

    @Transactional
    public void deleteFolder(String deviceId, String folderId) {
        deleteFolder(deviceId, folderId, "unassign");
    }

    @Transactional
    public void deleteFolder(String deviceId, String folderId, String rawNoteAction) {
        String noteAction = normalizeDeleteAction(rawNoteAction);

        folderRepository.findByIdAndDeviceId(folderId, deviceId)
            .orElseThrow(() -> new ResourceNotFoundException("Folder not found"));

        Instant now = Instant.now();
        folderRepository.clearArchivedNotesFolder(folderId, deviceId);
        switch (noteAction) {
            case "unassign" -> folderRepository.unassignActiveNotesFromFolder(folderId, deviceId, now);
            case "archive" -> folderRepository.archiveActiveNotesInFolder(folderId, deviceId, now);
            case "delete" -> folderRepository.deleteActiveNotesInFolder(folderId, deviceId);
            default -> throw new BadRequestException("Unsupported folder delete action");
        }
        folderRepository.deleteByIdAndDeviceId(folderId, deviceId);
    }

    private String normalizeDeleteAction(String rawNoteAction) {
        if (rawNoteAction == null || rawNoteAction.isBlank()) {
            return "unassign";
        }
        String normalized = rawNoteAction.trim().toLowerCase(Locale.ROOT);
        if (!normalized.equals("unassign") && !normalized.equals("archive") && !normalized.equals("delete")) {
            throw new BadRequestException("Unsupported folder delete action");
        }
        return normalized;
    }

    private String normalizeName(String rawName) {
        if (rawName == null) {
            throw new BadRequestException("Folder name is required");
        }
        String trimmed = rawName.trim();
        if (trimmed.isEmpty()) {
            throw new BadRequestException("Folder name must not be blank");
        }
        return trimmed;
    }

    private String normalizeColor(String rawColor) {
        return rawColor.trim().toLowerCase(Locale.ROOT);
    }

    private FolderResponse toResponse(FolderSummaryProjection row) {
        return new FolderResponse(
            row.getId(),
            row.getName(),
            row.getColor(),
            row.getNoteCount(),
            toInstant(row.getCreatedAt()),
            toInstant(row.getUpdatedAt())
        );
    }

    private Instant toInstant(Object value) {
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof Timestamp ts) {
            return ts.toInstant();
        }
        if (value instanceof LocalDateTime ldt) {
            return Timestamp.valueOf(ldt).toInstant();
        }
        if (value instanceof OffsetDateTime odt) {
            return odt.toInstant();
        }
        if (value instanceof Date date) {
            return Instant.ofEpochMilli(date.getTime());
        }
        throw new IllegalStateException("Unsupported timestamp value");
    }
}
