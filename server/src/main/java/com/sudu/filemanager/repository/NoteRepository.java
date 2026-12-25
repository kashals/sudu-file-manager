package com.sudu.filemanager.repository;

import com.sudu.filemanager.entity.Note;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, String> {

    Optional<Note> findByIdAndDeviceId(String id, String deviceId);

    @Query("""
        SELECT n FROM Note n
        WHERE n.deviceId = :deviceId
          AND (:archived IS NULL OR n.archived = :archived)
          AND (:unassignedOnly = FALSE OR n.folderId IS NULL)
          AND (:folderId IS NULL OR n.folderId = :folderId)
          AND (:category IS NULL OR LOWER(n.category) = LOWER(:category))
          AND (:searchPattern IS NULL
               OR LOWER(n.title) LIKE :searchPattern ESCAPE '\\'
               OR LOWER(COALESCE(n.contentText, n.content)) LIKE :searchPattern ESCAPE '\\')
        """)
    List<Note> findFiltered(
        @Param("deviceId") String deviceId,
        @Param("archived") Boolean archived,
        @Param("unassignedOnly") boolean unassignedOnly,
        @Param("folderId") String folderId,
        @Param("category") String category,
        @Param("searchPattern") String searchPattern,
        Sort sort
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM Note n WHERE n.id = :noteId AND n.deviceId = :deviceId")
    int deleteByIdAndDeviceId(@Param("noteId") String noteId, @Param("deviceId") String deviceId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Note n
        SET n.archived = :archived,
            n.pinned = CASE WHEN :archived = TRUE THEN FALSE ELSE n.pinned END,
            n.updatedAt = :updatedAt
        WHERE n.deviceId = :deviceId
          AND n.id IN :noteIds
        """)
    int batchUpdateArchive(
        @Param("deviceId") String deviceId,
        @Param("noteIds") Collection<String> noteIds,
        @Param("archived") boolean archived,
        @Param("updatedAt") Instant updatedAt
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Note n
        SET n.folderId = :folderId,
            n.updatedAt = :updatedAt
        WHERE n.deviceId = :deviceId
          AND n.id IN :noteIds
        """)
    int batchUpdateFolder(
        @Param("deviceId") String deviceId,
        @Param("noteIds") Collection<String> noteIds,
        @Param("folderId") String folderId,
        @Param("updatedAt") Instant updatedAt
    );

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM Note n WHERE n.deviceId = :deviceId AND n.id IN :noteIds")
    int batchDeleteByIds(@Param("deviceId") String deviceId, @Param("noteIds") Collection<String> noteIds);
}
