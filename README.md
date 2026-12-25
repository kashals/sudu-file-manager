# SuDu File Manager

A full-stack note and folder management app built with Vue 3, Spring Boot, and MySQL/H2 for the SuDu AI Full-Stack Web Developer pre-task.

**Live Demo:** Pending deployment (will update once hosted)

## Features

- **Notes CRUD:** Create, read, update, archive, restore, and delete notes with confirmation modals.
- **Rich-Text Editor:** Formatting toolbar (bold, italic, underline, headings, alignment, lists, task checklists, blockquote), first-line auto-titling, debounced autosave, and local draft fallback.
- **Folders & Organization:** Custom-colored folders, drag-and-drop note assignment, 1-step folder deletion choices (unassign, archive, or delete active notes while keeping archived notes safe), categories, tags, and pinned notes.
- **Search, Filter & Views:** Plain-text search across formatted notes, category and date filters, sorting, grid/list layout toggle, batch multi-select actions, and pagination (12 notes per page).
- **Responsive & Accessible UI:** Desktop sidebar and keyboard shortcuts alongside mobile touch controls (long-press action menu, full-screen panels), plus dark and light themes.

## Tech Stack

- **Frontend (`/client`):** Vue 3 (JavaScript), Vite, Tailwind CSS v4, TipTap, Axios, Vitest
- **Backend (`/server`):** Java 21, Spring Boot 3.3, Spring Data JPA, Flyway
- **Database:** MySQL 8 (default runtime and Docker Compose) and H2 (`h2` profile for quick local startup and tests)

## Running Locally

### Option 1: Docker Compose (Recommended)

Requires Docker Desktop / Docker Engine:

```bash
docker compose up --build
```

- Frontend: `http://localhost`
- Backend API: `http://localhost:8080/api`

### Option 2: Run Manually

**1. Backend (H2 quick start, no database install required)**

```bash
cd server
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```

API runs on `http://localhost:8080`. Swagger UI is available at `http://localhost:8080/swagger-ui.html`.

To run against a local MySQL 8 instance instead (`sudu` / `sudu_dev_pass` or custom env vars `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`):

```bash
cd server
mvn spring-boot:run
```

**2. Frontend Dev Server**

```bash
cd client
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:8080`.

## Deployment Configuration

If deploying the frontend and backend separately (for example, Vercel + Render/Railway):

- **Backend environment variables:**
  - `PORT` (defaults to `8080`)
  - `SPRING_PROFILES_ACTIVE=h2` for simple single-service H2 storage, or leave unset and configure `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` for MySQL 8
  - `CORS_ALLOWED_ORIGINS` set to your deployed frontend origin (comma-separated)
- **Frontend build environment variable:**
  - `VITE_API_BASE_URL` set to your deployed backend API URL (e.g., `https://your-backend.onrender.com/api`); defaults to `/api` for Vite/Nginx proxying

## Running Tests

```bash
# Backend unit and MockMvc integration tests
cd server
mvn test

# Frontend unit tests, linter, and production build
cd client
npm run test
npm run lint
npm run build
```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/folders` | List folders with active note counts |
| `POST` | `/api/folders` | Create a folder (`name`, optional hex `color`) |
| `PUT` | `/api/folders/{id}` | Rename or update folder color |
| `DELETE` | `/api/folders/{id}?noteAction=unassign\|archive\|delete` | Delete a folder and handle active notes safely |
| `GET` | `/api/notes` | List notes (`archived`, `folderId`, `category`, `q`, `sort`) |
| `GET` | `/api/notes/{id}` | Get a single note |
| `POST` | `/api/notes` | Create a note |
| `PUT` | `/api/notes/{id}` | Update a note |
| `PATCH` | `/api/notes/{id}/pin` | Pin or unpin an active note |
| `PATCH` | `/api/notes/{id}/archive` | Archive or restore a note |
| `PATCH` | `/api/notes/{id}/folder` | Move a note to a folder or unassign |
| `DELETE` | `/api/notes/{id}` | Permanently delete a note |
| `POST` | `/api/notes/batch/archive` | Batch archive or restore notes |
| `POST` | `/api/notes/batch/move` | Batch move notes to a folder |
| `POST` | `/api/notes/batch/delete` | Batch delete notes |

## Development Process

Here are three examples of how I used AI during development, along with what I changed and why:

### 1. Note Cards, List View, and Drag-and-Drop Preview

- **Prompt:** "Create a responsive Vue note card component with a 6-column desktop list layout, preset colored tags, and a compact drag preview thumbnail when dragging single or multiple selected notes onto folders."
- **AI Output:** Generated grid cards with separate `<button>` elements for the title and body preview, and a drag-over check in `isNoteDragEvent` that accepted both a custom MIME type and `text/plain`.
- **How I Modified / Verified It:** Merged the grid card title and body into a single `<button>` (matching list view), wired desktop vs. mobile selection labels through a shared `useIsDesktop.js` composable, restricted `isNoteDragEvent` in `dragPreview.js` to `application/x-sudu-notes`, and added a global `dragend` cleanup listener in `useNoteDropTarget.js` backed by Vitest tests (`dragPreview.test.js`, `useNoteDropTarget.test.js`).
- **Why:** Separate buttons created duplicate tab stops per card on keyboard navigation, and accepting `text/plain` caused ordinary highlighted text drags across the sidebar to falsely highlight folders as drop targets.

### 2. Serialized Debounced Autosave in the Rich-Text Editor

- **Prompt:** "Build a debounced autosave composable for a TipTap rich-text editor modal that creates a new note automatically on first edit and supports an explicit Save and close button."
- **AI Output:** Generated a timeout-based `schedule()` helper that tracked a sequence counter for UI status updates, while allowing new debounced saves to start even if an earlier save request had not finished yet.
- **How I Modified / Verified It:** Reworked `createAutoSave` in `useAutoSave.js` to track in-flight saves (`inFlightPromise`), queue pending updates until the active request finishes, and expose `waitForIdle()`. Added session ID checks (`editorSessionId`) inside `NoteEditorOverlay.vue` so responses arriving after closing or switching notes are ignored, and added concurrency tests in `useAutoSave.test.js`.
- **Why:** Without request serialization and session checks, slow network responses could send duplicate `POST` create requests or overwrite a newly opened note with metadata from the previous one.

### 3. Safe 1-Step Folder Deletion and Rich-Text Search

- **Prompt:** "Update the Spring Boot folder deletion endpoint to support `noteAction` (`unassign`, `archive`, or `delete`), and make note search work cleanly when `content` stores TipTap HTML."
- **AI Output:** Generated folder delete queries filtering only by `folder_id` and `device_id`, and kept the existing `LIKE` search directly on the raw HTML `content` column.
- **How I Modified / Verified It:** Restricted `deleteActiveNotesInFolder` and `archiveActiveNotesInFolder` in `FolderRepository.java` to `is_archived = FALSE` while clearing `folder_id = NULL` on archived notes without changing their timestamps. Added Flyway migration `V2__add_note_content_text.sql` and `HtmlPlainTextExtractor.java` so `Note.java` stores extracted plain text in `content_text` for search, then added integration tests in `FolderControllerTest.java` and `NoteControllerTest.java`.
- **Why:** Deleting an active folder should not wipe hidden archived notes inside it, and searching for words like `"strong"` or `"center"` should match visible note text rather than HTML formatting tags.
