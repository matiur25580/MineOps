# M11 — Contractor mobilisation readiness assurance

## Purpose
Provide a tenant-scoped, site-specific document and competency screening workflow before contractor personnel are considered ready for a mobilisation review.

## Readiness checks
- The worker is active and assigned to the selected tenant site.
- Site induction completion is recorded and remains within its expiry date.
- Medical fitness evidence remains current.
- Induction and medical evidence references use approved `vault://`, `s3://` or `gs://` schemes.
- Every required competency code has a latest active assessment that meets its passing score and has not expired.

## Lifecycle
Create a draft, evaluate readiness, submit only when every check passes, then obtain an independent approval or rejection with a reason. The creator/submitter cannot review their own submission. Approval re-evaluates readiness to prevent approval on expired evidence. State changes use conditional updates and append-only events plus organization audit events.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/contractor-mobilizations?page=1&pageSize=25&siteId=...` | Tenant-scoped register |
| POST | `/api/v1/contractor-mobilizations` | Create a draft |
| GET | `/api/v1/contractor-mobilizations/:id/readiness` | Explain readiness checks |
| PATCH | `/api/v1/contractor-mobilizations/:id/submit` | Submit an eligible record |
| PATCH | `/api/v1/contractor-mobilizations/:id/decision` | Independent approval/rejection |

## Boundaries
Approval is an internal readiness review only. It does not grant physical site access, issue statutory permits, replace fit-for-work assessments or medical judgement, verify external certificates, provide induction training, or integrate with gate/access-control systems. Evidence files are not uploaded or served by this workflow.
