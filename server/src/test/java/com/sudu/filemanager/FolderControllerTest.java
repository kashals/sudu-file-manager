package com.sudu.filemanager;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FolderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void createListUpdateDeleteFolderLifecycle() throws Exception {
        String deviceId = "folder-lifecycle-dev-01";

        MvcResult createFirst = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "  Architecture  ", "color": "#10B981" }
                    """))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/folders/")))
            .andExpect(jsonPath("$.name").value("Architecture"))
            .andExpect(jsonPath("$.color").value("#10b981"))
            .andExpect(jsonPath("$.noteCount").value(0))
            .andReturn();

        JsonNode firstJson = objectMapper.readTree(createFirst.getResponse().getContentAsString());
        String firstId = firstJson.get("id").asText();

        Thread.sleep(15);

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Scratchpad" }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.color").value("#10b981"));

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[0].name").value("Architecture"))
            .andExpect(jsonPath("$[1].name").value("Scratchpad"));

        mockMvc.perform(put("/api/folders/" + firstId)
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Backend", "color": "#3B82F6" }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(firstId))
            .andExpect(jsonPath("$.name").value("Backend"))
            .andExpect(jsonPath("$.color").value("#3b82f6"));

        mockMvc.perform(delete("/api/folders/" + firstId).header("X-Device-ID", deviceId))
            .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/folders/" + firstId).header("X-Device-ID", deviceId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void duplicateFolderNameRejectedCaseInsensitivePerDevice() throws Exception {
        String deviceA = "folder-dup-device-a-01";
        String deviceB = "folder-dup-device-b-01";

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Work" }
                    """))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "work" }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("CONFLICT"));

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Work" }
                    """))
            .andExpect(status().isCreated());

        MvcResult personalRes = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Personal" }
                    """))
            .andExpect(status().isCreated())
            .andReturn();

        String personalId = objectMapper.readTree(personalRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(put("/api/folders/" + personalId)
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "WORK" }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    void validationAndUnknownPropertiesRejectedWith400() throws Exception {
        String deviceId = "folder-val-device-01";

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "" }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        String tooLongName = "a".repeat(41);
        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"" + tooLongName + "\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Design", "color": "blue" }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Ok", "deviceId": "spoofed" }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));

        MvcResult created = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Valid" }
                    """))
            .andExpect(status().isCreated())
            .andReturn();

        String folderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(put("/api/folders/" + folderId)
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        mockMvc.perform(put("/api/folders/" + folderId)
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "   " }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
    }

    @Test
    void crossDeviceIsolationBlocksAccessAndMutations() throws Exception {
        String deviceA = "folder-iso-device-a-01";
        String deviceB = "folder-iso-device-b-01";

        MvcResult created = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Private" }
                    """))
            .andExpect(status().isCreated())
            .andReturn();

        String folderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(put("/api/folders/" + folderId)
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Hijacked" }
                    """))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        mockMvc.perform(delete("/api/folders/" + folderId).header("X-Device-ID", deviceB))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].name").value("Private"));
    }

    @Test
    void folderNoteCountsExcludeArchivedAndDeleteSafelyUnassignsNotes() throws Exception {
        String deviceC = "folder-count-device-c-01";

        MvcResult created = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceC)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Engineering" }
                    """))
            .andExpect(status().isCreated())
            .andReturn();

        String folderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        String activeNoteId = UUID.randomUUID().toString();
        String archivedNoteId = UUID.randomUUID().toString();

        jdbcTemplate.update(
            "INSERT INTO notes (id, device_id, folder_id, title, content, is_archived) VALUES (?, ?, ?, ?, ?, FALSE)",
            activeNoteId, deviceC, folderId, "Active Spec", "Body"
        );
        jdbcTemplate.update(
            "INSERT INTO notes (id, device_id, folder_id, title, content, is_archived) VALUES (?, ?, ?, ?, ?, TRUE)",
            archivedNoteId, deviceC, folderId, "Old Spec", "Archive body"
        );

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceC))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].noteCount").value(1));

        mockMvc.perform(put("/api/folders/" + folderId)
                .header("X-Device-ID", deviceC)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    { "name": "Core Engineering" }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Core Engineering"))
            .andExpect(jsonPath("$.noteCount").value(1));

        mockMvc.perform(delete("/api/folders/" + folderId).header("X-Device-ID", deviceC))
            .andExpect(status().isNoContent());

        List<String> folderIds = jdbcTemplate.query(
            "SELECT folder_id FROM notes WHERE device_id = ? ORDER BY title",
            (rs, rowNum) -> rs.getString("folder_id"),
            deviceC
        );

        assertThat(folderIds).hasSize(2);
        assertThat(folderIds).containsOnlyNulls();
    }
}
