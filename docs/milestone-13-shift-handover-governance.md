# M13 — Shift Handover & Operational Log Governance

## Outcome
Provide traceable handover between mine shifts so unresolved hazards, equipment downtime, active maintenance, and environmental exceptions are acknowledged by the incoming supervisor.

## Acceptance criteria
- Create tenant/site-scoped handovers for a defined shift window with outgoing and incoming accountable members.
- Snapshot linked open hazards, overdue corrective actions, equipment downtime, active maintenance, and unresolved environmental exceptions.
- Allow structured notes, priority, owner, due time, and safe evidence-reference metadata without mutating source records.
- Require incoming supervisor acknowledgement or reasoned return-for-clarification.
- Preserve immutable snapshots and append-only amendment/acknowledgement events.
- Prevent duplicate active handovers for the same site/shift and guard concurrent acknowledgement.
- Add bounded register/detail APIs and UI, pending-acknowledgement metrics, and tenant/lifecycle tests.

## Boundaries
Not a statutory shift book, safety permit, automated hazard clearance, or substitute for on-site supervision.