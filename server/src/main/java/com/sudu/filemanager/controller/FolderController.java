package com.sudu.filemanager.controller;

import com.sudu.filemanager.dto.CreateFolderRequest;
import com.sudu.filemanager.dto.FolderResponse;
import com.sudu.filemanager.dto.UpdateFolderRequest;
import com.sudu.filemanager.security.DeviceIdFilter;
import com.sudu.filemanager.service.FolderService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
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
@RequestMapping("/api/folders")
@Tag(name = "Folders", description = "Workspace folder management")
public class FolderController {

    private final FolderService folderService;

    public FolderController(FolderService folderService) {
        this.folderService = folderService;
    }

    @GetMapping
    public ResponseEntity<List<FolderResponse>> listFolders(HttpServletRequest request) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(folderService.listFolders(deviceId));
    }

    @PostMapping
    public ResponseEntity<FolderResponse> createFolder(
        HttpServletRequest request,
        @Valid @RequestBody CreateFolderRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        FolderResponse created = folderService.createFolder(deviceId, payload);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
            .path("/{id}")
            .buildAndExpand(created.id())
            .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<FolderResponse> updateFolder(
        HttpServletRequest request,
        @PathVariable("id") String folderId,
        @Valid @RequestBody UpdateFolderRequest payload
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        return ResponseEntity.ok(folderService.updateFolder(deviceId, folderId, payload));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteFolder(
        HttpServletRequest request,
        @PathVariable("id") String folderId,
        @RequestParam(name = "noteAction", required = false, defaultValue = "unassign") String noteAction
    ) {
        String deviceId = DeviceIdFilter.resolveDeviceId(request);
        folderService.deleteFolder(deviceId, folderId, noteAction);
        return ResponseEntity.noContent().build();
    }
}
