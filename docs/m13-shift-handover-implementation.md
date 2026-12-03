# M13 implementation — Shift handover governance

## API

All routes require a bearer token. Tenant scope comes from the authenticated membership.

- `GET /api/v1/shift-handovers?page=1&pageSize=20&status=pending_acknowledgement` — bounded handover register.
- `GET /api/v1/shift-handovers/supervisors` — tenant-scoped list of active owner/admin/supervisor choices for handover assignment.
- `POST /api/v1/shift-handovers` — create a site/shift handover and snapshot unresolved hazards, open corrective actions, equipment downtime, active maintenance plans, and recorded environmental exceptions.
- `PATCH /api/v1/shift-handovers/:id/acknowledgement` — the designated incoming supervisor acknowledges or returns the handover with rationale.

Evidence references are metadata identifiers only. No upload endpoint is introduced.

## Integrity and boundaries

- Outgoing and incoming supervisors must be different active owner/admin/supervisor members in the same organization.
- Shift windows must be positive and no longer than 24 hours.
- A partial unique index prevents duplicate pending handovers for the same tenant/site/shift code.
- Source records are snapshotted and never mutated by the handover workflow.
- Only the designated incoming supervisor may acknowledge or return the record.
- Decisions use status/version compare-and-set; stale concurrent responses return HTTP 409.
- Handover events are stored separately as append-only records and mirrored to the existing audit stream.
- The snapshot is an operational handover aid, not a statutory shift book or a safety clearance.

## Verification

Focused policy tests cover shift-window limits, designated-supervisor acknowledgement, and unresolved-source classification. The React workspace supports creating snapshots, viewing operational categories, and acknowledging or returning handovers. Unauthenticated route tests protect the register and supervisor lookup. Database-backed API integration tests and multi-user browser tests remain outstanding before M13 is complete.
