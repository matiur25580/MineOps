# MineOps security notes — M2

## Tenant boundary

- The tenant identifier is sourced from the verified JWT subject/organization claims, then revalidated against an active MongoDB user membership.
- Every tenant-owned query and mutation scopes by the authenticated organization.
- Equipment, worker, inspection, and hazard references are checked against the same organization and, where applicable, the same mine site.
- The client cannot set the effective organization by submitting an organization ID.
- Role checks are applied at route boundaries; owner/admin controls membership, supervisor manages site operations, safety officer manages inspections and hazard response, and viewer is read-only.

## Identity

- Passwords use bcrypt with cost factor 12.
- JWT access tokens have issuer, audience, subject, organization, role, and an eight-hour expiration.
- Membership status and current role are re-read from MongoDB for protected requests, so disabling a user or changing a role takes effect without waiting for token expiration.
- Production configuration must supply a non-development JWT secret of at least 32 characters.

## Audit and safety

- Site, equipment, workforce, inspection, hazard, and member changes emit organization-scoped audit events.
- Hazard state transitions are allow-listed; closed hazards cannot be reopened.
- Severity response targets are explicit and test-covered.
- Evidence uploads and external integrations are intentionally not implemented in M2; no unsafe file upload endpoint is exposed.

## Operational limitations

This milestone is an application foundation, not a certified mine safety system. It does not replace statutory risk assessments, emergency procedures, competent-person inspections, or site-specific safety controls. Deployment, TLS, managed secrets, backups, monitoring, and production infrastructure remain operator responsibilities.
