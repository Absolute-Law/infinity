# ICE - Intelligent Command Executor

## Overview
ICE is a command-driven personal execution system for complex projects. It provides a web-based command center for creating, planning, and executing tasks with full audit trail, policy controls, and safety mechanisms.

## Architecture
- **Frontend**: React + TypeScript, Vite, TanStack Query, Wouter routing, Shadcn UI, Tailwind CSS
- **Backend**: Express.js with REST API
- **Database**: PostgreSQL with Drizzle ORM
- **Theme**: Dark mode default with light mode toggle

## Key Features
- Task lifecycle: pending -> planning -> planned -> confirming -> executing -> completed/failed/stopped/rejected
- Two-phase execution: Plan + Review, then Confirm + Execute
- Append-only audit log with hash-chained integrity
- Policy engine with allowlist, denylist, and classifier types
- Emergency STOP to halt all active tasks
- Risk scoring and permission derivation

## Project Structure
```
shared/schema.ts       - Data models (tasks, auditLogs, policies)
server/db.ts          - Database connection
server/storage.ts     - Storage interface with CRUD operations
server/routes.ts      - API routes and business logic
server/seed.ts        - Seed data for initial demo
client/src/App.tsx    - Root component with sidebar layout
client/src/pages/     - Dashboard, TaskDetail, AuditLogs, Policies
client/src/components/ - Reusable components (StatusBadge, AppSidebar, ThemeProvider)
```

## API Endpoints
- Tasks: GET/POST /api/tasks, GET /api/tasks/:id, POST /api/tasks/:id/(plan|confirm|reject|stop|change-request)
- Emergency: POST /api/emergency-stop
- Audit: GET /api/audit-logs, GET /api/audit-logs/export
- Policies: GET/POST /api/policies, PATCH /api/policies/:id

## Recent Changes
- 2026-02-09: Initial MVP implementation with full task lifecycle, audit logging, policy engine, and seed data
