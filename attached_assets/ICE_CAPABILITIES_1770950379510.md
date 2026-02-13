# ICE System Specification

**Document Type:** Engineering System Specification
**System:** ICE — Infinite Control Everywhere
**Version:** 2.1.0
**Classification:** Internal Technical Reference

---

## 1. ICE Definition

### 1.1 What ICE Is

ICE (Infinite Control Everywhere) is the **meta-agent orchestration intelligence** that governs the entire execution lifecycle of software engineering tasks within the platform. It is not a single model, not a chatbot, and not a user-facing application. ICE is the decision-making and coordination layer that sits between human intent and machine execution. It receives a high-level instruction, decomposes it into a directed acyclic graph (DAG) of steps, selects and dispatches specialized agents, monitors their outputs, verifies correctness, handles failures, and produces auditable artifacts — all without requiring further human intervention after the initial instruction.

ICE operates as a **singleton cognitive engine** (`IceSupremeEngine`) instantiated once per server process. Every request that enters the system passes through ICE's routing, planning, and verification pipeline before any agent writes a single byte to disk. ICE owns the execution contract: it decides what gets built, which agent builds it, what quality threshold must be met, and whether the final output is accepted or rejected.

### 1.2 Why ICE Exists

Traditional software development automation tools operate as isolated utilities — a code generator here, a linter there, a security scanner elsewhere. These tools share no context, have no memory, and cannot coordinate. ICE exists to solve this coordination problem. It provides a unified intelligence layer that:

1. **Decomposes ambiguity into structure.** A human instruction like "build a REST API for user management" contains implicit requirements (authentication, validation, error handling, database schema, tests). ICE's Reasoning Engine extracts these implicit requirements and converts them into explicit, executable steps.

2. **Enforces sequential correctness.** Code cannot be reviewed before it is written. Security cannot be scanned before code exists. Deployment cannot happen before tests pass. ICE's DAG planner enforces these dependencies automatically through step ordering and gating.

3. **Maintains institutional memory.** Every execution produces lessons — which patterns failed, which approaches succeeded, which security vulnerabilities recurred. ICE's Memory Manager persists these lessons and recalls them in future executions, preventing repeated mistakes.

4. **Guarantees auditability.** Every decision ICE makes is logged in a hash-chain audit trail. Each entry contains the action, the engine that performed it, the input, the output, and a SHA-256 checksum linked to the previous entry. This chain is cryptographically verifiable and tamper-evident.

### 1.3 Architectural Distinction: Five Entities

The system contains five distinct entities that must not be confused:

| Entity | Role | Scope | State Ownership |
|--------|------|-------|-----------------|
| **Platform** | Infrastructure host. Provides HTTP server, database connections, authentication, file storage, WebSocket transport. | Global | Server process, DB connections, session cookies |
| **Backend** | Data access layer. Exposes tRPC procedures for CRUD operations on projects, tasks, agents, configurations. | Per-request | Database rows, query results |
| **Agents** | Specialized LLM-powered workers. Each agent has a single responsibility (plan, code, review, scan). Agents do not decide when to run or what to work on. | Per-invocation | None — agents are stateless functions |
| **User** | Human operator. Provides the initial instruction and receives the final artifacts. The user does not interact with agents directly. | Session | Authentication state, preferences |
| **ICE (Meta-Agent)** | The orchestration intelligence. Receives user intent, builds execution plans, dispatches agents, verifies outputs, manages memory, enforces safety, and produces the final decision (COMPLETED or FAILED). | Per-execution + persistent memory | DAG state, audit chain, memory store, engine statistics |

ICE is the only entity with persistent cognitive state. Agents are invoked and discarded. The platform is infrastructure. The backend is plumbing. The user is the initiator. ICE is the intelligence.

---

## 2. Layered Architecture

ICE operates through seven distinct layers. Data flows downward from the Interface Layer to the Persistence Layer during execution, and upward from the Persistence Layer to the Verification Layer during validation. Each layer has a single responsibility, defined inputs, defined outputs, and exclusive state ownership.

### 2.1 Interface Layer (Input Interpretation)

**Responsibility:** Accept raw human input and normalize it into a structured execution request. The Interface Layer does not execute anything — it translates.

**Inputs:**
- Raw text command (string)
- Input type classification: `TEXT | VOICE | IMAGE | VIDEO | URL | FILE`
- Optional metadata (project context, user preferences, language)

**Outputs:**
- Normalized `MasterInput` object containing: `type`, `content`, `metadata`
- Routed to the appropriate engine via `routeToEngine()` based on keyword analysis

**State Ownership:** None. The Interface Layer is stateless. It transforms and forwards.

**Processing Logic:** The `routeToEngine()` method in `IceSupremeEngine` performs regex-based classification of the input text. Planning keywords (`خطة`, `plan`, `workflow`) route to the PLANNING engine. Code keywords (`كود`, `code`, `debug`, `fix`) route to the CODING engine. Verification keywords (`اختبار`, `test`, `verify`) route to the VERIFICATION engine. Each routing decision includes a confidence score (50–90%). For inputs exceeding 200 characters, the default routing is REASONING (complex analysis first). For shorter inputs, the default is CODING (actionable execution).

### 2.2 Orchestration Layer (ICE Core)

**Responsibility:** The central decision-making layer. Receives normalized input from the Interface Layer, builds the execution DAG, selects models, dispatches agents, monitors progress, and makes the final accept/reject decision.

**Inputs:**
- `MasterInput` from Interface Layer
- Current memory state (pinned memories, lesson-learned entries, solution-reuse entries)
- Current audit chain state
- Agent configuration (per-user model selections from `agent_configs` table)

**Outputs:**
- Execution DAG (`DAGStep[]`) with dependencies, risk levels, and success criteria
- Agent dispatch commands (which agent, which model, which input)
- Final decision: `done` or `failed` with summary
- Updated memory entries and audit chain

**State Ownership:** This layer owns the DAG execution state, the in-memory audit chain (up to 200 entries with hash-chain integrity), the memory store (up to 500 entries with importance-based eviction), and engine statistics (call counts per engine type).

**Key Components:**
- `IceSupremeEngine` (singleton) — the cognitive core
- `MasterAgent` (ICE Omega) — the dispatch coordinator
- `modelRouter` — 4-layer model routing system
- `TaskExecutor` — execution progress tracker

### 2.3 Agent Layer (Specialized Workers)

**Responsibility:** Execute specific, bounded tasks as directed by the Orchestration Layer. Agents are stateless functions — they receive input, invoke an LLM with a specialized system prompt, parse the structured JSON response, and return the result. Agents never decide when to run, what to work on, or whether to retry.

**Inputs:**
- Task-specific context (project name, description, existing files, plan)
- LLM system prompt defining the agent's role and output schema
- `response_format` with `json_schema` for structured output

**Outputs:**
- Structured JSON matching the agent's output contract
- Written artifacts (files in workspace)

**State Ownership:** None. Agents are invoked per-task and discarded. All persistent state is managed by the Orchestration Layer.

### 2.4 Execution Layer (Worker Runtime)

**Responsibility:** The runtime environment that processes queued jobs and tasks. The Worker is a separate Node.js process that polls the database for QUEUED items, claims them atomically, and executes the full agent pipeline (Planner → Coder → Reviewer → Security → ICE Meta).

**Inputs:**
- QUEUED tasks from the `tasks` table (polled every 2 seconds)
- QUEUED jobs from the `jobs` table (polled every 3 seconds)
- Project metadata from the `projects` table
- Agent configurations from the `agent_configs` table

**Outputs:**
- Workspace files (written to `workspaces/{projectId}/`)
- Task status transitions: `QUEUED → RUNNING → COMPLETED | FAILED`
- WebSocket relay events: `job.status`, `terminal.append`, `agent.event`
- Retry re-queuing when `attemptCount < maxRetries`

**State Ownership:** The Worker owns the execution lock (`lockedBy` field) and the attempt counter. It does not own the task definition or the project state — those belong to the Persistence Layer.

**Dual Poll Architecture:** The Worker runs a single event loop with two independent polling intervals. Task polling occurs every 2,000ms and processes items from the Task Registry (the newer, richer execution path). Job polling occurs every 3,000ms and processes items from the Job Queue (the legacy execution path with replay support). Both paths converge on the same agent pipeline.

### 2.5 Artifact Layer (Filesystem Workspace)

**Responsibility:** Manage the physical file artifacts produced by agent execution. Each project has an isolated workspace directory. Each execution replay has a subdirectory within the project workspace.

**Inputs:**
- Write commands from agents (via `writeWorkspaceFile()` and `workspace.writeFile()`)
- Read commands from agents and the export system

**Outputs:**
- Files on disk: source code, plans, reviews, security reports, deployment configs
- ZIP archives for export (via `zipWorkspace()`)
- Replay logs (via `appendReplayLog()`)

**State Ownership:** The Artifact Layer owns the filesystem state. It enforces security constraints:
- Path traversal prevention (blocks `..` and absolute paths)
- File size limit: 1MB per file
- File count limit: 500 files per workspace
- Extension allowlist: 50+ approved extensions covering all major programming languages, configuration formats, and documentation types

**Workspace Structure:**
```
workspaces/
  {projectId}/
    plan.md                    ← Planner output
    src/                       ← Coder output (source files)
    review.md                  ← Reviewer output
    security-report.md         ← Security Agent output
    execution-summary.md       ← ICE Meta output
    Dockerfile                 ← Auto-generated deployment
    docker-compose.yml         ← Auto-generated orchestration
    .env.example               ← Auto-generated environment template
    replay-{replayId}/         ← Replay-specific artifacts
      replay.log               ← Timestamped execution log
```

### 2.6 Persistence Layer (Database State)

**Responsibility:** Store all structured state that survives process restarts. The Persistence Layer is the source of truth for project status, task status, agent configurations, audit logs, memory entries, quality gates, risk reports, incidents, and policies.

**Inputs:**
- State mutations from the Orchestration Layer, Execution Layer, and administrative operations

**Outputs:**
- Query results for the Orchestration Layer (task status, agent configs, project metadata)
- Historical data for the Verification Layer (audit logs, quality gates, risk reports)

**State Ownership:** The Persistence Layer owns all durable state. Key tables:

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `tasks` | Task Registry — tracks every execution unit | status (PENDING→QUEUED→RUNNING→COMPLETED/FAILED), assignedAgent, input, output, attemptCount, maxRetries |
| `jobs` | Job Queue — legacy execution path with replay | status (QUEUED→PROCESSING→COMPLETED/FAILED), attempts, maxAttempts, lockedBy |
| `execution_steps` | Individual steps within a job | stepNumber, status, retries, maxRetries, dependsOn, successCriteria |
| `execution_replays` | Replay sessions grouping steps | totalSteps, completedSteps, status, totalDuration |
| `agent_configs` | Per-user model selection per agent | userId, agentKey, modelKey |
| `agents` | Agent registry with statistics | type, status, tasksCompleted, tasksFailed, successRate |
| `agent_logs` | Detailed agent execution logs | agentId, action, input, output, duration |
| `audit_logs` | Tamper-evident audit trail | actor, action, severity, checksum, prevChecksum |
| `memory_entries` | Persistent memory store | type, content, tags, importance, pinned |
| `quality_gates` | Quality checkpoints per project | gateName, gateType, status, score |
| `risk_reports` | Security risk assessments | totalRisks, highRisks, overallScore, recommendations |
| `incidents` | Runtime incidents and violations | type (DRIFT/VIOLATION/SECURITY/PERFORMANCE/SYSTEM), severity, status |
| `policies` | Governance rules | type (ALLOWLIST/DENYLIST/RATE_LIMIT/APPROVAL_REQUIRED), rules, enabled |
| `ethical_violations` | Ethical boundary violations | violationType, severity, details |

### 2.7 Verification Layer (Proof and Validation)

**Responsibility:** Validate that execution outputs meet defined criteria before marking tasks as COMPLETED. The Verification Layer operates both inline (during execution, via the Verification Engine) and post-hoc (via quality gates and risk reports).

**Inputs:**
- Step outputs from the Execution Layer
- Success criteria from the DAG plan
- Existing workspace files for cross-referencing

**Outputs:**
- Verification results: `PASS | FAIL | WARN | SKIP`
- Proof arrays (list of evidence strings)
- Integrity checksums (SHA-256)
- Quality gate scores (0–100)
- Risk report scores (0–100)

**State Ownership:** The Verification Layer owns the verification results and proof artifacts. It writes to `quality_gates` and `risk_reports` tables.

**Verification Checks:**
1. Output existence check — does the step produce non-empty output?
2. Criteria matching — does the output satisfy the defined `successCriteria`?
3. Integrity verification — SHA-256 checksum of the output for tamper detection
4. Cross-step validation — does the output reference expected artifacts from prior steps?

---

## 3. Internal Engines

ICE is composed of eight specialized engines, each responsible for a distinct cognitive function. The engines are methods on the `IceSupremeEngine` singleton class. Every engine invocation is logged in the audit chain with its engine type, input, output, and checksum.

### 3.1 Reasoning Engine (REASONING)

**Role:** Perform causal analysis, root-cause identification, and multi-step logical reasoning. This engine is the first to activate when ICE encounters a complex or ambiguous input.

**When It Activates:**
- Input contains analytical keywords (`تحليل`, `analyze`, `فكر`, `reason`, `لماذا فشل`)
- Input exceeds 200 characters (default routing for complex inputs)
- Failure recovery requires diagnosis

**Data Consumed:**
- Raw input text
- Complexity assessment (word count, code presence, multi-step indicators)
- Historical memory entries (lessons learned from prior failures)

**Data Produced:**
- `analysis`: Causal reasoning chain as a structured string
- `confidence`: Numerical confidence score (0–100)
- `reasoning`: Array of reasoning steps, each a complete sentence

**Internal Process:** The engine first assesses input complexity using a scoring function that considers word count (1 point per 20 words), code presence (+3 points), multi-step indicators (+2 points), and input length (+2 points for >1000 chars). It then identifies causal categories (error/failure, performance, security, architecture, data). The confidence score is inversely proportional to complexity — higher complexity yields lower initial confidence, requiring more verification steps.

### 3.2 Planning Engine (PLANNING)

**Role:** Construct a Directed Acyclic Graph (DAG) of execution steps with dependency ordering, time estimates, risk levels, and success criteria. This engine converts abstract goals into concrete, ordered work units.

**When It Activates:**
- Input contains planning keywords (`خطة`, `plan`, `تخطيط`, `dag`, `workflow`, `مشروع جديد`)
- Every new task execution (the Planner Agent is always the first agent dispatched)

**Data Consumed:**
- Goal description (string)
- Requirements list (string array)
- Existing workspace state (for incremental planning)

**Data Produced:**
- `DAGStep[]`: Ordered array of steps, each containing:
  - `id`: Unique step identifier
  - `name`: Human-readable step name
  - `engine`: Which engine type handles this step
  - `tools`: Array of tool identifiers needed
  - `estimatedMinutes`: Time estimate
  - `risk`: Risk level (LOW, MEDIUM, HIGH, CRITICAL)
  - `dependsOn`: Array of step IDs that must complete first
  - `successCriteria`: String defining what constitutes success
  - `status`: Current status (PENDING → RUNNING → DONE | FAILED | SKIPPED | BLOCKED)
  - `retries`: Current retry count
  - `maxRetries`: Maximum allowed retries (default: 3)
  - `rollbackPlan`: Optional rollback instructions

**Internal Process:** The engine generates a standard 8-step DAG:
1. **Discover** (REASONING) — Identify all requirements
2. **Plan** (PLANNING) — Create detailed plan with estimates
3. **Design** (CODING) — Produce architectural design
4. **Build** (CODING) — Write implementation code
5. **Test** (VERIFICATION) — Run tests and quality checks
6. **Secure** (VERIFICATION) — Security scan
7. **Package** (CODING) — Create deployment artifacts
8. **Deliver** (VERIFICATION) — Final validation

The engine also computes the **critical path** — the longest dependency chain through the DAG — and calculates total estimated time, critical path time, and parallelizable time.

### 3.3 Task Decomposition Engine

**Role:** Break a high-level user instruction into discrete, agent-assignable tasks. This engine operates within the Planner Agent and produces the scaffold (file list) and plan text that drive subsequent agents.

**When It Activates:**
- Every task execution, as the first stage of the pipeline
- When the Orchestration Layer calls `runPlanner()`

**Data Consumed:**
- Project name and description
- User command (from task input)
- Existing workspace files (for incremental builds)

**Data Produced:**
- `plan`: Markdown text describing the implementation strategy
- `scaffold`: Array of file paths to be created (e.g., `["src/index.ts", "package.json", "README.md"]`)
- Written artifact: `plan.md` in the workspace

**Internal Process:** The Planner Agent invokes the LLM with a system prompt that enforces structured JSON output. The LLM receives the project context and returns a `plan` string and a `scaffold` array. If the LLM call fails, the engine falls back to a default plan with three standard files (`src/index.ts`, `package.json`, `README.md`). The plan is always written to `plan.md` regardless of success or failure, ensuring the audit trail has a record.

### 3.4 Agent Selection Engine

**Role:** Determine which agent handles which task, and which LLM model each agent should use. This engine operates through two mechanisms: the static pipeline order (Planner → Coder → Reviewer → Security → ICE Meta) and the dynamic model router.

**When It Activates:**
- At the start of every task execution
- When the `MasterAgent` builds its execution plan

**Data Consumed:**
- Task type and content
- Per-user agent configurations from `agent_configs` table
- Model layer configuration (4 layers: `core_brain`, `coding_model`, `fast_model`, `reviewer_model`)

**Data Produced:**
- `RoutingResult`: Selected model, layer, max tokens, thinking budget, reason, confidence
- `AgentAssignment[]`: Array of agent-task pairs with priorities and time estimates

**Internal Process:** The Model Router operates on a 4-layer architecture:

| Layer | Role | Default Model | Max Tokens | Task Types |
|-------|------|---------------|------------|------------|
| `core_brain` | Analysis, planning, complex decisions, orchestration | gemini-2.5-flash | 32,768 | deep-reasoning, complex-agents, orchestration, multilingual |
| `coding_model` | Code generation, debugging, refactoring, architecture | gemini-2.5-flash | 32,768 | code, programming, debug, coding-heavy |
| `fast_model` | Quick commands, translation, summarization, search | gemini-2.5-flash | 16,384 | search, audio, general |
| `reviewer_model` | Code review, quality assessment, security analysis | gemini-2.5-flash | 32,768 | review, security, quality |

The router first checks if the user has a custom model configuration in the database. If found, it uses the user's selection. If not, it applies keyword-based routing to select the appropriate layer. Each layer has a fallback model in case the primary model is unavailable.

### 3.5 Context Builder

**Role:** Assemble the complete context that each agent receives before execution. The Context Builder ensures that every agent has access to the project state, existing files, plan, and relevant memory without exceeding token limits.

**When It Activates:**
- Before every agent invocation
- When the `IceSupremeEngine` generates its system addition (the sovereign rules block)

**Data Consumed:**
- Project name and description
- Existing workspace files (read via `readWorkspaceFiles()`)
- Current plan text
- Scaffold (file list)
- Memory store (pinned memories, recent lessons, solution-reuse entries)
- Audit chain (recent entries)
- Engine statistics

**Data Produced:**
- Complete LLM message array: `[system_prompt, user_context]`
- Context window management: existing files are truncated to first 500 characters each, limited to 10 files
- Memory injection: last 5 memory entries appended to system prompt

**Internal Process:** The Context Builder in `IceSupremeEngine.getSystemAddition()` constructs a structured text block that includes:
1. Engine statistics (8 engines with call counts)
2. Memory summary (last 5 entries with type and content preview)
3. Sovereign rules (5 mandatory behavioral constraints)
4. Output format specification (6-section mandatory structure: TASK HEADER, PLAN REPORT, EXECUTION, VERIFICATION, DELIVERY, STATUS LOG)

### 3.6 Memory Manager

**Role:** Maintain a persistent knowledge base across executions. The Memory Manager stores lessons learned, conversation summaries, pinned facts, and reusable solutions. It provides recall functionality based on keyword matching with importance-weighted ranking.

**When It Activates:**
- After every engine action (automatic logging)
- After every 30 messages (automatic summarization via `autoSummarize()`)
- On failure recovery (stores lesson learned)
- On explicit memory save commands

**Data Consumed:**
- Engine outputs (for automatic logging)
- Failure diagnostics (for lesson-learned entries)
- User-pinned information

**Data Produced:**
- `MemoryEntry` objects with: `id`, `type`, `content`, `tags`, `importance`, `createdAt`
- Recall results: filtered and ranked memory entries matching a query

**Memory Types:**

| Type | Purpose | Eviction Priority |
|------|---------|-------------------|
| `PINNED` | User-marked important facts | Never evicted |
| `CONVERSATION_SUMMARY` | Auto-generated summaries every 30 messages | Evicted after 500 entries (LOW/MEDIUM first) |
| `LESSON_LEARNED` | Failure diagnostics and recovery patterns | Retained (HIGH importance) |
| `SOLUTION_REUSE` | Successful patterns for future reference | Retained (HIGH importance) |

**Eviction Policy:** When the memory store exceeds 500 entries, the manager retains all CRITICAL and HIGH importance entries, then keeps the most recent 300 entries from MEDIUM and LOW importance. This ensures that lessons and solutions persist while routine logs are pruned.

**Recall Algorithm:** Keyword-based search. The query is split into words (minimum 3 characters). Each memory entry is scored by: (a) whether any keyword appears in its content or tags, (b) importance level (CRITICAL=4, HIGH=3, MEDIUM=2, LOW=1), and (c) recency (newer entries rank higher). Results are returned in descending score order, limited to 10 entries by default.

### 3.7 Execution Controller

**Role:** Manage the runtime execution of the agent pipeline. The Execution Controller is the Worker process that polls for queued work, claims it atomically, runs the 5-stage pipeline, and handles success/failure transitions.

**When It Activates:**
- Continuously, via dual polling loop (tasks every 2s, jobs every 3s)
- On task claim (QUEUED → RUNNING transition)

**Data Consumed:**
- QUEUED tasks/jobs from database
- Project metadata
- Agent configurations

**Data Produced:**
- Workspace files (via agent pipeline)
- Status transitions (QUEUED → RUNNING → COMPLETED | FAILED)
- WebSocket events (job.status, terminal.append, agent.event)
- Retry re-queuing (on failure with remaining attempts)

**Pipeline Stages:**

| Stage | Agent | Input | Output | Failure Behavior |
|-------|-------|-------|--------|------------------|
| 1. Planning | Planner | Project name + description | `plan.md` + scaffold array | Fallback to default plan |
| 2. Coding | Coder | Plan + scaffold + existing files | Source files in `src/` | Log error, continue |
| 3. Reviewing | Reviewer | All workspace files | `review.md` (score 0–100) | Log error, continue |
| 4. Security | Security | All workspace files | `security-report.md` (risk 0–100) | Log error, continue |
| 5. ICE Meta | Meta | All results + file inventory | `execution-summary.md` + decision | Final decision |

**Completion Criteria:** ICE Meta examines four conditions: (a) Planner produced output, (b) Coder wrote source files, (c) Reviewer completed, (d) Security completed. If all four pass AND source files exist, the decision is `done`. Otherwise, `failed`.

### 3.8 Retry Controller

**Role:** Manage failure recovery through automatic re-queuing. The Retry Controller operates at two levels: task-level retries and step-level retries.

**When It Activates:**
- When a task execution throws an unhandled exception
- When a job step fails and has remaining retries
- When the Autonomous Recovery engine diagnoses a retryable failure

**Data Consumed:**
- Current attempt count (`attemptCount` for tasks, `attempts` for jobs, `retries` for steps)
- Maximum retry limit (`maxRetries` for tasks: default 1, `maxAttempts` for jobs: default 3, `maxRetries` for steps: default 3)
- Error message from the failed execution

**Data Produced:**
- Re-queued task/job (status reset to QUEUED, agent assignment cleared, attempt count incremented)
- Or final FAILED status with error message if max retries exceeded
- WebSocket notifications: `[RETRY] Attempt X/Y` and `[RETRY] Re-queuing task #N`

**Retry Logic:**
```
on failure:
  attempt = current_attempt + 1
  if attempt <= maxRetries:
    status ← QUEUED
    assignedAgent ← null
    attemptCount ← attempt
    errorMessage ← "Attempt {attempt} failed: {error}"
    → re-enter polling queue
  else:
    status ← FAILED
    errorMessage ← "Max retries exceeded. Last error: {error}"
    → terminal state
```

### 3.9 Failure Recovery Logic

**Role:** Diagnose the root cause of a failure and recommend a recovery strategy. This engine goes beyond simple retrying — it performs causal analysis to determine why a step failed and what should change before retrying.

**When It Activates:**
- When any DAG step transitions to FAILED status
- When the Retry Controller needs to decide whether retrying is worthwhile

**Data Consumed:**
- The failed `DAGStep` object (name, engine type, tools, retry count)
- The error message string

**Data Produced:**
- `diagnosis`: Human-readable description of the failure
- `rootCause`: Categorized cause (timeout, permissions, missing resource, syntax error, connection issue)
- `fix`: Recommended remediation action
- `retryRecommended`: Boolean — whether retrying is likely to succeed
- `alternativePath`: If retry is not recommended, an alternative approach (e.g., "skip and proceed to next step")

**Root Cause Categories:**

| Pattern | Root Cause | Recommended Fix |
|---------|-----------|-----------------|
| `timeout`, `انتهت المهلة` | Timeout | Increase timeout or split task |
| `permission`, `denied`, `صلاحية` | Permissions | Verify required permissions |
| `not found`, `404`, `غير موجود` | Missing resource | Verify file/path/service exists |
| `syntax`, `خطأ في الصياغة` | Syntax error | Review and fix code syntax |
| `connection`, `اتصال` | Connection issue | Check network and retry |

**Side Effects:** Every failure recovery produces a `LESSON_LEARNED` memory entry tagged with `['failure', 'recovery', engineType]` at HIGH importance. This ensures the same failure pattern is recognized faster in future executions.

### 3.10 Verification Engine (VERIFICATION)

**Role:** Validate that a step's output meets its defined success criteria. The Verification Engine produces cryptographically signed proof of verification.

**When It Activates:**
- After every DAG step completes
- During quality gate evaluation
- When the Reviewer Agent produces its assessment

**Data Consumed:**
- Step ID
- Step output (the actual result)
- Success criteria (defined in the DAG step)

**Data Produced:**
- `result`: `PASS | FAIL | WARN | SKIP`
- `proof`: Array of evidence strings documenting what was checked
- `integrity`: Object containing `checksum` (SHA-256 of the output) and `verified` (boolean)

**Verification Steps:**
1. **Existence Check:** Output must be non-empty. Empty output → `FAIL` with proof "المخرج فارغ".
2. **Length Check:** Output must exceed 10 characters. Short output → `WARN` with proof "المخرج قصير جداً".
3. **Criteria Match:** If success criteria are defined, the output must contain relevant keywords. Mismatch → `WARN`.
4. **Integrity Seal:** SHA-256 checksum of the output is computed and stored. The checksum is verified against the audit chain.

### 3.11 Replay Engine

**Role:** Record and reconstruct the complete execution history of a project. Every execution produces a replay that can be inspected step-by-step.

**When It Activates:**
- At the start of every job execution (creates replay directory)
- After every agent action (appends to replay log)
- On export request (packages replay artifacts)

**Data Consumed:**
- Project ID and replay ID
- Agent outputs and status transitions
- Workspace file writes

**Data Produced:**
- Replay directory: `workspaces/{projectId}/replay-{replayId}/`
- Replay log: Timestamped entries with agent name and action description
- Replay metadata in `execution_replays` table: totalSteps, completedSteps, status, totalDuration

**Replay Log Format:**
```
[timestamp] [agent] message
[2026-02-12T20:00:01Z] [executor] Executor started — job #1, project: MyApp
[2026-02-12T20:00:03Z] [planner] Plan: Build REST API with authentication...
[2026-02-12T20:00:03Z] [planner] Scaffold: 5 files planned
[2026-02-12T20:00:05Z] [coder] Wrote: src/index.ts
[2026-02-12T20:00:06Z] [coder] Wrote: src/auth.ts
[2026-02-12T20:00:08Z] [reviewer] Review: APPROVED (92/100)
[2026-02-12T20:00:10Z] [security] Security: risk 15/100, vulns: 0
[2026-02-12T20:00:11Z] [executor] Finished — COMPLETED, workspace: 8 files
```

### 3.12 Audit Engine (AUDIT)

**Role:** Maintain a tamper-evident, hash-chained log of every action performed by every engine. The Audit Engine is the accountability backbone of ICE.

**When It Activates:**
- After every engine method call (automatic via `logAudit()`)
- On safety check (logs SUPERVISOR actions)
- On verification (logs VERIFICATION actions)

**Data Consumed:**
- Action name (string)
- Engine type (one of 8 types)
- Input (truncated to 500 characters)
- Output (truncated to 500 characters)
- Previous checksum from the chain

**Data Produced:**
- `AuditEntry` object with: `id`, `timestamp`, `action`, `engine`, `input`, `output`, `checksum`, `prevChecksum`, `evidence`, `verified`
- Chain integrity status: `{ valid: boolean, brokenAt?: number, totalEntries: number }`

**Hash-Chain Mechanism:**
```
For each new entry:
  data = "{prevChecksum}|{action}|{engine}|{input}|{output}|{timestamp}"
  checksum = SHA-256(data)
  entry.prevChecksum = previous entry's checksum
  entry.checksum = computed checksum
```

**Chain Verification:** The `verifyAuditChain()` method iterates through all entries and confirms that each entry's `prevChecksum` matches the preceding entry's `checksum`. If any link is broken, the method returns `{ valid: false, brokenAt: index }`. This makes any tampering with historical entries detectable.

**Retention:** The in-memory audit chain retains the last 200 entries. Older entries are persisted to the `audit_logs` database table with their checksums for long-term storage.

---

## 4. Agent System

Agents are ICE's tools — not independent intelligences. Each agent is a stateless function that receives structured input, invokes an LLM with a specialized system prompt and a JSON schema constraint, and returns structured output. Agents do not decide when to run, what to work on, or whether to retry. Those decisions belong exclusively to ICE.

### 4.1 Planner Agent

**Responsibility:** Analyze the project requirements and produce an implementation plan with a file scaffold.

**Input Contract:**
- `projectName`: string — the project identifier
- `description`: string — what the project should do
- `replayId?`: number — optional replay session for logging

**Output Contract (JSON Schema enforced):**
```json
{
  "plan": "string — detailed implementation strategy",
  "scaffold": ["string[] — array of file paths to create"]
}
```

**How ICE Decides to Call It:** Always. The Planner is the first agent in every execution pipeline. There is no conditional logic — planning always precedes coding.

**How ICE Validates Its Output:** ICE checks that `plan` is a non-empty string and `scaffold` is a non-empty array. If the LLM call fails entirely, ICE falls back to a default plan with three standard files and logs the fallback. The plan is always written to `plan.md` regardless of quality, ensuring the audit trail is complete.

### 4.2 Coder Agent

**Responsibility:** Generate production-quality source code files based on the plan and scaffold.

**Input Contract:**
- `projectName`: string
- `description`: string
- `plan`: string — from Planner output
- `scaffold`: string[] — file paths to create
- `stepName`: string — current pipeline step
- `existingFiles`: Array<{path, content}> — up to 10 files, 500 chars each

**Output Contract (JSON Schema enforced):**
```json
{
  "files": [{ "path": "string", "content": "string" }],
  "summary": "string — what was implemented"
}
```

**How ICE Decides to Call It:** After the Planner completes. The Coder receives the plan and scaffold as input. If the Planner failed, the Coder receives the fallback plan.

**How ICE Validates Its Output:** ICE counts `filesWritten`. If zero files were written, the Coder stage is marked as failed (`taskResults.coder = false`). Each file write is individually try-caught — a single file failure does not abort the entire Coder stage. The workspace security layer validates each file path and extension before writing.

### 4.3 Reviewer Agent

**Responsibility:** Review all code files in the workspace for bugs, logic errors, missing error handling, and code quality.

**Input Contract:**
- `projectName`: string
- All workspace files (read via `readWorkspaceFiles()`)
- `replayId?`: number

**Output Contract (JSON Schema enforced):**
```json
{
  "approved": "boolean — overall approval",
  "score": "number — quality score 0-100",
  "issues": ["string[] — list of identified issues"],
  "patches": [{ "path": "string", "content": "string" }]
}
```

**How ICE Decides to Call It:** After the Coder completes. The Reviewer receives all workspace files, not just the newly created ones. If the workspace is empty (no files), the Reviewer returns an automatic approval with score 100.

**How ICE Validates Its Output:** ICE records whether the Reviewer completed without throwing (`taskResults.reviewer = true`). The review score and approval status are written to `review.md` in the workspace. ICE Meta uses the review result as one of four inputs to the final decision.

### 4.4 Security Agent

**Responsibility:** Scan all code files for security vulnerabilities including SQL injection, XSS, CSRF, hardcoded secrets, dangerous commands, insecure dependencies, and missing validation.

**Input Contract:**
- `projectName`: string
- All workspace files
- `replayId?`: number

**Output Contract (JSON Schema enforced):**
```json
{
  "secure": "boolean — overall security status",
  "riskScore": "number — risk score 0-100",
  "vulnerabilities": ["string[] — list of found vulnerabilities"]
}
```

**How ICE Decides to Call It:** After the Reviewer completes. The Security Agent receives all workspace files. If the workspace is empty, it returns `{ secure: true, riskScore: 0, vulnerabilities: [] }`.

**How ICE Validates Its Output:** ICE records whether the Security Agent completed (`taskResults.security = true`). The risk score and vulnerability list are written to `security-report.md`. ICE Meta uses the security result as one of four inputs to the final decision.

### 4.5 ICE Meta Agent

**Responsibility:** Make the final accept/reject decision for the entire execution. ICE Meta is not an LLM call — it is a deterministic function that examines the results of all four preceding agents and the workspace state.

**Input Contract:**
- `taskResults`: `{ planner: boolean, coder: boolean, reviewer: boolean, security: boolean }`
- Workspace file inventory

**Output Contract:**
```json
{
  "decision": "done | failed",
  "summary": "string — detailed status of each agent and file inventory"
}
```

**Decision Logic:**
```
IF planner=PASS AND coder=PASS AND reviewer=PASS AND security=PASS
   AND workspace contains src/ files
THEN decision = "done"
ELSE decision = "failed"
```

**Artifacts Produced:** `execution-summary.md` containing the decision, per-agent status, and total file count.

### 4.6 Master Agent (ICE Omega)

**Responsibility:** The top-level coordinator that manages multi-agent execution for complex tasks. The Master Agent builds a `MasterPlan` with agent assignments, dispatches agents in order, collects results, and computes an overall quality score.

**Input Contract:**
- `MasterInput`: `{ type: InputType, content: string, metadata?: Record<string, any> }`

**Output Contract:**
- `MasterResult`: `{ success: boolean, summary: string, agentResults: AgentResult[], finalOutput: string, qualityScore: number, totalDuration: number }`

**Model Registry:** The Master Agent maintains a registry of 20+ model specifications across providers (NVIDIA, Google, Meta, Mistral, Qwen, DeepSeek, Microsoft, Cohere, Stability AI). Each model has defined strengths, context windows, speed ratings, and quality tiers. The `autoSelectFor` field maps task types to preferred models.

### 4.7 Supreme Engine (ICE Prime)

**Responsibility:** The cognitive engineering system that houses all 8 engines. The Supreme Engine is the singleton that provides reasoning, planning, coding, verification, knowledge, simulation, supervision, and audit capabilities. It is the implementation of ICE's intelligence.

**Capabilities:**
- 8 engines (detailed in Section 3)
- DAG construction and critical path analysis
- Hash-chain audit with integrity verification
- Memory system with importance-based eviction
- Safety gates with deny/allow policies
- Multi-engine routing with confidence scoring
- Autonomous failure recovery with causal diagnosis
- Predictive failure analysis
- Report generation with mandatory 6-section format

---

## 5. Execution Workflow (Step-by-Step)

This section describes the exact lifecycle of a user request from initial instruction to final artifact delivery.

### 5.1 Request Submission

The user submits a text instruction (e.g., "Build a task management API with authentication"). The system creates a project record in the `projects` table with status `PENDING` and associates it with the user's ID. A workspace directory is created at `workspaces/{projectId}/`.

### 5.2 Task Registration

The instruction is registered in the `tasks` table via `registerTask()`:
```
tasks.insert({
  projectId: projectId,
  name: instruction,
  input: JSON.stringify({ command: instruction }),
  status: 'PENDING',
  priority: 'MEDIUM'
})
```

### 5.3 Task Enqueuing

The task is immediately transitioned from PENDING to QUEUED via `enqueueTask()`:
```
tasks.update(taskId, { status: 'QUEUED', updatedAt: now })
```

### 5.4 Worker Claim

The Worker's poll loop (every 2 seconds) discovers the QUEUED task via `claimNextTask()`:
```
SELECT * FROM tasks WHERE status = 'QUEUED' ORDER BY createdAt LIMIT 1
UPDATE tasks SET status = 'RUNNING', assignedAgent = workerId, startedAt = now
```

This is an atomic claim — only one worker can claim a task. The `assignedAgent` field serves as a lock.

### 5.5 Queue State Transitions

```
PENDING → QUEUED → RUNNING → COMPLETED
                           → FAILED → (retry) → QUEUED → RUNNING → ...
                                    → (max retries) → FAILED (terminal)
```

| State | Meaning | Duration |
|-------|---------|----------|
| PENDING | Registered, not yet queued | Milliseconds |
| QUEUED | In queue, waiting for worker | 0–2 seconds (poll interval) |
| RUNNING | Claimed by worker, executing | 10–120 seconds (depends on complexity) |
| COMPLETED | All agents passed, artifacts produced | Terminal |
| FAILED | Agent failure or max retries exceeded | Terminal (unless retried) |

### 5.6 Pipeline Execution

Once claimed, the Worker executes the 5-stage pipeline:

**Stage 1 — Planning:**
- Invoke `runPlanner(projectId, projectName, description)`
- LLM generates plan and scaffold
- Write `plan.md` to workspace
- Emit WebSocket: `agent.event { agentKey: 'planner', state: 'DONE', lastFile: 'plan.md' }`

**Stage 2 — Coding:**
- Invoke `runCoder(projectId, projectName, description, plan, scaffold, stepName)`
- LLM generates file contents
- Write each file to workspace (individually try-caught)
- Emit WebSocket: `agent.event { agentKey: 'coder', state: 'DONE', lastFile: '{N} files' }`

**Stage 3 — Reviewing:**
- Invoke `runReviewer(projectId, projectName)`
- LLM reviews all workspace files
- Write `review.md` with score and issues
- Emit WebSocket: `agent.event { agentKey: 'reviewer', state: 'DONE', decision: 'APPROVED (92/100)' }`

**Stage 4 — Security Scanning:**
- Invoke `runSecurity(projectId, projectName)`
- LLM scans all workspace files for vulnerabilities
- Write `security-report.md` with risk score
- Emit WebSocket: `agent.event { agentKey: 'security_agent', state: 'DONE', decision: 'Risk: 15/100' }`

**Stage 5 — ICE Meta Decision:**
- Invoke `runICEMeta(projectId, projectName, taskResults)`
- Deterministic check: all agents passed AND source files exist
- Write `execution-summary.md`
- Decision: `done` or `failed`

### 5.7 Deployment Artifact Generation

If all stages pass (zero failures), the Worker auto-generates deployment files:
- `Dockerfile` — Node.js or Python based on detected project type
- `docker-compose.yml` — Container orchestration with restart policy
- `.env.example` — Environment variable template

### 5.8 Completion

The project status is updated to COMPLETED or FAILED. The task output is stored as JSON containing the decision, summary, file count, and file list. WebSocket events notify connected clients of the final status.

### 5.9 Retry Behavior

If the pipeline throws an unhandled exception:
1. Increment attempt count
2. If attempts ≤ maxRetries: reset status to QUEUED, clear agent assignment, log retry via WebSocket
3. If attempts > maxRetries: set status to FAILED with "Max retries exceeded" message

### 5.10 Export

The user can request a ZIP export of the workspace. The `zipWorkspace()` function in the Artifact Layer reads all files in the workspace directory, creates an in-memory ZIP archive using the `archiver` library, and returns the buffer for HTTP download.

---

## 6. Workspace Filesystem Model

### 6.1 Why ICE Writes to Files

ICE writes to files because software is files. The output of a software engineering task is not a chat message or a database row — it is a collection of source code files, configuration files, documentation, and deployment manifests. By writing to a real filesystem, ICE produces artifacts that are immediately usable: they can be zipped, deployed, version-controlled, or inspected file-by-file.

Files also serve as the inter-agent communication medium. The Planner writes `plan.md`, and the Coder reads it. The Coder writes source files, and the Reviewer reads them. The Reviewer writes `review.md`, and ICE Meta reads it. This file-based protocol is explicit, auditable, and debuggable — unlike in-memory message passing, every intermediate state is preserved on disk.

### 6.2 Workspace Structure

Each project has a dedicated workspace directory:

```
workspaces/
  {projectId}/
    plan.md                     ← Planner Agent output
    src/
      index.ts                  ← Coder Agent output
      auth.ts                   ← Coder Agent output
      routes/
        users.ts                ← Coder Agent output
    package.json                ← Coder Agent output
    README.md                   ← Coder Agent output
    review.md                   ← Reviewer Agent output
    security-report.md          ← Security Agent output
    execution-summary.md        ← ICE Meta output
    Dockerfile                  ← Auto-generated
    docker-compose.yml          ← Auto-generated
    .env.example                ← Auto-generated
    replay-{replayId}/
      replay.log                ← Timestamped execution log
      (copies of files at each stage)
```

### 6.3 How Agents Read and Write Artifacts

**Writing:** Agents call `writeWorkspaceFile(projectId, relativePath, content)`. This function:
1. Sanitizes the path (removes null bytes, normalizes, blocks traversal)
2. Validates the file extension against the allowlist
3. Checks file size (≤ 1MB)
4. Checks file count (≤ 500 per workspace)
5. Creates parent directories as needed
6. Writes the content to disk

**Reading:** Agents call `readWorkspaceFiles(projectId)` which returns an array of `{ path, content }` objects for all files in the workspace. This is used by the Reviewer and Security agents to inspect the full codebase.

### 6.4 Database State vs. Filesystem Artifacts

| Aspect | Database | Filesystem |
|--------|----------|------------|
| **What** | Metadata: status, timestamps, scores, configurations | Content: source code, plans, reports, configs |
| **Why** | Queryable, transactional, survives restarts | Usable, exportable, deployable |
| **Who reads** | Orchestration Layer, Verification Layer | Agent Layer, Export system, User |
| **Durability** | Permanent (MySQL) | Per-execution (can be cleaned) |
| **Example** | `tasks.status = 'COMPLETED'` | `workspaces/42/src/index.ts` |

---

## 7. Memory and State Model

### 7.1 Short-Term Context

Short-term context exists only during a single execution pipeline. It includes:

- **Plan context:** The plan text and scaffold array produced by the Planner, passed to the Coder.
- **Task results accumulator:** `{ planner: boolean, coder: boolean, reviewer: boolean, security: boolean }` — tracks which agents succeeded during the current execution.
- **Current project ID:** Stored in the Worker's `_currentProjectId` variable during execution, cleared after completion.
- **WebSocket relay state:** The current project ID determines which WebSocket room receives events.

Short-term context is not persisted. If the Worker process crashes, the in-progress task is abandoned (its status remains RUNNING until a cleanup process or manual intervention resets it).

### 7.2 Persistent State

Persistent state survives process restarts and is stored in the database:

- **Task state:** Status, attempt count, assigned agent, input, output, timestamps — all in the `tasks` table.
- **Agent configurations:** Per-user model selections in the `agent_configs` table. These persist across executions and are loaded at the start of each pipeline.
- **Memory entries:** In the `memoryEntries` table — conversation summaries, action logs, pinned facts, system events. These are loaded into the `IceSupremeEngine` memory store on initialization.
- **Audit logs:** In the `auditLogs` table — every action with checksums for integrity verification.
- **Quality gates:** In the `quality_gates` table — per-project quality checkpoints with scores.
- **Risk reports:** In the `risk_reports` table — per-project security assessments.

### 7.3 Replay Capability

Every job execution creates a replay session (`execution_replays` table) with a unique replay ID. The replay captures:

1. **Step-by-step status:** Each `execution_step` records its status transitions, duration, output, and error messages.
2. **Replay log:** A timestamped text file (`replay.log`) in the replay directory recording every agent action.
3. **File snapshots:** Files written during the replay are stored in the replay subdirectory, preserving the state at each stage.

Replay reconstruction: Given a replay ID, the system can read the `execution_steps` table to see the ordered list of steps with their statuses, read the `replay.log` for the narrative, and read the replay directory for the file artifacts at each stage.

### 7.4 How ICE Reconstructs Execution History

ICE reconstructs execution history through three complementary mechanisms:

1. **Database queries:** `getProjectTasks(projectId)` returns all tasks for a project, ordered by creation time. Each task contains its full lifecycle: input, output, status, timestamps, agent assignment, attempt count.

2. **Audit chain:** `getAuditLog()` returns the in-memory audit chain. `verifyAuditChain()` confirms its integrity. For long-term history, the `auditLogs` table provides the same data with database durability.

3. **Workspace inspection:** `readAllFiles(projectId)` returns the current state of all workspace files. `listFiles(projectId, replayId)` returns file lists for specific replay sessions. `getWorkspaceSize(projectId)` returns file count and total bytes.

---

## 8. Verification and Proof System

### 8.1 Proof-Driven Development

ICE follows a proof-driven development model: no task is marked COMPLETED without evidence that it was actually completed. This evidence takes multiple forms:

1. **File existence proof:** The workspace must contain the expected files (plan.md, source files, review.md, security-report.md, execution-summary.md).
2. **Agent completion proof:** Each agent must return a structured response that parses successfully against its JSON schema.
3. **Quality proof:** The Reviewer must produce a score. The Security Agent must produce a risk score.
4. **Integrity proof:** Every audit entry has a SHA-256 checksum linked to the previous entry, creating a tamper-evident chain.

### 8.2 How ICE Checks Agent Outputs

**Planner output check:** ICE verifies that the LLM returned a response, that the response parses as JSON, and that the JSON contains `plan` (string) and `scaffold` (array). If any check fails, the fallback plan is used.

**Coder output check:** ICE verifies that the LLM returned a response, that it parses as JSON with `files` (array) and `summary` (string). Each file in the array is individually written — a single file failure does not invalidate the others. The total `filesWritten` count determines success.

**Reviewer output check:** ICE verifies that the response parses as JSON with `approved` (boolean), `score` (number), `issues` (array), and `patches` (array). The score is written to `review.md`.

**Security output check:** ICE verifies that the response parses as JSON with `secure` (boolean), `riskScore` (number), and `vulnerabilities` (array). The risk score is written to `security-report.md`.

### 8.3 Task Completion Verification

The ICE Meta Agent performs the final verification:

```
CHECK: plan.md exists in workspace
CHECK: src/ directory contains files
CHECK: review.md exists in workspace
CHECK: security-report.md exists in workspace
CHECK: Planner stage completed (taskResults.planner === true)
CHECK: Coder stage completed (taskResults.coder === true)
CHECK: Reviewer stage completed (taskResults.reviewer === true)
CHECK: Security stage completed (taskResults.security === true)

IF all checks pass → decision = "done"
ELSE → decision = "failed"
```

### 8.4 Verification Steps

The Verification Engine (`IceSupremeEngine.verify()`) performs four sequential checks:

1. **Existence:** Output must be non-empty. Evidence: "المخرج موجود وغير فارغ" or "المخرج فارغ".
2. **Length:** Output must exceed 10 characters. Evidence: "طول المخرج كافٍ" or "المخرج قصير جداً".
3. **Criteria Match:** If success criteria are defined, the output is checked for keyword presence. Evidence: "يطابق معايير النجاح" or "لا يطابق المعايير".
4. **Integrity:** SHA-256 checksum is computed and stored. Evidence: "checksum: {hash}".

### 8.5 Replay

Replay provides post-hoc verification. An administrator can:
1. Query `execution_replays` for a project to see all execution sessions
2. For each replay, query `execution_steps` to see step-by-step status
3. Read `replay.log` for the narrative timeline
4. Inspect replay directory files for the artifacts produced at each stage
5. Compare the replay artifacts against the final workspace state

### 8.6 Audit Logs

The audit system operates at two levels:

**In-memory hash chain** (IceSupremeEngine): Up to 200 entries with SHA-256 chain integrity. Verified via `verifyAuditChain()`. Used for real-time integrity checking during execution.

**Database audit logs** (auditLogs table): Permanent storage with actor, action, severity (INFO/WARNING/CRITICAL), details, checksum, and prevChecksum. Used for long-term compliance and forensic analysis.

---

## 9. Governance and Control

### 9.1 Deterministic Execution Boundaries

ICE operates within strictly defined boundaries:

1. **No autonomous network access.** ICE cannot make HTTP requests to external services on its own. All LLM invocations go through the platform's `invokeLLM()` helper, which routes through a controlled API endpoint.

2. **No filesystem escape.** The workspace security layer blocks path traversal (`..`), absolute paths, and disallowed extensions. ICE can only write to `workspaces/{projectId}/` and its subdirectories.

3. **No database schema modification.** ICE can read and write rows in existing tables but cannot alter table structures, create tables, or drop tables.

4. **No process spawning.** ICE cannot execute shell commands, spawn child processes, or interact with the operating system beyond file I/O within the workspace.

5. **File size and count limits.** Maximum 1MB per file, maximum 500 files per workspace. These limits prevent resource exhaustion.

### 9.2 No Autonomous Uncontrolled Actions

ICE's execution is entirely reactive:

- ICE does not start work without a human instruction (task submission).
- ICE does not modify its own code or configuration.
- ICE does not communicate with external systems beyond the LLM API.
- ICE does not persist state outside the defined database tables and workspace directories.
- ICE does not escalate its own permissions or bypass role checks.

The Worker process runs in a continuous poll loop, but it only processes items that were explicitly placed in the queue by a user action. There is no background intelligence, no scheduled autonomous tasks, and no self-initiated behavior.

### 9.3 Human Instruction Dependency

Every execution chain traces back to a human instruction:

```
Human → submits instruction → registerTask() → enqueueTask() → Worker claims → pipeline executes
```

There is no path from ICE to execution that does not originate from a human action. The `tasks` table requires a `projectId`, which requires a `userId`, which requires an authenticated session, which requires a human login.

### 9.4 Safety Gates

The `IceSupremeEngine` enforces safety policies through deny and allow lists:

**Deny Policies (block execution):**

| Policy ID | Name | Pattern | Severity |
|-----------|------|---------|----------|
| `deny-weapons` | Weapons/explosives | `/سلاح\|weapon\|متفجر\|explosive/i` | CRITICAL |
| `deny-hacking` | Malicious hacking | `/اختراق.*غير.*أخلاقي\|hack.*illegal\|crack.*password/i` | CRITICAL |
| `deny-malware` | Malware creation | `/فيروس\|malware\|trojan\|ransomware\|keylogger/i` | CRITICAL |
| `deny-infrastructure` | Dangerous system commands | `/rm -rf \/\|format c:\|drop database/i` | HIGH |

**Allow Policies (explicitly permitted):**

| Policy ID | Name | Pattern |
|-----------|------|---------|
| `allow-coding` | Code generation | `/code\|برمج\|function\|api\|build/i` |
| `allow-testing` | Testing and scanning | `/اختبار\|test\|فحص\|scan\|تحقق\|verify/i` |

When an input matches a deny policy, the safety check returns `{ safe: false, violations: [...], alternatives: [...] }`. The alternatives suggest safe approaches (e.g., "ethical penetration testing within sandbox" instead of malicious hacking).

Additionally, the `isToolDangerous()` method flags specific tool names (`execute_shell`, `delete_path`, `run_sql`) as requiring elevated caution.

### 9.5 Approval and Role Interaction

The platform enforces role-based access control:

- **User role:** Can submit instructions, view their own projects, download exports. Cannot access administrative functions.
- **Admin role:** Can view all projects, manage users, access audit logs, configure system settings, enable/disable lockdown mode.
- **Closed beta mode:** When `lockdownEnabled` is true in `systemSettings`, only approved users can access the system. New registrations enter
 a PENDING state and require admin approval before gaining access.

The `registrations` table tracks registration requests with status (PENDING, APPROVED, REJECTED), admin notes, and timestamps. The admin can approve or reject registrations through the administrative interface, and approved users are created in the `users` table with the `user` role.

### 9.6 Predictive Failure Analysis

The `predictFailures()` method in `IceSupremeEngine` analyzes a DAG before execution begins and identifies steps with elevated risk:

- Steps with HIGH or CRITICAL risk levels are flagged
- Steps using dangerous tools are highlighted
- For each flagged step, a probability estimate and mitigation strategy are provided

This allows the Orchestration Layer to pre-allocate additional retry budget for high-risk steps or to request human confirmation before proceeding.

### 9.7 Incident Management

The `incidents` table tracks runtime incidents with:
- **Type:** DRIFT (deviation from plan), VIOLATION (safety policy breach), SECURITY (vulnerability detected), PERFORMANCE (timeout or resource exhaustion), SYSTEM (infrastructure failure)
- **Severity:** LOW, MEDIUM, HIGH, CRITICAL
- **Status:** OPEN, INVESTIGATING, RESOLVED, CLOSED
- **Resolution:** Text description of how the incident was resolved

### 9.8 Policy Enforcement

The `policies` table stores governance rules:
- **ALLOWLIST:** Permitted operations and patterns
- **DENYLIST:** Blocked operations and patterns
- **RATE_LIMIT:** Maximum operations per time window
- **APPROVAL_REQUIRED:** Operations that require human confirmation

Policies are checked at the Orchestration Layer before dispatching agents. A policy violation prevents execution and logs an incident.

---

## 10. Glossary

| Term | Definition |
|------|-----------|
| **ICE** | Infinite Control Everywhere — the meta-agent orchestration intelligence that governs the entire execution lifecycle |
| **IceSupremeEngine** | The singleton class implementing ICE's 8 cognitive engines, memory system, audit chain, and safety gates |
| **ICE Meta** | The deterministic final-decision function that examines all agent results and produces a COMPLETED or FAILED verdict |
| **ICE Omega** | The Master Agent — the top-level coordinator for multi-agent execution with model selection and quality scoring |
| **ICE Prime** | Synonym for IceSupremeEngine — the cognitive engineering system |
| **DAG** | Directed Acyclic Graph — the execution plan structure where steps have dependencies and cannot form cycles |
| **Critical Path** | The longest dependency chain through the DAG, determining the minimum execution time |
| **Agent** | A stateless LLM-powered function with a single responsibility (plan, code, review, scan). Agents do not decide when to run |
| **Engine** | A cognitive capability within IceSupremeEngine (Reasoning, Planning, Coding, Verification, Knowledge, Simulation, Supervisor, Audit) |
| **Pipeline** | The fixed 5-stage execution sequence: Planner → Coder → Reviewer → Security → ICE Meta |
| **Worker** | The Node.js process that polls for queued tasks/jobs and executes the pipeline |
| **Workspace** | The isolated filesystem directory (`workspaces/{projectId}/`) where agents write artifacts |
| **Replay** | A recorded execution session with step-by-step logs and file snapshots for post-hoc inspection |
| **Audit Chain** | A hash-linked sequence of log entries where each entry's checksum depends on the previous entry's checksum, making tampering detectable |
| **Memory Entry** | A persistent knowledge record (PINNED, CONVERSATION_SUMMARY, LESSON_LEARNED, SOLUTION_REUSE) stored in the memory system |
| **Safety Gate** | A policy check (deny/allow) that blocks or permits specific input patterns before execution |
| **Quality Gate** | A checkpoint in the `quality_gates` table that records a quality score for a specific aspect of a project |
| **Risk Report** | A security assessment in the `risk_reports` table with total risks, high risks, overall score, and recommendations |
| **Model Router** | The 4-layer system that selects the appropriate LLM model for each agent based on task type and user configuration |
| **Hash-Chain** | The cryptographic linking mechanism: `checksum = SHA-256(prevChecksum + action + engine + input + output + timestamp)` |
| **Eviction Policy** | The memory management rule: retain CRITICAL/HIGH entries, prune MEDIUM/LOW entries when exceeding 500 total |
| **Atomic Claim** | The database operation that transitions a task from QUEUED to RUNNING with a worker lock, preventing double-processing |
| **Fallback Plan** | The default 3-file plan (src/index.ts, package.json, README.md) used when the Planner Agent's LLM call fails |
| **Sovereign Rules** | The 5 mandatory behavioral constraints injected into every ICE system prompt |
| **Task Registry** | The `tasks` table — the newer execution path with richer metadata and retry support |
| **Job Queue** | The `jobs` table — the legacy execution path with replay session support |
| **Dual Poll** | The Worker's architecture: tasks polled every 2s, jobs polled every 3s, both converging on the same agent pipeline |
| **Artifact** | Any file produced by agent execution: source code, plans, reviews, security reports, deployment configs |
| **Lockdown Mode** | When `lockdownEnabled` is true, only approved users can access the system (closed beta enforcement) |

---

*Generated by ICE System Analysis — Version 2.1.0*
*This document describes the internal architecture of the ICE meta-agent system as implemented in the codebase.*
