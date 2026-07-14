# Blog Management System

FastAPI backend project for a blogging platform with JWT authentication, role-based authorization, Redis cache-aside caching, structured logging, a monitoring dashboard, tests, Docker support, and a small browser UI.

## Project Scope

This implements Project 4 from the assignment PDF: Blog Management System.

Entities:

- Users
- Posts
- Comments

Roles:

- Admin: full moderation control over posts, comments, metrics, and logs.
- Author: create and manage their own posts and comments.
- Reader: view posts and add/manage their own comments.

The first registered user may choose the `admin` role. Later users can register as `author` or `reader`.

## Run Locally

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open:

- Blog UI: http://127.0.0.1:8000/
- Monitoring dashboard: http://127.0.0.1:8000/dashboard
- Swagger API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/v1/monitoring/health

## Run with Docker

```powershell
docker compose up --build
```

Docker Compose starts the FastAPI app and Redis. The app stores SQLite data in the `blog_data` volume and logs in the `blog_logs` volume.

## Run Tests

```powershell
pytest
```

The tests use FastAPI `TestClient`, an isolated SQLite database, and the cache service's in-memory test backend.

## Main API Endpoints

Authentication:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`

Posts:

- `GET /api/v1/posts?skip=0&limit=10&search=term`
- `GET /api/v1/posts/{post_id}`
- `POST /api/v1/posts`
- `PUT /api/v1/posts/{post_id}`
- `DELETE /api/v1/posts/{post_id}`

Comments:

- `GET /api/v1/posts/{post_id}/comments?skip=0&limit=10`
- `POST /api/v1/posts/{post_id}/comments`
- `GET /api/v1/comments/{comment_id}`
- `PUT /api/v1/comments/{comment_id}`
- `DELETE /api/v1/comments/{comment_id}`

Monitoring:

- `GET /api/v1/monitoring/health`
- `GET /api/v1/monitoring/metrics` admin only
- `GET /api/v1/monitoring/logs` admin only

## Requirement Coverage

| Requirement | Implementation |
| --- | --- |
| Clean project structure | Modular `app/routes`, `app/models`, `app/schemas`, `app/services`, `app/core`, `app/db`, `tests` |
| RESTful CRUD API | Full CRUD for posts and comments; proper status codes and response models |
| JWT authentication | Register, login, token generation, token validation, protected endpoints |
| Role-based authorization | Admin, Author, Reader roles with ownership checks |
| Error handling | `HTTPException`, validation handler, clear 4xx/5xx responses |
| Git and GitHub readiness | `.gitignore`, README, branch strategy guidance below |
| Redis caching | Cache-aside for GET posts/comments, invalidation on create/update/delete |
| Logging | Structured JSON logging for requests, auth events, CRUD operations, errors |
| Monitoring dashboard | `/dashboard` plus metrics, logs, health endpoints |
| API testing | Pytest suite covering auth, RBAC, CRUD, nested comments, cache, monitoring, edge cases |
| Frontend bonus | HTML/CSS/JS UI for registration/login, viewing data, posts CRUD, comments CRUD |
| Docker bonus | `Dockerfile` and `docker-compose.yml` with FastAPI plus Redis |

## Git Collaboration Strategy

Suggested branches:

- `main`: stable releases
- `develop`: integration branch
- `feature/auth`: authentication and roles
- `feature/posts-comments`: blog CRUD and nested comments
- `feature/cache-monitoring`: Redis cache, logs, dashboard
- `feature/tests-docker`: tests and deployment files

Each team member should work on a feature branch and open pull requests into `develop`. Avoid one large final commit; make small commits that map to the feature being implemented.

## Notes for Redis

The app defaults to `CACHE_BACKEND=redis` and tries `REDIS_URL`. If Redis is unavailable during local development, it falls back to an in-memory cache so the API still works. In Docker Compose, Redis is available and used by the cache service.
