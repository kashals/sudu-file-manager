package com.sudu.filemanager.controller;

import com.sudu.filemanager.dto.ArchiveNoteRequest;
import com.sudu.filemanager.dto.BatchActionResponse;
import com.sudu.filemanager.dto.BatchArchiveRequest;
import com.sudu.filemanager.dto.BatchDeleteRequest;
import com.sudu.filemanager.dto.BatchMoveRequest;
import com.sudu.filemanager.dto.CreateNoteRequest;
import com.sudu.filemanager.dto.MoveNoteFolderRequest;
import com.sudu.filemanager.dto.NoteResponse;
import com.sudu.filemanager.dto.PinNoteRequest;
import com.sudu.filemanager.dto.UpdateNoteRequest;
import com.sudu.filemanager.security.DeviceIdFilter;
import com.sudu.filemanager.service.NoteService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/notes")
@Tag(name = "Notes", description = "Workspace note management")
public class NoteController {

    private final NoteService noteService;

    public NoteController(NoteService noteService) {
        this.noteService = noteService;
    }

    @GetMapping
    public ResponseEntity<List<NoteResponse>> listNotes(
        HttpServletRequest request,
        @RequestParam(name = "archived", required = false) Boolean archived,
        @RequestParam(name = "folderId", required = false) String folderId,
        @RequestParam(name = "category", required = false) String category,
        @RequestParam(name = "q", required = false) String query,
        @RequestParam(name = "sort", required = false) String sort
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.listNotes(deviceId, archived, folderId, category, query, sort));
    }

    @GetMapping("/{id}")
    public ResponseEntity<NoteResponse> getNote(
        HttpServletRequest request,
        @PathVariable("id") String noteId
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.getNote(deviceId, noteId));
    }

    @PostMapping
    public ResponseEntity<NoteResponse> createNote(
        HttpServletRequest request,
        @Valid @RequestBody CreateNoteRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        NoteResponse created = noteService.createNote(deviceId, payload);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<NoteResponse> updateNote(
        HttpServletRequest request,
        @PathVariable("id") String noteId,
        @Valid @RequestBody UpdateNoteRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.updateNote(deviceId, noteId, payload));
    }

    @PatchMapping("/{id}/pin")
    public ResponseEntity<NoteResponse> setPinned(
        HttpServletRequest request,
        @PathVariable("id") String noteId,
        @Valid @RequestBody PinNoteRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.setPinned(deviceId, noteId, payload.pinned()));
    }

    @PatchMapping("/{id}/archive")
    public ResponseEntity<NoteResponse> setArchived(
        HttpServletRequest request,
        @PathVariable("id") String noteId,
        @Valid @RequestBody ArchiveNoteRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.setArchived(deviceId, noteId, payload.archived()));
    }

    @PatchMapping("/{id}/folder")
    public ResponseEntity<NoteResponse> moveFolder(
        HttpServletRequest request,
        @PathVariable("id") String noteId,
        @Valid @RequestBody MoveNoteFolderRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.moveNoteToFolder(deviceId, noteId, payload.folderId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteNote(
        HttpServletRequest request,
        @PathVariable("id") String noteId
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        noteService.deleteNote(deviceId, noteId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/batch/archive")
    public ResponseEntity<BatchActionResponse> batchArchive(
        HttpServletRequest request,
        @Valid @RequestBody BatchArchiveRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.batchArchive(deviceId, payload));
    }

    @PostMapping("/batch/move")
    public ResponseEntity<BatchActionResponse> batchMove(
        HttpServletRequest request,
        @Valid @RequestBody BatchMoveRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.batchMove(deviceId, payload));
    }

    @PostMapping("/batch/delete")
    public ResponseEntity<BatchActionResponse> batchDelete(
        HttpServletRequest request,
        @Valid @RequestBody BatchDeleteRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(noteService.batchDelete(deviceId, payload));
    }
}
