# SUDU File Management System (v2) - Design Specification

Date: 2026-12-24
Scope: Approach A (Focused Workspace v2)

## 1. Purpose and Context
A full-stack text-based note and file management system built for the SuDu AI Intern Full-Stack Web Developer pre-task. The architecture prioritizes SuDu AI's preferred technology stack, strict API boundary security, predictable client/server performance, and clean workspace ergonomics.

## 2. Stack and Environment
- **Frontend (`/client`)**: Vue 3 (pure ES6+ JavaScript, `<script setup>`, Composition API), Vite, Tailwind CSS v4, `lucide-vue-next`, native `fetch` with `AbortController`.
- **Backend (`/server`)**: Java 21, Spring Boot 3.3.4 (Maven), Spring Web, Spring Data JPA, Jakarta Bean Validation, Flyway migrations, Springdoc OpenAPI UI.
- **Database**: MySQL 8 (primary runtime and Docker Compose), plus an `h2` Spring profile (`MODE=MySQL`) for quick local verification and deterministic JUnit integration tests without requiring Docker.
- **Containerization**: Multi-stage Dockerfiles (`server` on Temurin 21 JRE Alpine as non-root; `client` on Nginx 1.27 Alpine with `/api/` reverse proxy and gzip) and `docker-compose.yml`.

## 3. UI Direction (`antislop` + `interface-design`)
- **Design Read**: Workspace note and file management tool for developers and students, in an archival-workbench dark/light style anchored to SuDu emerald, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.
- **Typography**: `Plus Jakarta Sans` (UI headings and body, `-0.02em` heading tracking) and `JetBrains Mono` (folio indices `#001`, tabular counts, keyboard hints).
- **Theme System**: Dark mode default with a full working Light mode toggle; all foreground/background combinations meet WCAG AA contrast (>= 4.5:1 for normal text).
- **Interaction and Accessibility**:
  - Native `<button>` and `<a href>` semantics, `:focus-visible` outlines, 44px mobile touch targets, Escape-to-close on all modals and popovers, and `prefers-reduced-motion` support.
  - Explicit **Loading** (skeleton cards), **Error** (actionable retry panel), and **Empty** (contextual guidance and action CTA) states.
  - Zero `v-html`: note content is stored and edited as plain text / Markdown and rendered strictly as escaped text to eliminate stored XSS.

## 4. Domain Model and Data Integrity
Workspace isolation uses a validated `X-Device-ID` request header (`^[A-Za-z0-9_-]{8,64}$`), defaulting to `"default-workspace"` when omitted so single-session demos work while deployed multi-user browsers stay isolated.

### Folders (`folders`)
- `id` (UUID, PK), `device_id`, `name` (max 40 chars, unique case-insensitively per device), `color` (`#RRGGBB`), `created_at`, `updated_at`.
- Deleting a folder explicitly unassigns its non-deleted notes (`folder_id = NULL`) inside the transaction so notes return cleanly to All Notes.

### Notes (`notes`)
- `id` (UUID, PK), `device_id`, `title` (required, 1..200 chars), `content` (TEXT, max 20,000 chars), `category` (max 40 chars, default `"Personal"`), `tags` (JSON array string, max 8 normalized tags of max 24 chars each), `is_pinned` (boolean), `is_archived` (boolean), `folder_id` (nullable FK to `folders.id ON DELETE SET NULL`), `created_at`, `updated_at`.
- Cross-device ownership guard: every single-item and batch query/mutation scopes strictly to `device_id`, and assigning a `folderId` verifies that folder belongs to the caller's `device_id`.

## 5. Security and Performance Requirements
- **Boundary validation**: Jakarta Bean Validation on all DTOs (`@NotBlank`, `@Size`, `@Pattern`), `spring.jackson.deserialization.fail-on-unknown-properties=true` (rejecting unknown JSON fields with `400`), custom `PayloadSizeLimitFilter` rejecting payloads > 128 KB with `413` before deserialization, and strict `X-Device-ID` format checks.
- **Rate limiting & headers**: `RateLimitFilter` implementing a bounded per-client token bucket returning `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `429 Too Many Requests` + `Retry-After`; `SecurityHeadersFilter` adding `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `/api/**` `Cache-Control: no-cache`; explicit CORS origin allowlist.
- **Safe errors**: `@RestControllerAdvice` (`GlobalExceptionHandler`) normalizing validation/domain errors into structured JSON without stack traces or internal exception details.
- **Performance**: `spring.jpa.open-in-view=false`, `ddl-auto=validate`, HikariCP pooling, Gzip response compression, `ShallowEtagHeaderFilter` on GET collections, single-query JPQL aggregate for folders + active note counts (no N+1), composite database indexes matching workspace queries, lazy-loaded frontend modals (`defineAsyncComponent`), optimistic updates with rollback, and 200ms debounced filtering.

## 6. REST API Contract
- `GET /api/health`
- `GET /api/folders`, `POST /api/folders`, `PUT /api/folders/{id}`, `DELETE /api/folders/{id}`
- `GET /api/notes` (supports optional `folderId`, `archived`, `category`, `tag`, `q`, `sort`), `GET /api/notes/{id}`, `POST /api/notes`, `PUT /api/notes/{id}`, `PATCH /api/notes/{id}/pin`, `PATCH /api/notes/{id}/archive`, `DELETE /api/notes/{id}`
- `POST /api/notes/batch/archive`, `POST /api/notes/batch/move`, `POST /api/notes/batch/delete`
- OpenAPI docs exposed at `/v3/api-docs` and `/swagger-ui.html`.
