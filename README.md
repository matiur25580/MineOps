# MineOps

**Enterprise Mining Operations & Industrial Safety Management Platform**

MineOps is designed to centralize mine-site operations, heavy equipment, workforce coordination, preventive maintenance, safety inspections, hazard response, and environmental compliance.

## Product direction

- **Site operations:** manage mine sites, operational zones, shifts, and site readiness.
- **Equipment reliability:** register mobile and fixed plant assets, monitor condition, and coordinate maintenance.
- **Workforce safety:** organize teams, inspections, hazard reports, and corrective actions.
- **Environmental assurance:** record observations, compliance checks, and supporting evidence.
- **Operational intelligence:** bring site, equipment, and safety indicators into a shared dashboard.

## Technology

| Layer | Stack |
|---|---|
| Web | React, TypeScript, Vite |
| API | Node.js, Express, TypeScript |
| Data | MongoDB, Mongoose |
| Validation | Zod |
| Security baseline | Helmet, explicit CORS |
| Testing | Vitest |
| Runtime | Docker Compose |
| CI | GitHub Actions |

## Local development

1. Copy `.env.example` to `.env`.
2. Install dependencies with `npm install`.
3. Start MongoDB locally or use `docker compose up mongo -d`.
4. Start API and web workspaces with `npm run dev`.

API health: `http://localhost:4000/api/v1/health`

Web app: `http://localhost:5173`

## Validation

```bash
npm run typecheck
npm test
npm run build
```

## Milestone roadmap

- **M1 — Enterprise foundation:** completed and merged. React/TypeScript + Express/TypeScript monorepo, validated configuration, MongoDB connection, secure API baseline, Docker services, and CI.
- **M2 — Site operations and safety core:** completed and merged. Organization identity and RBAC, tenant-scoped mine sites, equipment registry, workforce assignments, safety inspections, hazard reporting, severity-based response targets, audit history, and operational dashboard.
- **M3 — Safety corrective action management:** completed and merged. Source-linked corrective action register, active-member assignment, due dates and priorities, controlled remediation/verification lifecycle, verification notes, evidence-reference metadata, audit events, and dashboard workflow.
- **M4 — Preventive maintenance planning:** completed and merged. Equipment-linked recurring service plans, due/overdue classification, maintenance cycle history, labor and parts-used metadata, next-due calculation, equipment maintenance-date synchronization, audit events, and dashboard workflows.
- **M5 — Environmental monitoring and compliance:** completed and merged. Versioned site-specific standards, environmental sampling records, unit-safe threshold classification, breach visibility and audit history.
- **M6 — Emergency preparedness and drill intelligence:** completed and merged. Versioned site emergency plans, assembly points, response roles, evacuation procedures, scheduled drills, muster tracking and deterministic drill evaluation.
- **M7 — Production shift & equipment utilization intelligence:** approved shift production records, workforce/equipment assignment, throughput, operating/idle/downtime hours, independent review and auditable approvals.
- **M8 — Workforce competency & readiness assurance:** assessed competency records, expiry and suspension/revocation controls, current-evidence checks and site-level readiness screening.
- **M9 — Haulage cycle and fleet productivity:** shift-linked haul truck cycles, active assigned operator validation, load/arrival/dump timestamps, independent review, payload and cycle-time analytics.
- **M10 — Material movement and stockpile reconciliation:** append-only inbound/outbound/adjustment ledger, approved source linkage, site/material/stockpile period reconciliation, negative-balance visibility and audit history.
- **M11 — Contractor mobilisation readiness assurance:** site-specific induction and medical evidence, current competency screening, independent review and auditable readiness decisions.

## M2 — Site operations and safety core

- Organization registration, login, active-member JWT validation, and owner/admin/supervisor/safety-officer/operator/viewer permissions.
- Tenant-scoped mine-site, equipment, and workforce registries with per-organization unique identifiers and validated site references.
- Safety inspection scheduling, checklist capture, start/complete lifecycle, and corrective-action notes.
- Hazard reporting, severity-based response targets (critical 1h, high 4h, medium 24h, low 72h), assignment, and guarded status transitions.
- Operational summary metrics and organization-scoped append-only audit events.
- API and security documentation in `docs/api.md` and `docs/security.md`.

## M3 — Safety corrective action management

Corrective actions can be opened from a hazard report or a completed inspection with failed checklist items/corrective-action findings. Each action is tenant-scoped, linked to its source/site/equipment, assigned to an active organization member, prioritized, and given a due date. Work moves through open, in-progress, pending-verification, and verified states, with a controlled return to remediation when verification is rejected. Completion and verification notes are required at their respective gates.

Evidence references are metadata only. No file upload or file-serving mechanism is included.

## M4 — Preventive maintenance planning

Maintenance plans are linked to equipment and mine sites, define a maintenance type and calendar interval, and calculate upcoming/overdue status from the configured next-due date. A completed service cycle appends an immutable history entry with completion notes and optional labor, operating-hour, and parts-used metadata. The next service date is recalculated from the actual performed date and interval, and the linked equipment's next-maintenance date is synchronized. Plans can be paused, resumed, or retired; retired plans are terminal.

Parts references are descriptive records only: this milestone does not implement inventory balances, procurement, or stock deductions. Due-state visibility is evaluated on reads; background reminders and notification delivery are not included. Production deployment, secrets management, evidence storage, and infrastructure provisioning remain operator-controlled.


## M9 — Haulage cycle and fleet productivity

Haulage cycles are recorded against an approved production shift, an in-tenant haul truck, and an active operator assigned to that shift. Each record captures material, loading/destination locations, payload tonnes, load/arrival/dump timestamps, queue minutes and notes. A supervisor, owner or admin other than the creator must approve or reject each submitted cycle. Only approved cycles contribute to haulage throughput and cycle-time indicators.

## M11 — Contractor mobilisation readiness assurance

- Tenant-scoped contractor mobilisation records linked to active workers and their assigned mine site.
- Readiness screening checks current site induction, medical fitness evidence and latest passing competency assessments.
- Submission is blocked when any check is missing or expired; approval rechecks readiness and requires an independent reviewer.
- Evidence references only; no document upload, physical access control or statutory permit issuance.

## M10 — Material movement and stockpile reconciliation

The append-only material ledger records inbound receipts, outbound dispatches and explicitly directed stock adjustments by site, stockpile/location code and material. Inbound entries can be linked to an approved haulage cycle (matching material and payload) or an approved production shift (not exceeding its reported tonnes); manual entries remain visibly operator-entered. Period reconciliation combines a supplied opening balance with ledger movements and flags negative calculated balances. Corrections are new entries, never edits or deletes.

These are operator-recorded operational controls, not GPS/dispatch telemetry, certified weighbridge weights, surveyed stockpile measurements, grade/assay results, inventory valuation or accounting records.

---

## Product brief and intended users
MineOps is built for mine managers, supervisors, safety officers, maintenance planners, environmental teams and fleet operations analysts. A mine-site operations and safety workspace spanning site/equipment records, hazard response, corrective action, maintenance, environmental monitoring, emergency drills, shift production, competency readiness, haulage and material reconciliation.

## Enterprise capability map
- Mine site, equipment and workforce records with tenant-scoped authorization.
- Safety inspections, hazard response and corrective-action verification.
- Preventive maintenance and environmental threshold observations.
- Emergency plan/drill records and shift production review.
- Competency readiness, approved haulage cycles and append-only material movements.

## Architecture and quality
The repository uses a TypeScript MERN architecture with React/Vite, Express APIs and MongoDB/Mongoose. Keep authorization server-side, validate all input, use bounded pagination, preserve actor-attributed history and document the provenance of derived metrics. Run `npm run typecheck`, `npm test` and `npm run build` where defined; verify CI on the review branch.

## Security and operational boundaries
Tenant scope must come from authenticated membership, not client-supplied organization identifiers. Apply least privilege, protect secrets, use HTTPS, backups, observability and independent domain/security review before production. Operational metrics depend on the completeness and quality of recorded data; do not imply live integrations, certified measurements or autonomous safety decisions unless explicitly implemented and validated.

## Illustrative dashboard gallery
These 12 vertically arranged screens are **illustrative mockups** using fictional mine sites, crews and operational figures. They are not captured production screens or live industrial telemetry.

![MineOps twelve illustrative dashboard screens](docs/assets/dashboard-gallery.svg)

1. **Mine-site operations overview** — Mine status, production shifts and open safety actions.
2. **Site and zone registry** — Mine areas, zones and operating readiness.
3. **Equipment reliability register** — Mobile/fixed plant identity, condition and service history.
4. **Shift production workspace** — Reported production, crew/equipment assignment and approvals.
5. **Workforce competency readiness** — Current evidence, competency expiry and role readiness.
6. **Safety inspection board** — Inspection schedules, findings and completion status.
7. **Hazard and corrective actions** — Hazard severity, response targets and verified remediation.
8. **Preventive maintenance planning** — Equipment-linked recurring plans and due-state visibility.
9. **Emergency drill command** — Emergency plans, muster tracking and drill evaluation.
10. **Haulage fleet productivity** — Approved haul cycles, payload and cycle-time summaries.
11. **Material movement reconciliation** — Append-only stockpile movements and period balances.
12. **Environmental and audit assurance** — Sampling thresholds, corrective actions and audit provenance.

## Roadmap and production readiness
The milestone sections above remain the source of truth for delivered functionality. Further integrations, automated notifications, external data adapters, enhanced concurrency, resilience testing and independent domain validation should be treated as future work until implemented and verified.
