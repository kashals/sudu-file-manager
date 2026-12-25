package com.sudu.filemanager;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsInRelativeOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NoteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void createReadUpdateDeleteNoteLifecycle() throws Exception {
        String deviceId = "note-lifecycle-dev-01";

        MvcResult firstRes = mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "  System Spec  ",
                      "content": "Initial draft details",
                      "tags": ["Api", "api", "Backend"]
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/notes/")))
            .andExpect(jsonPath("$.title").value("System Spec"))
            .andExpect(jsonPath("$.content").value("Initial draft details"))
            .andExpect(jsonPath("$.category").value("Personal"))
            .andExpect(jsonPath("$.tags", hasSize(2)))
            .andExpect(jsonPath("$.tags[0]").value("Api"))
            .andExpect(jsonPath("$.tags[1]").value("Backend"))
            .andExpect(jsonPath("$.pinned").value(false))
            .andExpect(jsonPath("$.archived").value(false))
            .andReturn();

        String firstId = readId(firstRes);
        Thread.sleep(15);

        MvcResult secondRes = mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Pinned Checklist",
                      "content": "Verify migrations",
                      "pinned": true
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.pinned").value(true))
            .andReturn();

        String secondId = readId(secondRes);

        mockMvc.perform(get("/api/notes").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)))
            .andExpect(jsonPath("$[0].id").value(secondId))
            .andExpect(jsonPath("$[1].id").value(firstId));

        mockMvc.perform(get("/api/notes/" + firstId).header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("System Spec"));

        mockMvc.perform(put("/api/notes/" + firstId)
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Updated System Spec",
                      "content": "Finalized architecture",
                      "category": "Engineering",
                      "tags": ["Spring"],
                      "pinned": false
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("Updated System Spec"))
            .andExpect(jsonPath("$.content").value("Finalized architecture"))
            .andExpect(jsonPath("$.category").value("Engineering"))
            .andExpect(jsonPath("$.tags", hasSize(1)))
            .andExpect(jsonPath("$.tags[0]").value("Spring"));

        mockMvc.perform(delete("/api/notes/" + firstId).header("X-Device-ID", deviceId))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/notes/" + firstId).header("X-Device-ID", deviceId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void patchPinArchiveAndFolderUpdatesNoteAndFolderCounts() throws Exception {
        String deviceId = "note-patch-dev-01";
        String folderId = createFolder(deviceId, "Architecture");
        String noteId = createNote(deviceId, "API Contract", "Endpoints", false, null);

        mockMvc.perform(patch("/api/notes/" + noteId + "/folder")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"folderId\": \"" + folderId + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.folderId").value(folderId));

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].noteCount").value(1));

        mockMvc.perform(patch("/api/notes/" + noteId + "/pin")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pinned\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.pinned").value(true));

        mockMvc.perform(patch("/api/notes/" + noteId + "/archive")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"archived\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.archived").value(true))
            .andExpect(jsonPath("$.pinned").value(false));

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].noteCount").value(0));

        mockMvc.perform(patch("/api/notes/" + noteId + "/pin")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pinned\": true}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        mockMvc.perform(patch("/api/notes/" + noteId + "/archive")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"archived\": false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.archived").value(false));

        mockMvc.perform(patch("/api/notes/" + noteId + "/folder")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"folderId\": null}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.folderId").isEmpty());

        mockMvc.perform(get("/api/folders").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].noteCount").value(0));
    }

    @Test
    void filteringSearchAndSortingWithEscapedWildcards() throws Exception {
        String deviceId = "note-filter-dev-01";
        String folderId = createFolder(deviceId, "Work");

        createNoteWithCategory(deviceId, "Alpha 100% Goal", "Throughput check", "Work", false, folderId);
        createNoteWithCategory(deviceId, "Beta Draft", "Plain body", "Ideas", false, null);
        createNoteWithCategory(deviceId, "Gamma Old", "100% done", "Work", true, folderId);

        mockMvc.perform(get("/api/notes?archived=false").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/notes?archived=true").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].title").value("Gamma Old"));

        mockMvc.perform(get("/api/notes?archived=false&folderId=none").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].title").value("Beta Draft"));

        mockMvc.perform(get("/api/notes?archived=false&folderId=" + folderId).header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].title").value("Alpha 100% Goal"));

        mockMvc.perform(get("/api/notes?archived=false&category=work").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].title").value("Alpha 100% Goal"));

        mockMvc.perform(get("/api/notes").param("q", "100%").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/notes?archived=false&sort=title_asc").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[*].title", containsInRelativeOrder("Alpha 100% Goal", "Beta Draft")));

        mockMvc.perform(get("/api/notes?sort=invalid").header("X-Device-ID", deviceId))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
    }

    @Test
    void batchOperationsAreScopedToCallerDevice() throws Exception {
        String deviceA = "note-batch-a-01";
        String deviceB = "note-batch-b-01";

        String folderA = createFolder(deviceA, "Sprint");
        String noteA1 = createNote(deviceA, "A1", "One", false, null);
        String noteA2 = createNote(deviceA, "A2", "Two", false, null);
        String noteB = createNote(deviceB, "B1", "Other tenant", false, null);

        String moveBody = objectMapper.writeValueAsString(new BatchMovePayload(java.util.List.of(noteA1, noteA2, noteB), folderA));
        mockMvc.perform(post("/api/notes/batch/move")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(moveBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.affectedCount").value(2));

        String archiveBody = objectMapper.writeValueAsString(new BatchArchivePayload(java.util.List.of(noteA1, noteA2, noteB), true));
        mockMvc.perform(post("/api/notes/batch/archive")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(archiveBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.affectedCount").value(2));

        String deleteBody = objectMapper.writeValueAsString(new BatchDeletePayload(java.util.List.of(noteA1, noteA2, noteB)));
        mockMvc.perform(post("/api/notes/batch/delete")
                .header("X-Device-ID", deviceA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(deleteBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.affectedCount").value(2));

        mockMvc.perform(get("/api/notes/" + noteB).header("X-Device-ID", deviceB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.folderId").isEmpty())
            .andExpect(jsonPath("$.archived").value(false));
    }

    @Test
    void crossDeviceIsolationAndFolderOwnershipGuard() throws Exception {
        String deviceA = "note-iso-a-01";
        String deviceB = "note-iso-b-01";

        String folderA = createFolder(deviceA, "Private");
        String noteA = createNote(deviceA, "Secret Note", "Confidential", false, folderA);

        mockMvc.perform(get("/api/notes/" + noteA).header("X-Device-ID", deviceB))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        mockMvc.perform(put("/api/notes/" + noteA)
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"Hijack\", \"content\": \"x\"}"))
            .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/notes/" + noteA + "/pin")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pinned\": true}"))
            .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/notes/" + noteA + "/archive")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"archived\": true}"))
            .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/notes/" + noteA + "/folder")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"folderId\": null}"))
            .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/notes/" + noteA).header("X-Device-ID", deviceB))
            .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"Spoof\", \"folderId\": \"" + folderA + "\"}"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        String noteB = createNote(deviceB, "Own Note", "Body", false, null);
        mockMvc.perform(patch("/api/notes/" + noteB + "/folder")
                .header("X-Device-ID", deviceB)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"folderId\": \"" + folderA + "\"}"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void validationUnknownFieldsAndLiteralTextStorage() throws Exception {
        String deviceId = "note-val-dev-01";

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"   \"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"" + "a".repeat(201) + "\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"Tags\", \"tags\": [\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\",\"9\"]}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"TagLen\", \"tags\": [\"" + "x".repeat(25) + "\"]}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\": \"Ok\", \"deviceId\": \"spoofed\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));

        String scriptPayload = "<script>alert('xss')</script>";
        MvcResult created = mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreatePayload("XSS Check", scriptPayload))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.content").value(scriptPayload))
            .andReturn();

        String noteId = readId(created);
        mockMvc.perform(get("/api/notes/" + noteId).header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content").value(scriptPayload));
    }

    @Test
    void searchMatchesExtractedHtmlPlainTextAndIgnoresHtmlMarkup() throws Exception {
        String deviceId = "note-html-search-dev-01";
        String richHtml = "<p style=\"text-align: center\"><strong>Hello</strong> <em>world</em></p>"
            + "<ul data-type=\"taskList\"><li data-checked=\"true\"><p>Ship fix &amp; verify</p></li></ul>";

        String noteId = createNote(deviceId, "Release Notes", richHtml, false, null);

        mockMvc.perform(get("/api/notes").param("q", "hello world").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)))
            .andExpect(jsonPath("$[0].id").value(noteId));

        mockMvc.perform(get("/api/notes").param("q", "ship fix & verify").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)));

        for (String htmlKeyword : java.util.List.of("strong", "center", "checked", "tasklist")) {
            mockMvc.perform(get("/api/notes").param("q", htmlKeyword).header("X-Device-ID", deviceId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        }

        mockMvc.perform(put("/api/notes/" + noteId)
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(
                    new CreatePayload("Release Notes", "<p>Updated plain summary</p>")
                )))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/notes").param("q", "updated plain summary").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(get("/api/notes").param("q", "hello world").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(0)));
    }

    private String createFolder(String deviceId, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/folders")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"" + name + "\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        return readId(result);
    }

    private String createNote(String deviceId, String title, String content, boolean archived, String folderId) throws Exception {
        return createNoteWithCategory(deviceId, title, content, "Personal", archived, folderId);
    }

    private String createNoteWithCategory(
        String deviceId,
        String title,
        String content,
        String category,
        boolean archived,
        String folderId
    ) throws Exception {
        String body = objectMapper.writeValueAsString(
            new NoteSeedPayload(title, content, category, archived, folderId)
        );
        MvcResult result = mockMvc.perform(post("/api/notes")
                .header("X-Device-ID", deviceId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isCreated())
            .andReturn();
        return readId(result);
    }

    private String readId(MvcResult result) throws Exception {
        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        return node.get("id").asText();
    }

    private record CreatePayload(String title, String content) {
    }

    private record NoteSeedPayload(String title, String content, String category, boolean archived, String folderId) {
    }

    private record BatchMovePayload(java.util.List<String> noteIds, String folderId) {
    }

    private record BatchArchivePayload(java.util.List<String> noteIds, boolean archived) {
    }

    private record BatchDeletePayload(java.util.List<String> noteIds) {
    }
}
