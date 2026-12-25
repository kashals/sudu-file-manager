# SuDu File Manager

A full-stack note and folder management app built with Vue 3, Spring Boot, and MySQL/H2 for the SuDu AI Full-Stack Web Developer pre-task.

**Live App:** https://sudu-file-manager.vercel.app
**API Swagger Docs:** https://sudu-file-manager-api.onrender.com/swagger-ui.html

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

I used AI selectively for UI layout drafts, utility boilerplate, and checking edge cases, while designing the architecture and testing the behavior myself.

### 1. Responsive List Layout & Drag Preview Styling

- **Prompt:** "Give me a compact Tailwind CSS grid layout for a desktop note list row that collapses cleanly on mobile, plus a lightweight drag ghost element."
- **AI Output:** Suggested a multi-column flex layout with extra decorative borders and a drag check that fell back to `text/plain`.
- **What I Changed & Verified:** Switched desktop rows to a fixed 6-column CSS grid so columns line up evenly across notes, removed the extra container borders, and limited drag detection to a custom MIME type so dragging highlighted text does not trigger folder highlights. Verified across desktop and mobile viewports plus unit tests.
- **Why:** Flex columns shifted horizontally depending on folder name length, and matching `text/plain` caused false drop highlights during normal text selection.

### 2. Handling Overlapping Autosaves

- **Prompt:** "What are common edge cases with a debounced autosave timer in Vue when a new note has to be created on the first save?"
- **AI Output:** Suggested a basic `setTimeout` debounce with a counter to ignore stale status updates.
- **What I Changed & Verified:** Built a small save queue so a second edit waits for an in-flight request before firing, and added a session check when closing or switching notes. Tested slow overlapping saves and cancelled timers with Vitest fake timers.
- **Why:** A plain debounce can still send duplicate create requests on slow connections or update state on the wrong note if you switch notes mid-request.

### 3. Plain-Text Search on Rich-Text Notes

- **Prompt:** "Write a small Java utility to strip TipTap HTML tags and decode common entities into plain text for search indexing."
- **AI Output:** Returned a basic tag-stripping regex that replaced tags with empty strings and decoded `&amp;` first.
- **What I Changed & Verified:** Replaced block-closing tags with spaces so adjacent paragraphs do not merge into one word, moved `&amp;` decoding to the end to avoid double-decoding, stored the extracted text in a `content_text` column via Flyway, and added MockMvc search tests for formatted phrases and HTML tag keywords.
- **Why:** Searching directly against raw HTML matched formatting tags like `strong` or `center` and failed when a search phrase crossed bold or italic spans.
