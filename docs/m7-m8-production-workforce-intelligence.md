# M7/M8 — Production and workforce intelligence

## M7: Production shift reporting

MineOps records site-specific day/night production shifts with shift reference, time window, material, manually reported tonnes, active worker assignments, optional equipment-hour breakdown and notes. A report is submitted for review and only an independent owner, admin or supervisor can approve or reject it. The creator cannot review their own shift. Rejected reports require correction and resubmission. Summary analytics include approved shifts only and calculate tonnes plus recorded operating, idle and downtime hours.

Validation limits shifts to 24 hours, requires an end after start, rejects duplicate worker/equipment references, and prevents equipment-hour totals exceeding the shift duration. All state changes emit audit events.

## M8: Competency and readiness assurance

Authorized supervisors, administrators and safety officers can record assessed worker competencies, including code/title/category, level, assessment score and passing score, assessment/expiry dates, assessor notes and a metadata-only evidence reference. Active evidence can be suspended or revoked with a reason; these states are terminal for that record. Renewal is represented by a new assessment record, preserving history.

The readiness screen evaluates active workers at a site against a required list of competency codes. It uses the latest assessment per code and counts it as current only when status is active, assessment score meets the passing score and expiry is in the future. Missing, expired, suspended, revoked or below-pass evidence makes the worker not eligible for this document-based screen.

## Boundaries

Production figures and equipment-hour values are operator-entered reports, not calibrated telemetry, weighbridge records, payroll or statutory declarations. Competency evidence is not independently verified against an external issuing authority. Readiness does not replace statutory authorization, induction, fit-for-duty assessment, supervisor confirmation or site-specific controls. Evidence references are metadata only; no file upload, training delivery, certification-body integration or live worker tracking is implemented.

All records derive organization identity from the authenticated membership and validate worker, site and equipment references within that tenant. Production reports and competency mutations generate audit events.
