# Design Specification: SUDU File Management System

## 1. Overview & Preferred Stack

A full-stack workspace and note management application built for the SUDU.AI Full-Stack Web Developer pre-task.

- **Frontend (`/client`):** Vue 3 (`<script setup>`, pure ES6+ JavaScript), Vite, Tailwind CSS v4, `lucide-vue-next`, Axios
- **Backend (`/server`):** Java 21, Spring Boot 3.3.4 (Maven), Spring Data JPA, Jakarta Bean Validation, Flyway, Springdoc OpenAPI
- **Database:** MySQL 8 (primary in production and Docker Compose), H2 (`MODE=MySQL`) profile for tests and Docker-free local development
- **Orchestration:** Multi-stage Dockerfiles (`nginx:1.27-alpine` + `eclipse-temurin:21-jre-alpine`) and `docker-compose.yml`

## 2. Scope (Approach A: Focused Workspace)

- Full Note CRUD (Create, Read, Update, Delete with confirmation modal)
- Folder sidebar with custom colors, drag-and-drop assignment, note counts, and 1-step deletion options (`unassign`, `archive`, or `delete` active notes while preserving archived notes, scoped by device workspace)
- Organization tools: categories, tags, pinning, archiving, plain-text search across rich-text HTML notes, category/tag/date filter popovers, grid/list view toggle, and client-side pagination (12 notes per page)
- Batch operations (select multiple, move, archive/restore, delete)
- Full-screen distraction-free TipTap rich-text document editor with formatting toolbar, Properties drawer, system-style first-line auto-titling, toggleable autosave, dirty-state close guard, and keyboard shortcuts (`Ctrl/Cmd+K`, `/`, `Alt+N`, `Ctrl/Cmd+S`, `Esc`, `?`)
- Touch-first mobile controls including card long-press action sheets (with accessible button and desktop context-menu fallbacks) and bottom-right floating creation trigger
- Dark and light SUDU emerald themes with instant switching and persistent storage
- `X-Device-ID` multi-tenant workspace isolation without requiring user accounts
- Excludes PIN locking and security-question recovery (out of prompt scope)

## 3. UI & Design Direction (`antislop` + `interface-design`)

Reading this as: personal note and file management workbench for developers and knowledge workers, in a calm SUDU emerald-accented studio style, dial ENERGY 1 / RHYTHM 2 / MOTION 2.

### Visual Rationales

- **Color Palette:** Deep zinc-charcoal (`#0b0c0e`) dark mode and crisp studio slate-tint (`#f3f5f4`) light mode, paired with SUDU emerald (`#10b981` dark / `#047857` light) so primary interactive affordances pass WCAG AA (>= 4.5:1) contrast while remaining calm for sustained reading and writing.
- **Typography:** `Plus Jakarta Sans` for UI copy and note headings paired with `IBM Plex Mono` for tabular note IDs, counts, and timestamps, giving structural legibility without generic terminal clutter.
- **Radius Scale:** Deliberate three-tier scale (`6px` controls, `10px` cards, `14px` modals) rather than uniform pill styling.
- **Depth Strategy:** Subtle translucent borders paired with single-ring dark elevation (`box-shadow`) and soft layered elevation on light surfaces; never mixing heavy drop shadows with thick borders.
- **Iconography:** Single library (`lucide-vue-next`) using purposeful semantic icons only.
- **XSS Prevention:** TipTap ProseMirror schema-backed editor and plain-text card preview extraction avoid `v-html` injection surfaces entirely.

### Shneiderman's 8 Golden Rules Alignment

1. **Strive for consistency:** Shared semantic CSS tokens, unified spacing grid, and standard button/modal primitives across every view.
2. **Seek universal usability:** Keyboard navigation (`Tab`, `Esc`, shortcuts), 44px minimum mobile tap targets, visible `:focus-visible` rings, `prefers-reduced-motion` support, and clear ARIA labels.
3. **Offer informative feedback:** Loading skeletons, live backend status indicators, toast notifications, and inline validation feedback.
4. **Design dialogs to yield closure:** Explicit Save/Cancel actions, autosave status indicators, and clear modal workflows.
5. **Prevent errors:** Input length limits, immediate field validation, and dirty-state close confirmation prompts.
6. **Permit easy reversal of actions:** Non-destructive Archive + Restore workflow, dirty-form discard guard, and explicit delete confirmation prompts before permanent removal.
7. **Keep users in control:** Deterministic layout views (grid/list), `X-Device-ID` workspace isolation, no unexpected redirects or timers.
8. **Reduce short-term memory load:** Persistent breadcrumbs, active filter chips, visible counts per folder/archive, and clear shortcut cheatsheet.

## 4. Backend Security Architecture

- **OWASP API1 (Tenant Isolation):** `DeviceIdFilter` validates `X-Device-ID` against `^[a-zA-Z0-9_-]{8,64}$` (defaulting safely to `default-workspace` when absent) and rejects malformed headers with `400`. Every database query and mutation scopes strictly by `device_id`.
- **OWASP API3 (Strict Binding):** Jackson `fail-on-unknown-properties: true` plus Jakarta Bean Validation (`@Valid`) DTOs block mass assignment and unexpected JSON fields.
- **Payload Boundedness:** `PayloadSizeLimitFilter` enforces a strict `1MB` (`1048576` bytes) cap on both `Content-Length` headers and chunked streaming bodies, failing fast with `413 PAYLOAD_TOO_LARGE`.
- **Abuse Control:** `RateLimitFilter` enforces bounded per-IP and per-device sliding window quotas with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` headers (`429 RATE_LIMIT_EXCEEDED`), capping tracked buckets (`10000`) to prevent memory exhaustion.
- **Headers & CORS:** `SecurityHeadersFilter` attaches `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, and `Cache-Control: no-store` on `/api/**`. `CorsFilter` runs at highest precedence so allowlisted origins receive CORS headers even on `400`/`413`/`429` rejections.
- **Safe Errors & SQL Injection Prevention:** `GlobalExceptionHandler` strips internal class names and stack traces (`include-stacktrace: never`), returning normalized `ApiErrorResponse` records. Repositories exclusively use parameterized Spring Data JPA / JPQL.

## 5. Performance Architecture

- **Database Indexes:** Composite Flyway SQL indexes on `(device_id, created_at)` for folders and `(device_id, is_archived, is_pinned, updated_at)` and `(device_id, folder_id)` for notes.
- **Query Discipline:** `spring.jpa.open-in-view: false`, single aggregate JPQL queries for folder counts (zero N+1 queries), and tuned HikariCP pool bounds (`maximum-pool-size: 10`, `minimum-idle: 2`).
- **Transport & Static Caching:** Spring Boot Gzip compression enabled for responses >= 1KB; Nginx compresses assets and serves `/assets/` with immutable cache headers.
- **Frontend Responsiveness:** 250ms debounced search, deterministic Vue `<TransitionGroup>` context keys, and clean reactive state composables without monolithic components.
