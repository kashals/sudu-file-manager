# SUDU File Management System

Full-stack text note and folder workspace built for the SuDu AI Intern Full-Stack Web Developer pre-task.

## Tech Stack

- **Frontend (`/client`):** Vue 3 (pure ES6+ JavaScript, Composition API), Vite, Tailwind CSS v4, `lucide-vue-next`, Axios
- **Backend (`/server`):** Java 21, Spring Boot 3.3.4 (Maven), Spring Data JPA, Jakarta Bean Validation, Flyway, Springdoc OpenAPI
- **Database:** MySQL 8 (primary runtime and Docker Compose) with an `h2` Spring profile (`MODE=MySQL`) for tests and Docker-free local development
- **Containers:** Multi-stage Dockerfiles (`nginx:1.27-alpine` + `eclipse-temurin:21-jre-alpine`) and `docker-compose.yml`

## Security & Performance Baseline

- **Tenant Workspace Scoping (`X-Device-ID`):** `DeviceIdFilter` validates workspace IDs (`^[a-zA-Z0-9_-]{8,64}$`) and rejects invalid headers with `400 INVALID_DEVICE_ID`.
- **Strict Payload Boundaries:** Jackson `fail-on-unknown-properties: true`, Jakarta Bean Validation DTOs, and `PayloadSizeLimitFilter` (`1MB` cap on `Content-Length` and chunked bodies returning `413 PAYLOAD_TOO_LARGE`).
- **Rate Limiting & Headers:** Bounded per-IP/device `RateLimitFilter` returning `429 RATE_LIMIT_EXCEEDED` + `Retry-After`, security response headers (`nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, `no-store` on `/api/**`), and highest-precedence CORS filtering.
- **Database & Transport Tuning:** Flyway SQL migrations with composite workspace indexes, `open-in-view: false`, HikariCP pooling, Gzip response compression, and Nginx immutable asset caching.

## Running Locally

### 1. Backend with H2 (No Docker Required)

```bash
cd server
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```

API runs on `http://localhost:8080`. OpenAPI UI is served at `http://localhost:8080/swagger-ui.html`.

### 2. Backend with Local MySQL 8

Ensure MySQL 8 is running on `localhost:3306` with user `sudu` (or set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`):

```bash
cd server
mvn spring-boot:run
```

### 3. Frontend Dev Server

```bash
cd client
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` to `http://localhost:8080`.

### 4. Full Stack via Docker Compose

```bash
docker compose up --build
```

- Frontend: `http://localhost`
- Backend API: `http://localhost:8080/api`

## Verification Commands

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

### Implemented Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and timestamp check |
| `GET` | `/actuator/health` | Spring Actuator readiness probe |
| `GET` | `/swagger-ui.html` | Interactive OpenAPI documentation |
| `GET` | `/api/folders` | List workspace folders with active note counts |
| `POST` | `/api/folders` | Create folder (`name`, optional hex `color`) |
| `PUT` | `/api/folders/{id}` | Rename folder or update hex color |
| `DELETE` | `/api/folders/{id}` | Delete folder and unassign its notes safely |
| `GET` | `/api/notes` | List notes with optional `archived`, `folderId`, `category`, `q`, `sort` |
| `GET` | `/api/notes/{id}` | Fetch a single workspace note |
| `POST` | `/api/notes` | Create note (`title`, `content`, `category`, `tags`, `pinned`, `archived`, `folderId`) |
| `PUT` | `/api/notes/{id}` | Update an existing note |
| `PATCH` | `/api/notes/{id}/pin` | Pin or unpin an active note |
| `PATCH` | `/api/notes/{id}/archive` | Archive or restore a note |
| `PATCH` | `/api/notes/{id}/folder` | Move a note to a folder or unassign (`null`) |
| `DELETE` | `/api/notes/{id}` | Permanently delete a note |
| `POST` | `/api/notes/batch/archive` | Batch archive or restore multiple notes |
| `POST` | `/api/notes/batch/move` | Batch move notes to a folder or unassign |
| `POST` | `/api/notes/batch/delete` | Permanently delete multiple notes |

## Development Process (AI Usage Log)

Documented incrementally across components as architecture and code changes are finalized (prompt, output, modification/verification, and engineering rationale).
