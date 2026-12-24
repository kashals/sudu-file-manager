package com.sudu.filemanager.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sudu.filemanager.dto.BatchActionResponse;
import com.sudu.filemanager.dto.BatchArchiveRequest;
import com.sudu.filemanager.dto.BatchDeleteRequest;
import com.sudu.filemanager.dto.BatchMoveRequest;
import com.sudu.filemanager.dto.CreateNoteRequest;
import com.sudu.filemanager.dto.NoteResponse;
import com.sudu.filemanager.dto.UpdateNoteRequest;
import com.sudu.filemanager.entity.Note;
import com.sudu.filemanager.exception.BadRequestException;
import com.sudu.filemanager.exception.ResourceNotFoundException;
import com.sudu.filemanager.repository.FolderRepository;
import com.sudu.filemanager.repository.NoteRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class NoteService {

    private static final String DEFAULT_CATEGORY = "Personal";
    private static final int MAX_TAGS = 8;
    private static final int MAX_TAG_LENGTH = 24;
    private static final TypeReference<List<String>> TAG_LIST_TYPE = new TypeReference<>() {
    };

    private final NoteRepository noteRepository;
    private final FolderRepository folderRepository;
    private final ObjectMapper objectMapper;

    public NoteService(NoteRepository noteRepository, FolderRepository folderRepository, ObjectMapper objectMapper) {
        this.noteRepository = noteRepository;
        this.folderRepository = folderRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<NoteResponse> listNotes(
        String deviceId,
        Boolean archived,
        String folderId,
        String category,
        String query,
        String sort
    ) {
        String trimmedFolder = folderId == null ? null : folderId.trim();
        boolean unassignedOnly = "none".equalsIgnoreCase(trimmedFolder);
        String resolvedFolderId = (!unassignedOnly && trimmedFolder != null && !trimmedFolder.isEmpty())
            ? trimmedFolder
            : null;
        String resolvedCategory = (category != null && !category.isBlank()) ? category.trim() : null;
        String searchPattern = escapeLikePattern(query);
        Sort resolvedSort = resolveSort(sort);

        return noteRepository
            .findFiltered(deviceId, archived, unassignedOnly, resolvedFolderId, resolvedCategory, searchPattern, resolvedSort)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public NoteResponse getNote(String deviceId, String noteId) {
        return toResponse(loadOwnedNote(deviceId, noteId));
    }

    @Transactional
    public NoteResponse createNote(String deviceId, CreateNoteRequest request) {
        String cleanTitle = normalizeTitle(request.title());
        String resolvedFolderId = verifyFolderOwnership(deviceId, request.folderId());
        boolean archived = Boolean.TRUE.equals(request.archived());
        boolean pinned = !archived && Boolean.TRUE.equals(request.pinned());
        String tagsJson = serializeTags(normalizeTags(request.tags()));
        Instant now = Instant.now();

        Note note = new Note(
            UUID.randomUUID().toString(),
            deviceId,
            resolvedFolderId,
            cleanTitle,
            normalizeContent(request.content()),
            normalizeCategory(request.category()),
            tagsJson,
            pinned,
            archived,
            now,
            now
        );

        return toResponse(noteRepository.save(note));
    }

    @Transactional
    public NoteResponse updateNote(String deviceId, String noteId, UpdateNoteRequest request) {
        Note existing = loadOwnedNote(deviceId, noteId);
        String cleanTitle = normalizeTitle(request.title());
        String resolvedFolderId = verifyFolderOwnership(deviceId, request.folderId());

        boolean archived = request.archived() != null ? request.archived() : existing.isArchived();
        boolean pinned = !archived && (request.pinned() != null ? request.pinned() : existing.isPinned());

        existing.setTitle(cleanTitle);
        existing.setContent(normalizeContent(request.content()));
        existing.setCategory(normalizeCategory(request.category()));
        if (request.tags() != null) {
            existing.setTags(serializeTags(normalizeTags(request.tags())));
        }
        existing.setFolderId(resolvedFolderId);
        existing.setArchived(archived);
        existing.setPinned(pinned);
        existing.setUpdatedAt(Instant.now());

        return toResponse(noteRepository.save(existing));
    }

    @Transactional
    public NoteResponse setPinned(String deviceId, String noteId, boolean pinned) {
        Note existing = loadOwnedNote(deviceId, noteId);
        if (pinned && existing.isArchived()) {
            throw new BadRequestException("Archived notes cannot be pinned");
        }
        existing.setPinned(pinned);
        existing.setUpdatedAt(Instant.now());
        return toResponse(noteRepository.save(existing));
    }

    @Transactional
    public NoteResponse setArchived(String deviceId, String noteId, boolean archived) {
        Note existing = loadOwnedNote(deviceId, noteId);
        existing.setArchived(archived);
        if (archived) {
            existing.setPinned(false);
        }
        existing.setUpdatedAt(Instant.now());
        return toResponse(noteRepository.save(existing));
    }

    @Transactional
    public NoteResponse moveNoteToFolder(String deviceId, String noteId, String folderId) {
        Note existing = loadOwnedNote(deviceId, noteId);
        String resolvedFolderId = verifyFolderOwnership(deviceId, folderId);
        existing.setFolderId(resolvedFolderId);
        existing.setUpdatedAt(Instant.now());
        return toResponse(noteRepository.save(existing));
    }

    @Transactional
    public void deleteNote(String deviceId, String noteId) {
        int deleted = noteRepository.deleteByIdAndDeviceId(noteId, deviceId);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Note not found");
        }
    }

    @Transactional
    public BatchActionResponse batchArchive(String deviceId, BatchArchiveRequest request) {
        List<String> noteIds = deduplicateIds(request.noteIds());
        int affected = noteRepository.batchUpdateArchive(deviceId, noteIds, request.archived(), Instant.now());
        return new BatchActionResponse(affected);
    }

    @Transactional
    public BatchActionResponse batchMove(String deviceId, BatchMoveRequest request) {
        String resolvedFolderId = verifyFolderOwnership(deviceId, request.folderId());
        List<String> noteIds = deduplicateIds(request.noteIds());
        int affected = noteRepository.batchUpdateFolder(deviceId, noteIds, resolvedFolderId, Instant.now());
        return new BatchActionResponse(affected);
    }

    @Transactional
    public BatchActionResponse batchDelete(String deviceId, BatchDeleteRequest request) {
        List<String> noteIds = deduplicateIds(request.noteIds());
        int affected = noteRepository.batchDeleteByIds(deviceId, noteIds);
        return new BatchActionResponse(affected);
    }

    private Note loadOwnedNote(String deviceId, String noteId) {
        return noteRepository.findByIdAndDeviceId(noteId, deviceId)
            .orElseThrow(() -> new ResourceNotFoundException("Note not found"));
    }

    private String verifyFolderOwnership(String deviceId, String folderId) {
        if (folderId == null || folderId.isBlank()) {
            return null;
        }
        String cleanId = folderId.trim();
        folderRepository.findByIdAndDeviceId(cleanId, deviceId)
            .orElseThrow(() -> new ResourceNotFoundException("Folder not found"));
        return cleanId;
    }

    private String normalizeTitle(String rawTitle) {
        if (rawTitle == null || rawTitle.isBlank()) {
            throw new BadRequestException("Title is required");
        }
        return rawTitle.trim();
    }

    private String normalizeContent(String rawContent) {
        return rawContent == null ? "" : rawContent;
    }

    private String normalizeCategory(String rawCategory) {
        if (rawCategory == null || rawCategory.isBlank()) {
            return DEFAULT_CATEGORY;
        }
        return rawCategory.trim();
    }

    private List<String> normalizeTags(List<String> rawTags) {
        if (rawTags == null || rawTags.isEmpty()) {
            return List.of();
        }
        Set<String> seenLower = new HashSet<>();
        List<String> cleaned = new ArrayList<>();
        for (String tag : rawTags) {
            if (tag == null) {
                continue;
            }
            String trimmed = tag.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            if (trimmed.length() > MAX_TAG_LENGTH) {
                throw new BadRequestException("Tag must not exceed 24 characters");
            }
            if (seenLower.add(trimmed.toLowerCase(Locale.ROOT))) {
                cleaned.add(trimmed);
            }
        }
        if (cleaned.size() > MAX_TAGS) {
            throw new BadRequestException("At most 8 tags are allowed");
        }
        return cleaned;
    }

    private List<String> deduplicateIds(List<String> rawIds) {
        List<String> cleaned = rawIds.stream()
            .filter(id -> id != null && !id.isBlank())
            .map(String::trim)
            .distinct()
            .toList();
        if (cleaned.isEmpty()) {
            throw new BadRequestException("At least one note ID is required");
        }
        return cleaned;
    }

    private Sort resolveSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank() || "updated_desc".equals(sortParam)) {
            return Sort.by(Sort.Order.desc("pinned"), Sort.Order.desc("updatedAt"));
        }
        return switch (sortParam) {
            case "updated_asc" -> Sort.by(Sort.Order.desc("pinned"), Sort.Order.asc("updatedAt"));
            case "created_desc" -> Sort.by(Sort.Order.desc("pinned"), Sort.Order.desc("createdAt"));
            case "title_asc" -> Sort.by(Sort.Order.desc("pinned"), Sort.Order.asc("title"));
            default -> throw new BadRequestException("Unsupported sort value");
        };
    }

    private String escapeLikePattern(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return null;
        }
        String escaped = rawQuery.trim()
            .toLowerCase(Locale.ROOT)
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    private String serializeTags(List<String> tags) {
        try {
            return objectMapper.writeValueAsString(tags);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize tags", ex);
        }
    }

    private List<String> deserializeTags(String tagsJson) {
        if (tagsJson == null || tagsJson.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(tagsJson, TAG_LIST_TYPE);
        } catch (JsonProcessingException ex) {
            return List.of();
        }
    }

    private NoteResponse toResponse(Note note) {
        return new NoteResponse(
            note.getId(),
            note.getTitle(),
            note.getContent(),
            note.getCategory(),
            deserializeTags(note.getTags()),
            note.isPinned(),
            note.isArchived(),
            note.getFolderId(),
            note.getCreatedAt(),
            note.getUpdatedAt()
        );
    }
}
