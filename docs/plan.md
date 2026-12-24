# Component-by-Component Implementation Plan

Build cadence: each milestone is implemented, tested, verified cleanly, and committed separately before advancing.

- **Phase 1: Environment & Baseline Setup**
  - Initialize Git repository (`main`), `.gitignore`, `docs/design.md`, and `docs/plan.md`.
  - Scaffold Spring Boot 3.3.4 (Java 21) backend with MySQL 8 + H2 test/dev profiles, Flyway `V1__init_schema.sql`, security filter chain (`CorsFilter`, `SecurityHeadersFilter`, `PayloadSizeLimitFilter`, `RateLimitFilter`, `DeviceIdFilter`), global error handling, `/api/health`, and MockMvc tests.
  - Scaffold Vue 3 (pure ES6+ JavaScript) frontend with Vite, Tailwind CSS v4 semantic design tokens, Axios API client with `X-Device-ID` + error normalization, Vitest unit tests, and initial shell.
  - Add `Dockerfile`s, `nginx.conf`, `docker-compose.yml`, and root `README.md`.

- **Component 1: Backend Folders API**
  - `Folder` JPA entity, `FolderRepository` with aggregate note-count JPQL projection scoped by `device_id`, DTOs (`FolderResponse`, `CreateFolderRequest`, `UpdateFolderRequest`), `FolderService`, `FolderController`, and unit + MockMvc integration tests (CRUD, validation, device isolation).

- **Component 2: Backend Notes API**
  - `Note` JPA entity, `NoteRepository` with indexed sorting/filtering scoped by `device_id`, DTOs (`NoteResponse`, `CreateNoteRequest`, `UpdateNoteRequest`, batch endpoints), `NoteService` (verifying `folderId` ownership within the same `device_id` to prevent cross-tenant linking), `NoteController`, and full test coverage.

- **Component 3: Frontend App Shell, Theme, Toasts & ConfirmModal**
  - `useTheme` (dark/light toggle + persistence), `useToast` (accessible live notifications), shared `ConfirmModal` (focus trap, Escape close, 44px touch targets), responsive shell header with live sync state and shortcut trigger.

- **Component 4: Frontend Folder Sidebar & Folder Modal**
  - `useFolders` composable, `FolderSidebar.vue`, `FolderItem.vue` (drop target + note count), `FolderModal.vue` (create/rename/color picker), mobile slide-over drawer.

- **Component 5: Frontend Note Workspace, Search, Filters & Batch Actions**
  - `useNotes` and `useFilters` composables, `NoteList.vue`, `NoteCard.vue` (grid/list layouts, pin/archive/delete triggers, drag support), search bar (debounced + shortcuts), `FilterPopover.vue`, `DateFilterPopover.vue`, batch action bar, empty/loading/error states.

- **Component 6: Frontend Note Editor & Autosave**
  - `NoteFormModal.vue`, category selector, tag manager, pin toggle, debounced `useAutoSave`, dirty-state discard prompt, keyboard shortcuts (`Ctrl/Cmd+S`, `Esc`).

- **Component 7: Final Polish, Full E2E Audit, Docker & Deployment**
  - Cross-browser/mobile accessibility & `antislop` verification, Swagger/OpenAPI check, `docker-compose` verification, final `README.md` with 3-example AI Development Process log, and live cloud deployment.
