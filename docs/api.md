# MineOps API — M2

Base path: `/api/v1`. All protected endpoints require `Authorization: Bearer <accessToken>`.
The API derives tenant identity from the validated access token and active database membership. A client-supplied `organizationId` is never accepted as authority.

## Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create organization and owner account |
| POST | `/auth/login` | Authenticate with email/password |
| GET | `/auth/me` | Return current account and organization |
| GET | `/users` | List organization members (owner/admin) |
| POST | `/users` | Add organization member (owner/admin) |
| PATCH | `/users/:id/role` | Update member role/active state (owner/admin) |

Passwords are bcrypt-hashed. Access JWTs expire after 8 hours and are checked against the active user and organization on every protected request. Configure a high-entropy `JWT_SECRET` of at least 32 characters; production rejects the development fallback. Refresh-token rotation is not part of this milestone.

## Site and workforce operations

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/sites` | Paginated mine-site register | Any member |
| POST | `/sites` | Register a site | Owner/admin/supervisor |
| PATCH | `/sites/:id` | Update site metadata/status | Owner/admin/supervisor |
| GET | `/equipment` | Filter equipment by site/status/category | Any member |
| POST | `/equipment` | Register equipment | Owner/admin/supervisor |
| PATCH | `/equipment/:id` | Update equipment | Owner/admin/supervisor |
| GET | `/workers` | List site workforce | Any member |
| POST | `/workers` | Register worker | Owner/admin/supervisor |
| PATCH | `/workers/:id` | Update worker/assignment | Owner/admin/supervisor |

Site and equipment identifiers are unique within an organization. Equipment and worker site references must resolve to a site in the authenticated organization.

## Safety workflows

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/inspections` | List inspections | Any member |
| POST | `/inspections` | Schedule inspection with checklist | Owner/admin/supervisor/safety officer |
| PATCH | `/inspections/:id/start` | Start scheduled inspection | Owner/admin/supervisor/safety officer |
| PATCH | `/inspections/:id/complete` | Submit results and complete | Owner/admin/supervisor/safety officer |
| GET | `/hazards` | Paginated hazard register | Any member |
| POST | `/hazards` | Report a hazard | Any authenticated member |
| PATCH | `/hazards/:id/status` | Advance hazard lifecycle | Owner/admin/supervisor/safety officer |
| PATCH | `/hazards/:id/assign` | Assign active organization member | Owner/admin/supervisor/safety officer |

Hazard response targets are deterministic: critical 1 hour, high 4 hours, medium 24 hours, low 72 hours. Current lifecycle transitions: open → triaged/mitigating; triaged → mitigating/resolved; mitigating → triaged/resolved; resolved → closed/mitigating; closed is terminal.

## Intelligence and audit

- `GET /dashboard/summary`: tenant-scoped site, equipment, workforce, hazard and inspection metrics.
- `GET /audit`: paginated audit history for owner/admin roles.
- Audit events are append-only at the application model layer; operational mutations emit audit records.

## Pagination and errors

List endpoints use `page` and `pageSize` where implemented (maximum 100). Responses include `items` and, for paginated routes, `pagination`. Validation errors return HTTP 400, missing/invalid authentication returns 401, insufficient permissions return 403, duplicate identifiers return 409, and unknown records return 404.
