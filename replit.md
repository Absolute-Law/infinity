# ICE - Intelligent Command Executor

## Overview
ICE is a production-grade, bilingual (Arabic/English) command-driven execution system for complex projects. It provides a web-based command center with two-phase approval workflow, cryptographic integrity verification, drift detection, incident tracking, full audit trail, voice command interface, supreme authority governance, self-upgrade management, and episodic memory recall.

## Architecture
- **Frontend**: React + TypeScript, Vite, TanStack Query, Wouter routing, Shadcn UI, Tailwind CSS
- **Backend**: Express.js with REST API
- **Database**: PostgreSQL with Drizzle ORM
- **i18n**: react-i18next with en-US and ar-SA locales, automatic RTL layout switching
- **Security**: HMAC-SHA256 signed execution tokens with nonce-based replay protection
- **Theme**: Dark mode default with light mode toggle

## Key Features
- **ICE Agent**: Omnipotent autonomous AI entity with 24 tools for total system control via OpenRouter free LLMs
- **Tool Calling**: Multi-turn tool-calling loop (15 rounds max) with 24 tools across 6 categories: File System (10), Code Execution (4), Web & Network (3), Database (1), Project Management (3), Analysis (2)
- **All-Language Code Support**: JavaScript/TypeScript, Python, Go, Rust, C/C++, Java, C#, PHP, Ruby, Dart, Lua, Bash, SQL, and more
- **Project Building**: ICE creates complete projects in projects/{userId}/ with templates (html, node, react, python, game-html), package as ZIP for download
- **Free Models Only**: 15 free models from DeepSeek, OpenAI, Qwen, NVIDIA, Arcee, Meta, Google, StepFun — zero API costs
- **Voice Input**: Speech recognition with language auto-detection (Arabic/English)
- **Web Access**: web_fetch and http_request tools for fetching URLs, APIs, documentation
- **Database Access**: run_sql tool for direct PostgreSQL queries
- **Code Execution**: run_javascript and run_python tools for executing code snippets
- **Safety**: Blocked commands list, path traversal protection, command timeouts, per-user project isolation, governance rules
- **Streaming**: SSE with typed events (token, tool_call, tool_result, done, error) for real-time tool execution rendering
- Task lifecycle: pending -> planning -> planned -> confirming -> executing -> completed/failed/stopped/rejected/halted
- Two-phase approval: Phase A (approve plan) -> Phase B (approve execution) -> Execute with signed token
- Risk scoring: 0-100 scale (LOW <40, MEDIUM 40-69, HIGH 70+)
- Bilingual UI (Arabic/English) with automatic RTL support
- Voice Console, Authority Console, Upgrade Console, Memory Console
- Settings: language selector, voice configuration, governance settings

## Project Structure
```
shared/schema.ts       - Data models (12 tables total)
shared/models/chat.ts  - Chat schema (conversations, messages with tool_calls/tool_results)
server/db.ts          - Database connection
server/storage.ts     - Storage interface with CRUD operations for all entities
server/routes.ts      - API routes with two-phase approval, signed tokens, drift detection, voice, authority, upgrades, memory
server/seed.ts        - Seed data with comprehensive demo scenarios
server/replit_integrations/chat/routes.ts  - Agent chat routes with tool-calling loop
server/replit_integrations/chat/tools.ts   - Tool execution framework (24 tools with safety)
server/replit_integrations/chat/storage.ts - Chat storage interface
client/src/App.tsx    - Root component with sidebar layout and i18n provider
client/src/main.tsx   - Entry point with i18n initialization
client/src/lib/i18n.ts - i18n configuration with locale detection and RTL support
client/src/locales/   - Translation files (en-US/common.json, ar-SA/common.json)
client/src/pages/     - Agent (primary), Projects, Dashboard, TaskDetail, AuditLogs, Policies, Incidents, Settings, VoiceConsole, Authority, Upgrades, Memory
client/src/components/ - StatusBadge, AppSidebar (with i18n labels + incident counter), ThemeProvider
```

## Database Tables
- **tasks** - Core task records with scope, constraints, acceptance criteria, checksum
- **execution_plans** - Detailed execution plans with steps, risk scores, rollback procedures
- **approvals** - Phase A (plan) and Phase B (execute) approval records
- **command_runs** - Individual command execution records with stdout/stderr/exit codes
- **incidents** - Drift, tamper, policy violation, and runtime incident tracking
- **nonce_store** - Used nonces for replay protection on execution tokens
- **audit_logs** - Append-only audit trail with hash-chained integrity
- **policies** - Policy rules (allowlist, denylist, classifier)
- **voice_sessions** - Voice command session records with transcript and governance state
- **authority_profiles** - Supreme owner governance profiles with verification status
- **upgrade_requests** - System upgrade request lifecycle (DRAFT -> PLANNED -> APPROVED -> APPLIED)
- **memory_entries** - Episodic memory entries with tags, pinning, and archiving

## API Endpoints
- Tasks: GET/POST /api/tasks, GET /api/tasks/:id
- Two-phase approval: POST /api/tasks/:id/(plan|approve-plan|approve-execute|execute|reject|stop|change-request)
- Legacy: POST /api/tasks/:id/confirm (combines both phases)
- Emergency: POST /api/emergency-stop
- Audit: GET /api/audit-logs, GET /api/audit-logs/export
- Policies: GET/POST /api/policies, PATCH /api/policies/:id
- Incidents: GET /api/incidents
- Evidence: GET /api/tasks/:id/evidence
- Voice: GET /api/voice/sessions, POST /api/voice/session/(start|stop|cancel|parse)
- Authority: GET /api/authority/status, POST /api/authority/verify
- Upgrades: GET /api/upgrades, POST /api/upgrades/(request), POST /api/upgrades/:id/(plan|approve|apply)
- Memory: GET /api/memory, POST /api/memory/(ingest|recall|pin|archive)

## i18n Configuration
- Locale storage: localStorage key "ice-locale" (default: "en-US")
- Settings storage: localStorage key "ice-settings"
- RTL: Automatically set on document.documentElement.dir based on locale
- Supported locales: en-US (English), ar-SA (Arabic)
- Translation files: client/src/locales/{locale}/common.json

## PWA Support
- Manifest at `client/public/manifest.json` with standalone display mode
- Service worker at `client/public/sw.js` with network-first caching (skip API routes)
- Install prompt via `usePWA` hook in `client/src/hooks/use-pwa.ts`
- Install button in header (appears when browser offers install prompt)
- Meta tags in `client/index.html` for Apple/Android web app support

## Animated Widget Avatar
- `client/src/components/widget-avatar.tsx` - SVG-based animated mascot
- States: idle (breathing), thinking (swaying), processing (spinning), success (celebrate), error (shake), listening (pulse)
- Time-of-day color adaptation: morning (green/gold), afternoon (teal/blue), evening (indigo/pink), night (purple)
- Full/Mini variants used in FAB, minimized pill, expanded header, and message bubbles
- CSS keyframe animations in `client/src/index.css` (ice-breathe, ice-think, ice-process, etc.)

## Authentication & Admin Approval
- **Provider**: Replit Auth (OpenID Connect) with Google, GitHub, email/password support
- **Session**: express-session backed by connect-pg-simple (PostgreSQL sessions table)
- **Auth files**: `server/replit_integrations/auth/` (replitAuth.ts, routes.ts, storage.ts, index.ts)
- **Hook**: `client/src/hooks/use-auth.ts` — useAuth() returns { user, isLoading, isAuthenticated, isApproved, isPending, isRejected, isAdmin, needsCode, logout }
- **User model**: `shared/models/auth.ts` — users table (id, email, firstName, lastName, profileImageUrl, status, approvalCode, isAdmin)
- **Approval Flow**: 
  1. First user to register becomes admin (auto-approved)
  2. Subsequent users start with status "pending" and see PendingApproval page
  3. Admin approves → generates 8-char hex code, status becomes "approved_pending_code"
  4. User enters code → status becomes "approved", gains full access
  5. Admin can reject → status becomes "rejected", user sees Access Denied page
- **Server-side enforcement**: Global middleware checks isAuthenticated + isApproved on all API routes except auth/login/showcase
- **Admin panel**: /admin page (admin-only) for user management with approve/reject/code-display
- **Auto-polling**: Pending users' page polls /api/auth/user every 5s to detect status changes
- **Data isolation**: conversations.userId column, all chat API routes verify ownership before access
- **Protected routes**: All /api routes require isAuthenticated + isApproved middleware (except open routes)
- **User menu**: Avatar + name + logout button in app header

## Landing Page Animation
- Star shape morphs into ICE text via 20 bezier curves
- 16-second animation cycle: star idle → morph to ICE text → hold → morph back
- Star state: 5-pointed star with orbital arcs, breathing + rotation
- ICE state: letters I, C, E with decorative accents, near-zero drift for readability
- Pastel gradient background (pink→lavender→cyan), Datalands-inspired aesthetic

## Security
- **Shell commands**: Pattern blocklist + regex blocklist for dangerous commands (rm chaining, pipe-to-shell, sudo/su)
- **SQL safety**: Always-blocked operations (DROP DATABASE/SCHEMA, ALTER SYSTEM, GRANT/REVOKE); DELETE/UPDATE require WHERE clause
- **File system**: Path traversal protection via path.resolve() checks against WORKSPACE root
- **Voice/camera cleanup**: useEffect cleanup stops recognition and camera stream on component unmount

## ICE Entity (Proactive AI)
- **Hook**: `client/src/hooks/use-ice-entity.ts` — manages camera stream, continuous speech recognition, text-to-speech
- **Overlay**: `client/src/components/ice-entity-overlay.tsx` — draggable floating panel with live camera, mic/speaker status, voice bars
- **Auto-start**: Camera + mic + TTS activate when user starts first conversation
- **Proactive greeting**: ICE speaks welcome message in detected language on activation
- **Voice input**: Continuous speech recognition auto-sends transcribed text after 2s silence
- **TTS responses**: AI responses spoken aloud via Web Speech API (cleanTextForSpeech strips markdown)
- **Floating overlay**: Draggable, minimizable, hideable panel showing camera feed, status indicators, transcript
- **States**: minimized pill (drag handle + avatar + status dots), expanded panel (camera + controls), hidden (FAB button)

## Recent Changes
- 2026-02-09: ICE Entity system — auto-start camera/mic/TTS on conversation start; proactive AI greeting; continuous voice recognition with auto-send; TTS for AI responses; draggable floating overlay with live camera feed, speaking animation, transcript display; bilingual entity translations
- 2026-02-09: UX enhancements — quick example prompts grid on Agent page for new users; public Showcase page at /showcase displaying all user projects; browser notification system (use-notifications.ts hook) alerts on task completion when tab is not focused; notification bell toggle in agent header; PWA improvements (offline.html fallback page, 192px icon, improved service worker cache, OG meta tags); bilingual translations for all new features
- 2026-02-09: Landing page redesign — neural network ↔ `<ICE/>` code tag morphing animation; strengthened shell command safety (regex patterns for chained rm, pipe-to-shell); SQL safety (blocked DROP DATABASE/SCHEMA/GRANT/REVOKE, WHERE required for DELETE/UPDATE); voice/camera cleanup on unmount
- 2026-02-09: Omnipotent upgrade — expanded from 10 to 24 tools (added web_fetch, http_request, run_sql, edit_file, delete_path, move_rename, copy_path, download_file, install_packages, run_javascript, run_python, file_info, find_files); voice input with speech recognition; per-user project isolation; governance prompt for fully autonomous omnipotent entity; 15 max tool rounds; all-language code support
- 2026-02-09: Free models upgrade + project builder — replaced all paid models with 15 free models (DeepSeek R1/V3, GPT-OSS 120B/20B, Qwen3 Coder 480B, NVIDIA Nemotron, Trinity, Llama, GLM, Gemma, etc.); added 3 new tools (create_project, package_project, list_projects); projects page with file browser and ZIP download; enhanced governance prompt for professional project building
- 2026-02-09: User analytics system — tracks user count, locations (country/city via ipapi.co), locale/timezone auto-detection, login count, interests; analytics dashboard at /analytics with breakdown charts and user list
- 2026-02-09: Multi-user authentication with Replit Auth (OIDC), landing page for logged-out users, user profile display, per-user data isolation for conversations, ownership verification on all conversation/message routes
- 2026-02-09: Animated widget avatar with state-based animations and time-of-day color themes; PWA support for app installation on devices
- 2026-02-09: Autonomous AI entity upgrade — 7-tool execution framework (shell, file ops, code analysis, search, system info), multi-turn tool-calling loop via OpenRouter, SSE streaming with typed events, inline tool execution rendering, enhanced governance prompt, safety constraints (blocked commands, path traversal, timeouts)
- 2026-02-09: Bilingual upgrade with Arabic/English i18n, RTL support, Voice Console, Authority Console, Upgrade Console, Memory Console, Settings page, 4 new database tables, comprehensive API routes with audit logging
- 2026-02-09: Production-grade upgrade with two-phase approval, HMAC-SHA256 signed tokens, drift detection, incident tracking, evidence export, 0-100 risk scale, and comprehensive seed data
- 2026-02-09: Initial MVP implementation with full task lifecycle, audit logging, policy engine
