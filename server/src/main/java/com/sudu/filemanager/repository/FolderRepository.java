package com.sudu.filemanager.repository;

import com.sudu.filemanager.entity.Folder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface FolderRepository extends JpaRepository<Folder, String> {

    @Query(
        value = """
            SELECT f.id AS id,
                   f.name AS name,
                   f.color AS color,
                   f.created_at AS createdAt,
                   f.updated_at AS updatedAt,
                   COUNT(n.id) AS noteCount
            FROM folders f
            LEFT JOIN notes n
              ON n.folder_id = f.id
             AND n.device_id = :deviceId
             AND n.is_archived = FALSE
            WHERE f.device_id = :deviceId
            GROUP BY f.id, f.name, f.color, f.created_at, f.updated_at
            ORDER BY f.created_at ASC
            """,
        nativeQuery = true
    )
    List<FolderSummaryProjection> findAllWithActiveNoteCountByDeviceId(@Param("deviceId") String deviceId);

    Optional<Folder> findByIdAndDeviceId(String id, String deviceId);

    boolean existsByDeviceIdAndNameIgnoreCase(String deviceId, String name);

    boolean existsByDeviceIdAndNameIgnoreCaseAndIdNot(String deviceId, String name, String id);

    @Query(
        value = "SELECT COUNT(*) FROM notes WHERE folder_id = :folderId AND device_id = :deviceId AND is_archived = FALSE",
        nativeQuery = true
    )
    long countActiveNotes(@Param("folderId") String folderId, @Param("deviceId") String deviceId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(
        value = "UPDATE notes SET folder_id = NULL WHERE folder_id = :folderId AND device_id = :deviceId AND is_archived = TRUE",
        nativeQuery = true
    )
    int clearArchivedNotesFolder(
        @Param("folderId") String folderId,
        @Param("deviceId") String deviceId
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(
        value = "UPDATE notes SET folder_id = NULL, updated_at = :updatedAt WHERE folder_id = :folderId AND device_id = :deviceId AND is_archived = FALSE",
        nativeQuery = true
    )
    int unassignActiveNotesFromFolder(
        @Param("folderId") String folderId,
        @Param("deviceId") String deviceId,
        @Param("updatedAt") Instant updatedAt
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(
        value = "UPDATE notes SET folder_id = NULL, is_archived = TRUE, is_pinned = FALSE, updated_at = :updatedAt WHERE folder_id = :folderId AND device_id = :deviceId AND is_archived = FALSE",
        nativeQuery = true
    )
    int archiveActiveNotesInFolder(
        @Param("folderId") String folderId,
        @Param("deviceId") String deviceId,
        @Param("updatedAt") Instant updatedAt
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(
        value = "DELETE FROM notes WHERE folder_id = :folderId AND device_id = :deviceId AND is_archived = FALSE",
        nativeQuery = true
    )
    int deleteActiveNotesInFolder(
        @Param("folderId") String folderId,
        @Param("deviceId") String deviceId
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM Folder f WHERE f.id = :folderId AND f.deviceId = :deviceId")
    int deleteByIdAndDeviceId(@Param("folderId") String folderId, @Param("deviceId") String deviceId);
}
