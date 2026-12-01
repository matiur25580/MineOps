# MineOps

**Enterprise Mining Operations & Industrial Safety Management Platform**

MineOps is designed to centralize mine-site operations, heavy equipment, workforce coordination, preventive maintenance, safety inspections, hazard response, and environmental compliance.

## Product direction

- **Site operations:** manage mine sites, operational zones, shifts, and site readiness.
- **Equipment reliability:** register mobile and fixed plant assets, monitor condition, and coordinate maintenance.
- **Workforce safety:** organize teams, inspections, hazard reports, and corrective actions.
- **Environmental assurance:** record observations, compliance checks, and supporting evidence.
- **Operational intelligence:** bring site, equipment, and safety indicators into a shared dashboard.

## M1 — Enterprise foundation

This milestone establishes the delivery platform:

- React 19 + TypeScript + Vite frontend workspace
- Node.js 22 + Express + TypeScript API workspace
- MongoDB + Mongoose connection lifecycle
- Zod-based environment validation
- Helmet security headers and explicit CORS origin
- Versioned API root and health endpoint
- Responsive MineOps product landing shell
- Dockerfiles and Docker Compose development services
- GitHub Actions typecheck, test, and build validation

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

## Roadmap

- **M1 — Enterprise foundation:** application architecture, secure configuration, runtime baseline, Docker, and CI.
- **M2 — Site operations and safety core:** organization identity and RBAC, tenant-scoped mine sites, equipment registry, workforce assignments, safety inspections, hazard reporting, and operational dashboard.

Production deployment, secrets management, and infrastructure provisioning remain operator-controlled.
