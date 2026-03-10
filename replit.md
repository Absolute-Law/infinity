# Infinity Platform — Autonomous Meta-Agent Orchestration Platform

## Overview
Infinity Platform is a production-grade, bilingual (Arabic/English) command-driven execution system designed for complex projects. It features a web-based command center with a two-phase approval workflow, cryptographic integrity verification, drift detection, incident tracking, full audit trails, and a voice command interface. The platform utilizes an omnipotent autonomous AI agent with over 28 tools for comprehensive system control, supporting all major programming languages and offering 14 project templates. It provides a zero-API-cost solution by leveraging 8+ free AI models via Groq (primary) and other fallback providers. Key ambitions include supreme authority governance, self-upgrade management, and episodic memory recall for robust and secure project execution.

## User Preferences
- **Language**: ALL outputs, reports, and communication MUST be in Arabic only. No English responses.
- **Communication style**: I prefer detailed explanations and clear communication regarding major changes or decisions.
- **Workflow**: I want an iterative development process.
- **Interaction**: Ask before making major changes to the codebase or project structure.
- **Codebase changes**: Do not make changes to folder `server/replit_integrations/auth/` and file `shared/models/auth.ts` without explicit approval.

## System Architecture
The system employs a React + TypeScript frontend built with Vite, TanStack Query, Wouter routing, Shadcn UI, and Tailwind CSS. The backend is an Express.js REST API, utilizing PostgreSQL with Drizzle ORM for data management. Internationalization is handled by react-i18next, supporting en-US and ar-SA locales with automatic RTL layout switching. Security is enforced with HMAC-SHA256 signed execution tokens and nonce-based replay protection. The UI defaults to dark mode with an option for light mode.

**Design System:**
- **Color Palette**: Luxury Dark Gold theme — primary gold `hsl(43, 85%, 52%)` with deep amber accents on near-black backgrounds
- **Typography**: Jost (body/UI), Bodoni Moda (display/serif headings), JetBrains Mono (code/terminal)
- **Visual Style**: Glassmorphism with gold glow effects, animated gold shimmer text, premium dark-first aesthetic

**Key Technical Implementations & Features:**
- **ICE (آيس) — أنثى رقمية عاشقة**: ICE is a female digital entity that discusses ideas with the user, improves them, then builds. She uses feminine Arabic grammar.
- **All-Language Code Support**: Supports execution and management of code in JavaScript/TypeScript, Python, Go, Rust, C/C++, Java, C#, PHP, Ruby, Dart, Lua, Bash, and SQL.
- **Project Building**: Can create projects from 14 templates or from scratch. Projects can be packaged as ZIP, live-previewed, and deployment configurations are auto-generated.
- **Safety Features**: Includes a blocked commands list, path traversal protection, command timeouts, per-user project isolation, and governance rules.
- **Streaming**: Server-Sent Events (SSE) provide real-time rendering of tool execution and orchestration progress, including `workflow_step` events and token usage.
- **Workflow Panel & Token Counter**: Real-time panel showing ICE's execution steps and token usage.
- **Trust & Honesty Law**: System prompt enforces absolute honesty; deception leads to immediate shutdown.
- **Task Lifecycle**: Tasks transition through states: pending, planning, planned, confirming, executing, completed/failed/stopped/rejected/halted.
- **Two-Phase Approval**: A critical workflow requiring plan approval (Phase A) and execution approval (Phase B).
- **Risk Scoring**: Tasks are assigned a risk score from 0-100.
- **Universal View (Single-Screen Architecture)**: The entire app is a single screen, with ICE (AgentPage) as the background and other pages opening as floating glass-morphism windows.
- **Absolute Compass™**: A floating golden compass button at the bottom-center of the screen, providing navigation to 4 directional sections (North=Create, East=Build, South=Monitor, West=Control) with ICE at the center.
- **Panel Window System**: Pages opened from the compass appear as floating windows, blurring ICE behind them.
- **UI/UX**: Bilingual UI (Arabic/English) with automatic RTL support, dark mode, responsive design, and a canvas-based animated infinity symbol.
- **PWA Support**: Includes a manifest, service worker, and install prompt.
- **Authentication & Admin Approval**: Uses Replit Auth (OpenID Connect). First user is admin; subsequent users require approval.
- **Persistent Memory System**: Automatically summarizes conversations and records tool executions, injecting context into the AI's system prompt.
- **Infinity Entity (Proactive AI)**: Manages camera stream, continuous speech recognition, and TTS. Uses Groq Orpheus for TTS with female Arabic and English voices.
- **Color Theme System**: 8 preset color themes that dynamically update CSS variables. Themes persist in `localStorage`.
- **ICE Bridge System**: Allows any page to send prompts to ICE via `useICEBridge().askICE(prompt)`.
- **App Converter Engine**: Cross-platform converter UI for file/URL input, Web/Desktop/Mobile target selection, accessible from the compass.
- **ICE Full Platform Awareness**: System prompt includes a complete map of all 29 pages, allowing ICE to suggest navigation.
- **Preview Panel**: Split-screen browser-like preview pane that renders HTML/React/Vue code blocks from ICE responses in a sandboxed iframe or displays URL-based project previews.
- **Workflow Bar**: Auto-shows at bottom of screen when user starts typing, displaying model selector, provider badges, streaming progress bar, agent status, TTS, and mic toggles.
- **Admin Dashboard**: A comprehensive 4-tab dashboard with 25+ stat cards, real-time metrics, and user management.
- **Admin Superpowers**: Includes 12 advanced features for system monitoring and management (e.g., Behavioral DNA Fingerprinting, Predictive Command Intelligence).
- **RAG Knowledge Base System**: Allows uploading documents for auto-chunking and keyword-indexing, providing relevant context and source citations.
- **Infinity Model (v3.0)**: A custom multi-layered AI orchestration engine with a 7-stage processing pipeline, 4 modes, 6 auto-detected domains, multi-model ensemble, bilingual domain prompts, and response quality scoring.

**Three-Entity Architecture:**
1.  **ICE (آيس) — واجهة المحادثة والقيادة**: The user-facing conversational AI entity, a female digital being that discusses and refines ideas, then sends instructions to Infinity Engine.
2.  **Infinity Engine — محرك التنفيذ والبناء**: The autonomous execution and project-building engine, receiving instructions from ICE and executing them with 8 specialized sub-engines and a DAG-based workflow.
3.  **ICE Omega — المحرك المعرفي والحارس**: The cognitive backbone and guardian, providing 27 "Inventions" across cognitive, defense, production, and physical categories, used by both ICE and Infinity Engine.

## External Dependencies
- **LLMs (8 Free Providers — Auto-Fallback Chain)**:
    - **Primary**: Groq
    - **Fallback 1**: Cerebras
    - **Fallback 2**: Chutes.ai
    - **Fallback 3**: SambaNova
    - **Fallback 4**: OpenRouter (free models enforced)
    - **Fallback 5**: Google AI Studio
    - **Fallback 6**: HuggingFace
    - **Fallback 7**: Local AI
- **Translation**: Google Translate (unofficial API).
- **Knowledge**: Wikipedia REST API.
- **Search**: DuckDuckGo Instant Answer API.
- **Weather**: Open-Meteo API.
- **Database**: PostgreSQL.
- **Authentication**: Replit Auth (OpenID Connect).
- **Internationalization**: react-i18next.
- **UI Components**: Shadcn UI, Tailwind CSS.
- **Routing**: Wouter.
- **State Management**: TanStack Query.
- **Voice/Speech**: Groq Orpheus TTS (primary), Web Speech API (browser fallback).
- **Geolocation**: ipapi.co.