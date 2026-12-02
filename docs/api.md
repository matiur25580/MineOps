# MineOps API — M10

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

## Corrective action management

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/corrective-actions?page=1&pageSize=25` | Tenant-scoped corrective action register with status/priority/source/site filters | Any member |
| POST | `/corrective-actions` | Create an action from an in-tenant hazard or completed inspection finding | Owner/admin/supervisor/safety officer |
| PATCH | `/corrective-actions/:id/assign` | Assign an active organization member | Owner/admin/supervisor/safety officer |
| PATCH | `/corrective-actions/:id/status` | Progress, submit for verification, verify, or cancel | Owner/admin/supervisor/safety officer |

Creation requires `sourceType` (`hazard` or `inspection`), `sourceId`, title, description, priority, future `dueAt`, and optional active organization member assignment. Hazard sources must not be closed. Inspection sources must be completed and contain at least one failed checklist item or a corrective-action note. Site and equipment references are derived from the source record, never accepted from the client.

Lifecycle: `open → in_progress → pending_verification → verified`; pending verification may return to in-progress when remediation is rejected. Open/in-progress actions may be cancelled. Verified and cancelled actions are terminal. Completion notes (minimum 8 characters) are required to request verification; independent verification notes (minimum 8 characters) are required to verify close-out. The verifier and timestamps are stored.

Evidence references are metadata-only labels and opaque storage references. This API does not upload, serve, or validate file contents; connect a separately secured evidence-storage service before using actual files. All creation, assignment, and status changes emit audit events.

## Preventive maintenance planning

| Method | Endpoint | Purpose | Minimum role |
|---|---|---|---|
| GET | `/maintenance-plans?page=1&pageSize=25` | Tenant-scoped maintenance plans with computed due state and history | Any member |
| GET | `/maintenance-plans/overview` | Counts of overdue, due-soon, scheduled, paused, and retired plans | Any member |
| POST | `/maintenance-plans` | Create an equipment-linked recurring maintenance plan | Owner/admin/supervisor |
| PATCH | `/maintenance-plans/:id/status` | Pause, resume, or retire a plan | Owner/admin/supervisor |
| PATCH | `/maintenance-plans/:id/complete` | Record a completed service cycle and calculate the next due date | Owner/admin/supervisor |

A plan is linked to equipment in the authenticated organization; its site is derived from the equipment record. Each plan has a type (preventive, inspection, calibration, lubrication, safety check), interval in days (1–3650), and next due date. Due state is evaluated at read time: `overdue`, `due_soon` (within 7 days), `scheduled`, `paused`, or `retired`. No background scheduler or notification delivery is claimed.

Completion requires notes (minimum 8 characters) and optionally records performed date, current equipment operating hours, labor minutes, and parts used (part description, quantity, unit, optional part number). Operating-hour readings cannot move backwards. A completion history entry is appended, the next due date is calculated from the actual performed date plus the configured interval, and the linked equipment's next-maintenance date is updated. Retired plans cannot be reactivated. Maintenance records and plan mutations emit audit events.

Parts usage is descriptive metadata only; this milestone does not implement a parts inventory, procurement, or stock deduction system.

## Intelligence and audit

- `GET /dashboard/summary`: tenant-scoped site, equipment, workforce, hazard and inspection metrics.
- `GET /audit`: paginated audit history for owner/admin roles.
- Audit events are append-only at the application model layer; operational mutations emit audit records.

## Pagination and errors

List endpoints use `page` and `pageSize` where implemented (maximum 100). Responses include `items` and, for paginated routes, `pagination`. Validation errors return HTTP 400, missing/invalid authentication returns 401, insufficient permissions return 403, duplicate identifiers or invalid lifecycle transitions return 409, and unknown records return 404.

## Environmental monitoring and standards (M5)

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/environmental/standards` | List and version site-specific metric thresholds |
| GET/POST | `/environmental/samples` | List and record environmental measurements |
| GET | `/environmental/overview` | Tenant-wide sample, standard and threshold-breach counts |

Supported metrics include PM10/PM2.5 dust, noise, water pH/turbidity, groundwater level and vibration. A sample is assessed against the latest active standard effective at the sample time. Units must match exactly. Results are `within_limit`, `above_maximum`, `below_minimum`, or `unclassified` when no standard applies. Standards are versioned; creating a replacement deactivates the prior active standard for the same site/metric. Evidence and laboratory references are metadata only, not uploaded files or verified laboratory integrations.

## Emergency preparedness and drill evaluation (M6)

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/emergency/plans` | List and create versioned site emergency plans |
| PATCH | `/emergency/plans/:id/status` | Publish, review or retire a plan |
| GET/POST | `/emergency/drills` | List and schedule drills against active plans |
| PATCH | `/emergency/drills/:id/start` | Start a planned drill |
| PATCH | `/emergency/drills/:id/complete` | Record muster and evacuation results and evaluate the drill |

Plans capture scenario types, assembly points, response roles, evacuation steps, contact references and review dates. New revisions increment the plan version. Drill evaluation is deterministic: pass requires full muster, target evacuation time and no critical findings; partial allows at least 90% accounted and up to 125% of target time with no critical findings; other outcomes fail. These are exercise records, not live dispatch, worker tracking, or emergency-service integrations.


## Production shift reporting and equipment utilization (M7)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/production-shifts?page=1&pageSize=20&siteId=...` | Tenant-scoped shift register |
| GET | `/production-shifts/summary?from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z` | Approved production and equipment-hour summary |
| POST | `/production-shifts` | Record shift output, active workers and optional equipment-hour breakdown |
| PATCH | `/production-shifts/:id/submit` | Submit draft/rejected report for review |
| PATCH | `/production-shifts/:id/review` | Independently approve or reject a submitted report |

A shift report is tied to an organization-owned mine site, active site workers and optional same-site equipment. Shift duration is limited to 24 hours; equipment operating, idle and downtime hours cannot exceed the shift duration. Status lifecycle: draft → submitted → approved/rejected; rejected reports may be resubmitted. The creator cannot review their own report. Only approved shifts contribute to the summary. Tonnes and equipment hours are manually entered records, not calibrated production telemetry, weighbridge integrations, payroll or statutory production declarations.

## Worker competency and readiness assurance (M8)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/competencies?page=1&pageSize=20&workerId=...` | Tenant-scoped competency evidence register |
| POST | `/competencies` | Record a worker's assessed competency and validity period |
| PATCH | `/competencies/:id/status` | Suspend or revoke active competency evidence with reason |
| GET | `/competencies/readiness?siteId=...&requiredCodes=EXCAVATOR,WORK_AT_HEIGHT` | Evaluate active site workers against required competency codes |

Evidence includes competency code/title/category, level, assessment and passing scores, assessment date, expiry, assessor, optional notes and metadata-only evidence reference. Readiness uses the latest recorded evidence per competency and requires active status, passing score and an expiry later than evaluation time. Suspended/revoked records cannot be restored; record a new assessment to renew evidence. Readiness is a document-based screening aid, not statutory authorization, induction validation or supervisor sign-off. No file upload, training delivery or external certification verification is included.


## Haulage cycle governance and productivity (M9)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/haulage?page=1&pageSize=25&siteId=...` | Tenant-scoped haulage cycle register |
| GET | `/haulage/summary?from=...&to=...&siteId=...` | Approved cycle throughput and time indicators |
| POST | `/haulage` | Submit a shift-linked haulage cycle |
| PATCH | `/haulage/:id/review` | Independently approve or reject a submitted cycle |

A cycle must reference an approved shift, a same-site haul truck that is available or operating, and an active same-site worker assigned to that shift. Material must match the shift. Load, arrival and dump timestamps must be ordered and the cycle must fit inside the shift's time window. The creator cannot review their own cycle. Only approved records contribute to the summary; each source is capped at 5,000 records and truncation is reported. Payload and timestamps are operator-entered, not GPS, dispatch, fuel or weighbridge telemetry.

## Material movement ledger and stockpile reconciliation (M10)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/material-movements?page=1&pageSize=25&siteId=...&stockpileCode=...` | Append-only movement register |
| POST | `/material-movements` | Record inbound, outbound or directed adjustment |
| GET | `/material-movements/reconciliation?siteId=...&stockpileCode=...&material=...&from=...&to=...&openingTonnes=0` | Calculate a period stockpile balance |

Inbound entries may reference an approved haulage cycle and must match its material and payload, or an approved production shift and not exceed its reported material tonnes. Outbound entries and adjustments are explicitly operator-recorded. Adjustment direction is required and cannot be used on inbound/outbound records. Entries are append-only; corrections are additional ledger movements. Reconciliation uses the supplied opening balance and a maximum 5,000 source entries, reports truncation and flags a negative calculated balance. It is not a surveyed stockpile measurement, assay, grade control, inventory valuation or accounting certification.
