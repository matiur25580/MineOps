# M12 — Hazard response SLA intelligence

## Purpose
Expose an explainable, severity-aware response deadline state for each hazard so site teams can prioritize approaching and overdue response commitments.

## Classification
- Critical: 1-hour response target; high: 4 hours; medium: 24 hours; low: 72 hours.
- `overdue`: an unresolved hazard is past its recorded `dueAt`.
- `at_risk`: an unresolved hazard is within the final 25% of its severity response window.
- `on_track`: an unresolved hazard remains outside the warning window.
- `completed`: the hazard is resolved or closed; completed hazards are never counted as overdue.
- `untracked`: a legacy record has no valid deadline and is not silently assigned a fabricated one.

## API behaviour
`GET /api/v1/hazards` retains tenant-scoped pagination and adds an `sla` object to each returned item with state, target hours, remaining milliseconds, and overdue milliseconds. Optional `slaState=overdue` filters unresolved records whose persisted deadline has passed. Status and severity filters are validated rather than accepting arbitrary query values.

## Boundaries
This is deterministic operational prioritization based on the existing recorded deadline. It does not represent statutory response obligations, guarantee safety, automatically escalate notifications, change hazard status, or infer incident severity. No deadlines are rewritten for historical records.
