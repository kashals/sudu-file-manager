# SUDU File Management System (v2) - Implementation Plan

> Detailed architecture and module breakdown for building `sudu-file-manager` in Java 21 / Spring Boot 3.3.4, MySQL 8 (plus H2 test/local profile), Vue 3 (pure ES6+ JavaScript), Tailwind CSS v4, and Docker Compose.

**Spec**: `docs/superpowers/specs/2026-12-24-sudu-file-manager-design.md`

## Implementation Sequence

1. **Step 1: Repository & Docs**
   - Initialize git repository on `main`, add `.gitignore`, and record the design spec and implementation plan.
2. **Step 2: Spring Boot Foundation, Schema & Security Layer (`server/`)**
   - Configure `pom.xml` (Spring Boot 3.3.4, JPA, Validation, Flyway + `flyway-mysql`, MySQL Connector/J, H2, Springdoc OpenAPI, Actuator).
   - Add `application.yml`, `application-h2.yml`, `application-test.yml`, and Flyway migration `V1__init_schema.sql`.
   - Implement `common/` exceptions + `GlobalExceptionHandler` + `StringListJsonConverter`, `security/` (`DeviceIdResolver`, `PayloadSizeLimitFilter`, `RateLimitFilter`, `SecurityHeadersFilter`), `config/` (`CorsConfig`, `OpenApiConfig`, `RateLimitProperties`, `WebFilterConfig`), and `health/HealthController`.
3. **Step 3: Folder & Note Domains + JUnit Integration Tests (`server/`)**
   - Implement `Folder`, `FolderRepository` (aggregate JPQL note counts), `FolderService`, `FolderController`, and DTOs.
   - Implement `Note`, `NoteRepository` (device-scoped atomic batch updates), `NoteService`, `NoteController`, and DTOs.
   - Add MockMvc integration tests covering Folder CRUD, Note CRUD + filtering + batch operations, cross-device isolation + payload limits + unknown fields + security headers + XSS safe storage, and rate-limiting (`429` + `Retry-After`).
   - Verify with `mvn test` and `mvn package -DskipTests`.
4. **Step 4: Vue 3 Pure JavaScript Workspace UI + Vitest Suite (`client/`)**
   - Configure Vite, Tailwind CSS v4, Vitest, and `index.html`.
   - Implement dark/light semantic tokens and accessibility rules in `src/styles/main.css`.
   - Implement native `fetch` `apiClient.js`, domain API modules, utilities (`formatters.js`, `validation.js`), and composables (`useNotes`, `useFolders`, `useNoteFilters`, `useSelection`, `useTheme`, `useToast`, `useKeyboardShortcuts`).
   - Build modular components (`AppHeader`, `FolderSidebar`, `WorkspaceToolbar`, `BatchActionBar`, `NoteCard`, `NoteList`, lazy-loaded `NoteEditorModal`, `ConfirmModal`, `FolderModal`, `MoveFolderModal`, `ShortcutsModal`).
   - Write and verify Vitest unit/component specs and `npm run build`.
5. **Step 5: Containerization & Documentation**
   - Add multi-stage Dockerfiles (`server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`) and root `docker-compose.yml`.
   - Validate Compose config via `docker compose config`.
   - Write comprehensive `README.md` with setup steps, security/performance architecture, API reference, and 3 authentic Development Process AI log entries.
6. **Step 6: Live Runtime Verification & `antislop` Delivery Gate**
   - Boot Spring Boot (`h2` profile) and Vite dev server locally, run end-to-end interactive and responsive checks across desktop and mobile in both Dark and Light themes via browser automation, verify zero console/network errors, fix any issues found, and verify clean git status.
