# Infinity AI — Autonomous Meta-Agent Orchestration Platform

## Overview
Infinity is a production-grade, bilingual (Arabic/English) command-driven execution system designed for complex projects. It provides a web-based command center with capabilities including a two-phase approval workflow, cryptographic integrity verification, drift detection, incident tracking, full audit trail, and a voice command interface. The system features an omnipotent autonomous AI agent with 28+ tools for total system control, supporting all major programming languages and project building with 14 templates (including AI/ML, mobile-native, system-tool). It offers a zero-API-cost solution utilizing 8+ free AI models via Groq (primary) including Llama 3.3 70B, Llama 4 Scout/Maverick (vision), Kimi K2, Llama 3.1 8B, GPT-OSS 120B, Qwen3 32B, Allam 2 7B (Arabic), with OpenRouter and Google AI as fallback providers. Key ambitions include providing supreme authority governance, self-upgrade management, and episodic memory recall to ensure robust and secure project execution.

## User Preferences
- **Language**: ALL outputs, reports, and communication MUST be in Arabic only. No English responses.
- **Communication style**: I prefer detailed explanations and clear communication regarding major changes or decisions.
- **Workflow**: I want an iterative development process.
- **Interaction**: Ask before making major changes to the codebase or project structure.
- **Codebase changes**: Do not make changes to folder `server/replit_integrations/auth/` and file `shared/models/auth.ts` without explicit approval.

## System Architecture
The system is built with a React + TypeScript frontend utilizing Vite, TanStack Query, Wouter routing, Shadcn UI, and Tailwind CSS. The backend is an Express.js REST API, and data is managed with PostgreSQL using Drizzle ORM. Internationalization is handled by react-i18next, supporting en-US and ar-SA locales with automatic RTL layout switching. Security features include HMAC-SHA256 signed execution tokens with nonce-based replay protection. The UI defaults to dark mode with a light mode toggle.

**Key Technical Implementations & Features:**
- **Infinity Agent & Chief Engineer Orchestrator**: The Chief Engineer is the core entity of the system — an omnipotent orchestrator with full access to all 32+ tools. It manages 8 specialized worker agents: Coder (Qwen3 32B), Architect (DeepSeek R1 70B), UI/UX Designer (Llama 3.3 70B), Mobile App Designer (Llama 3.3 70B), Reasoner (DeepSeek R1 70B), Creative (Llama 3.3 70B), Data (Qwen3 32B), and Researcher (Gemma2 9B). All models powered by Groq (primary) with OpenRouter/Google AI fallback. Complex tasks are automatically decomposed into subtasks, each assigned to the best-fit agent with dynamic model switching. SSE events stream real-time orchestration progress. The agent supports multi-turn tool-calling loops (up to 15 rounds).
- **All-Language Code Support**: The system can execute and manage code in a wide array of languages including JavaScript/TypeScript, Python, Go, Rust, C/C++, Java, C#, PHP, Ruby, Dart, Lua, Bash, and SQL.
- **Project Building**: Infinity can create projects from 14 templates (empty, html, node, react, python, game-html, api, fullstack, dashboard, ecommerce, mobile-pwa, ai-ml, mobile-native, system-tool) within `projects/{userId}/`, or build freely from scratch using the empty template + write_file. Projects can be packaged as ZIP for download, previewed live in-browser, and have deployment configs (Dockerfile, docker-compose.yml, nginx.conf, .env.example, DEPLOY.md) auto-generated via the `generate_deploy_files` tool.
- **Safety Features**: Includes a blocked commands list, path traversal protection, command timeouts, per-user project isolation, and governance rules. SQL safety includes blocking critical operations and requiring WHERE clauses for DELETE/UPDATE.
- **Streaming**: Server-Sent Events (SSE) with typed events (token, tool_call, tool_result, done, error) enable real-time rendering of tool execution.
- **Task Lifecycle**: Tasks progress through states: pending -> planning -> planned -> confirming -> executing -> completed/failed/stopped/rejected/halted.
- **Two-Phase Approval**: A critical workflow requiring Phase A (plan approval) and Phase B (execution approval) before execution with a signed token.
- **Risk Scoring**: Tasks are assigned a risk score from 0-100 (LOW <40, MEDIUM 40-69, HIGH 70+).
- **UI/UX**: Bilingual UI (Arabic/English) with automatic RTL support, dark mode by default, and a responsive design.
- **Animated Infinity Logo**: A canvas-based animated infinity symbol (∞) in `client/src/components/widget-avatar.tsx` renders in gold tones with state-responsive animations (idle, thinking, processing, success, error, listening). No face/eyes/mouth — purely geometric.
- **PWA Support**: Includes a manifest, service worker for network-first caching, and an install prompt.
- **Authentication & Admin Approval**: Uses Replit Auth (OpenID Connect). The first user is admin; subsequent users require admin approval via a generated code. Global middleware enforces authentication and approval on most API routes.
- **Persistent Memory System**: Automatically summarizes conversations exceeding 30 messages using an LLM. Action logs record all tool executions. Summaries and action logs are injected into the AI's system prompt for enhanced context.
- **Infinity Entity (Proactive AI)**: Manages camera stream, continuous speech recognition, and Google TTS. An overlay provides a draggable floating panel with live camera, mic/speaker status, and voice bars. It activates on the first conversation with a proactive greeting.
- **Landing Page**: Clean minimal black background with gold shimmer typography. No decorative shapes or animations. Feature cards, stats section, and CTA in gold/black theme.
- **Admin Dashboard**: Comprehensive 4-tab dashboard (Overview/Users/System/Superpowers) with 25+ stat cards, real-time metrics (15s refresh), progress bars, user management with approve/reject/code-copy actions. API endpoint queries 20+ tables concurrently.
- **Admin Superpowers** (12 revolutionary features):
  1. **Behavioral DNA Fingerprinting**: Generates unique per-user behavioral fingerprints from command patterns, tool usage, risk affinity, timing, diversity. Visualized as color DNA strands with anomaly detection.
  2. **Predictive Command Intelligence (PCI)**: N-gram sequence modeling + temporal + frequency analysis to predict next likely admin/user actions with confidence scores.
  3. **Neural Threat Matrix**: Autonomous z-score anomaly detection across 6 signals (activity spikes, risk escalation, error frequency, failure rate, rare tools, incident density). Visual threat ring.
  4. **System Pulse Waveform**: 24h animated heartbeat visualization of system activity with hourly event bars, error highlighting, and anomaly detection via standard deviation analysis.
  5. **Temporal Drift Analyzer**: Compares current 7-day behavioral patterns against 30-day baseline to detect drift in action rates, risk levels, error rates, execution success, and tool diversity.
  6. **Command Topology Map**: Interactive force-directed network graph showing relationships between users, tools, and command outcomes with weighted edges and sized nodes.
  7. **Cognitive Load Heatmap**: 7-day × 24-hour thermal grid visualizing system cognitive complexity, weighted by action count, task complexity, risk scores, and error frequency.
  8. **AI Forensics Timeline**: Chronological 48h event replay merging actions, tasks, audits, and incidents with burst-detection anomaly markers and severity-coded entries.
  9. **Swarm Intelligence Monitor**: Collective behavior analysis treating all users as a swarm organism. Measures cohesion (cosine similarity), synchrony (hour overlap), diversity, momentum, and Shannon entropy.
  10. **Self-Evolution Engine**: Generation tracking, performance analysis, weakness identification, and capability improvement with before/after metrics.
  11. **Knowledge Galaxy**: SVG star map of persistent knowledge nodes with category coloring, tag-based connections, and confidence scoring.
  12. **Autonomous Healing Matrix**: Error diagnosis with retry/fallback/decompose/simplify strategies, prevention rule learning, and heal rate tracking.

## Recent Changes
- **Feb 16, 2026**: Added **Local AI Provider** — support for connecting local AI models (LM Studio, Ollama) via OpenAI-compatible API. Set `LOCAL_AI_URL` env var to your local/tunneled endpoint. Local model is available as "Local AI" in model selector, tried first when selected, and used as last-resort fallback. Supports any model served locally. Added `LOCAL_AI_MODEL` env var for model name override.
- **Feb 14, 2026**: Transformed **Terminal page** from raw WebSocket bash shell to **AI-powered terminal** — commands now route through Infinity Agent with SSE streaming. Shows tool calls, results, orchestration events with ANSI colors. Added Clear/New Session buttons.
- **Feb 14, 2026**: Complete **Arabic localization** — all hardcoded English strings replaced with i18n translation keys across 9+ pages. Added 90+ translation keys to ar-SA and en-US locales.
- **Feb 13, 2026**: **Critical Model Fix** — Replaced dead primary model `meta-llama/llama-3.3-70b-versatile` (Groq returned 404) with `moonshotai/kimi-k2-instruct` across all code (routes.ts, infinity-model.ts, agent registries, retry lists). Fixed SSE stream buffer splitting bug (partial chunks were lost). Added empty response protection on backend and frontend. Improved error display instead of silent failures.
- **Feb 13, 2026**: Built custom **Infinity Model v2.0** (`server/infinity-model.ts`) — a multi-layered AI orchestration engine with 7-stage processing pipeline (input normalization → context assembly → domain prompt selection → primary model call → self-critique → refinement → final output), 4 modes (standard/deep/quick/ensemble), 6 auto-detected domains (coding/reasoning/creative/data/research/general), multi-model ensemble with judge synthesis, bilingual domain prompts (Arabic/English), response quality scoring (relevance/completeness/accuracy/clarity), and streaming support. API endpoints: `/api/infinity-model/chat` (SSE), `/api/infinity-model/quick`, `/api/infinity-model/info`. Home page updated to showcase the model.
- **Feb 13, 2026**: Implemented Smart Retry + Exponential Backoff system (6 attempts: 3s→6s→12s→25s→50s→80s) with automatic model rotation and multi-provider fallback. Replaced decommissioned models (DeepSeek R1, Gemma2 9B) with Kimi K2 and Llama 3.1 8B. Added GPT-OSS 120B, Allam 2 7B to model pool. Removed small-context models (qwen3-32b, qwq-32b) from agent registries.
- **Feb 13, 2026**: Complete visual redesign — premium black/gold aesthetic. Removed all faces, decorative shapes, and weird colors. Widget avatar replaced with animated infinity symbol (canvas-drawn, no face). Landing page stripped to minimal black background with gold shimmer text. Home page redesigned with terminal output area and command input. Color scheme: pure black (#050505) backgrounds, gold accents (hsl 43 80% 55%), silver secondaries. All violet/purple tones removed.
- **Feb 13, 2026**: Complete rebrand from "ICE" to "Infinity" — all files, DB tables (infinity_jobs, infinity_agents), API routes (/api/infinity/*), UI text, translations (en-US, ar-SA), PWA manifest, index.html meta tags, and documentation updated. Old ice-* files deleted.

## Key File Mappings (Post-Rebrand)
- `server/infinity-model.ts` — Custom Infinity Model AI Engine (v2.0) — routing, pipeline, ensemble, self-critique
- `server/infinity-engine.ts` — Core Infinity Supreme Engine
- `server/infinity-worker.ts` — Background job worker
- `server/infinity-routes.ts` — API route registration
- `client/src/pages/infinity-engine.tsx` — Engine UI page
- `client/src/components/infinity-entity-overlay.tsx` — Entity overlay component
- `client/src/hooks/use-infinity-entity.ts` — Entity hook

## External Dependencies
- **LLMs (Multi-Provider)**: Primary: Groq (8+ models — Llama 3.3 70B, Llama 4 Scout/Maverick, Kimi K2, Llama 3.1 8B, GPT-OSS 120B, Qwen3 32B, Allam 2 7B — ultra-fast inference). Fallback 1: OpenRouter (5 free models). Fallback 2: Google AI Studio (Gemini 2.0 Flash). Fallback 3: Local AI (LM Studio / Ollama via `LOCAL_AI_URL` env var). System auto-falls through providers when rate-limited. Note: DeepSeek R1 and Gemma2 9B were decommissioned by Groq (Feb 2026) and replaced with Kimi K2 and Llama 3.1 8B.
- **Translation**: Google Translate (unofficial API, free, 100+ languages, auto language detection)
- **Knowledge**: Wikipedia REST API (free, no API key, 300+ languages)
- **Search**: DuckDuckGo Instant Answer API (free, no API key)
- **Weather**: Open-Meteo API (free, no API key, 10,000 requests/day)
- **Database**: PostgreSQL
- **Authentication**: Replit Auth (OpenID Connect)
- **Internationalization**: react-i18next
- **UI Components**: Shadcn UI, Tailwind CSS
- **Routing**: Wouter
- **State Management**: TanStack Query
- **Voice/Speech**: Google TTS (proxied via backend `/api/tts`), Web Speech API (fallback)
- **Geolocation**: ipapi.co (for user analytics)
