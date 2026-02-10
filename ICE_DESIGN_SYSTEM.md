# ICE Design System — Comprehensive UI & Landing Page Specification
### بيانات تصميم الواجهة وصفحة الهبوط الشاملة

---

## Table of Contents

1. [Design Philosophy](#1-design-philosophy)
2. [Color System](#2-color-system)
3. [Typography](#3-typography)
4. [Layout Architecture](#4-layout-architecture)
5. [Landing Page](#5-landing-page)
6. [Agent Page (Main Interface)](#6-agent-page-main-interface)
7. [Sidebar Navigation](#7-sidebar-navigation)
8. [Global Header](#8-global-header)
9. [Animated Logo System](#9-animated-logo-system)
10. [Widget Avatar (ICE Mascot)](#10-widget-avatar-ice-mascot)
11. [Floating Widget](#11-floating-widget)
12. [ICE Entity Overlay](#12-ice-entity-overlay)
13. [Theming & Dark/Light Mode](#13-theming--darklight-mode)
14. [Internationalization & RTL](#14-internationalization--rtl)
15. [Animation System](#15-animation-system)
16. [Interaction Patterns](#16-interaction-patterns)
17. [Component Library](#17-component-library)
18. [Responsive & Mobile](#18-responsive--mobile)
19. [PWA Support](#19-pwa-support)
20. [Accessibility](#20-accessibility)
21. [File Map](#21-file-map)

---

## 1. Design Philosophy

### Core Principles
- **Deep Blue Palette**: The entire visual identity revolves around a deep navy-to-ice-blue spectrum, evoking cold precision and technological depth. The brand color is `hsl(205, 90%, 55%)` (light mode) / `hsl(205, 90%, 60%)` (dark mode) — a vivid cyan-blue.
- **Dark-First Design**: The application defaults to dark mode. The dark theme uses ultra-deep navy backgrounds (`hsl(220, 55%, 5%)`) creating a near-black canvas that makes the ice-blue accents glow.
- **Minimalist Density**: Information is dense but never cluttered. Small font sizes (9px-12px for metadata, 14px for body text) with generous spacing create a professional terminal-like aesthetic.
- **Glass Morphism**: Selective use of `backdrop-filter: blur(12px)` (`.glass-effect` class) on sticky headers and input areas creates depth layering.
- **Bilingual Symmetry**: Every text element renders in both Arabic (ar-SA) and English (en-US) with automatic RTL layout switching. Arabic text uses the same Inter font family with proper right-to-left alignment.

### Visual Hierarchy (3 Levels)
1. **Primary**: Ice-blue (`--primary`) for interactive elements, active states, and key actions
2. **Foreground**: High-contrast text for content (`--foreground`)
3. **Muted**: Reduced opacity text for metadata, timestamps, and secondary info (`--muted-foreground`)

---

## 2. Color System

### Light Mode (`:root`)
```
Background:          hsl(216, 30%, 96%)    — Very light blue-gray
Foreground:          hsl(216, 30%, 10%)    — Near-black text
Card:                hsl(210, 25%, 99%)    — Almost white cards
Border:              hsl(216, 20%, 88%)    — Subtle gray border
Primary:             hsl(205, 90%, 55%)    — Vivid ice-blue
Primary Foreground:  hsl(0, 0%, 100%)     — White on primary
Secondary:           hsl(216, 20%, 91%)    — Light gray
Muted:               hsl(216, 18%, 93%)    — Lighter gray
Muted Foreground:    hsl(216, 14%, 45%)   — Medium gray text
Accent:              hsl(216, 18%, 93%)    — Same as muted
Destructive:         hsl(0, 72%, 51%)     — Red for danger
Input:               hsl(216, 18%, 80%)    — Input border gray
Ring:                hsl(205, 90%, 55%)    — Focus ring = primary
```

### Dark Mode (`.dark`)
```
Background:          hsl(220, 55%, 5%)     — Ultra-deep navy
Foreground:          hsl(210, 30%, 94%)    — Near-white text
Card:                hsl(218, 50%, 8%)     — Very dark navy card
Card Border:         hsl(218, 40%, 12%)    — Subtle dark border
Border:              hsl(218, 40%, 13%)    — Dark border
Primary:             hsl(205, 90%, 60%)    — Brighter ice-blue
Secondary:           hsl(218, 35%, 13%)    — Dark navy
Muted:               hsl(218, 30%, 11%)    — Darker navy
Muted Foreground:    hsl(210, 20%, 55%)   — Medium-light gray
Accent:              hsl(218, 30%, 12%)    — Dark accent
Input:               hsl(218, 30%, 18%)    — Dark input
```

### Sidebar Colors (Both Modes)
The sidebar uses a consistently dark palette regardless of light/dark mode:
```
Light Mode Sidebar:  hsl(218, 50%, 12%)   — Deep navy background
Dark Mode Sidebar:   hsl(220, 60%, 6%)    — Even deeper navy
Sidebar Foreground:  hsl(210, 30%, 92%)   — Light text always
Sidebar Primary:     hsl(205, 90%, 55-60%) — Same primary blue
Sidebar Accent:      hsl(218, 35-40%, 13-18%) — Subtle highlight
```

### Chart Colors
```
Chart 1: hsl(205, 90%, 55-60%)  — Primary blue
Chart 2: hsl(215, 85%, 50-55%)  — Deeper blue
Chart 3: hsl(250, 80%, 60-68%)  — Purple
Chart 4: hsl(190, 80%, 42-48%)  — Teal
Chart 5: hsl(225, 75%, 65-70%)  — Light indigo
```

### Semantic Colors (Used Inline)
```
Emerald-400:   Success indicators, online status, mic active
Blue-400:      Vision capability, Google partnership, speaking state
Green-500:     NVIDIA partnership, model indicator
Indigo-400:    Meta partnership
Purple-400:    Search capability
Amber-400:     File capability, warning states
Cyan-400:      Vision capability
Pink-400:      Analysis capability
Red-400:       Error states, tool failures
```

### Elevation System
The elevation system uses semi-transparent overlays for hover/active states:
```
Light Mode:
  --elevate-1: rgba(0,0,0, 0.03)    — Subtle hover darkening
  --elevate-2: rgba(0,0,0, 0.08)    — Active/pressed darkening

Dark Mode:
  --elevate-1: rgba(255,255,255, 0.04)  — Subtle hover lightening
  --elevate-2: rgba(255,255,255, 0.09)  — Active/pressed lightening
```

### Button Outlines
```
Light Mode:  rgba(0,0,0, 0.10)
Dark Mode:   rgba(255,255,255, 0.10)
Badge Outline:
  Light:     rgba(0,0,0, 0.05)
  Dark:      rgba(255,255,255, 0.05)
```

---

## 3. Typography

### Font Families
```css
--font-sans:  Inter, system-ui, -apple-system, sans-serif
--font-serif: Georgia, serif
--font-mono:  JetBrains Mono, ui-monospace, monospace
```
- **Inter**: Primary UI font — weights 300-800 loaded
- **JetBrains Mono**: Code blocks, tool labels, model names, technical badges — weights 400-600

### Font Size Scale
```
9px   (text-[9px])    — Metadata: timestamps, model info, voice notes, partnership text
10px  (text-[10px])   — Labels: section headers, progress labels, entity badges
11px  (text-[11px])   — Small body: widget messages, tool previews, status text
12px  (text-xs)       — Navigation labels, sidebar items, secondary content
14px  (text-sm)       — Primary body text, conversation messages, form inputs
16px  (text-base)     — Page titles within content
18px  (text-lg)       — Section headings (## in markdown)
20px  (text-xl)       — Major headings (# in markdown)
24px  (text-2xl)      — Landing page subtitle
```

### Font Weight Usage
```
300 (font-light):     Not actively used, available
400 (font-normal):    Default body text
500 (font-medium):    Model names, navigation labels, user names
600 (font-semibold):  Section labels, sidebar title, widget title, badge text
700 (font-bold):      Page headings, ICE branding, landing title
800 (font-extrabold): Landing page hero text (tracking-[0.12em])
```

### Letter Spacing
```
tracking-wide:         0.025em — Sidebar title "ICE"
tracking-wider:        0.05em  — Entity section labels (uppercase)
tracking-widest:       0.1em   — Navigation group labels (uppercase)
tracking-[0.12em]:     0.12em  — Landing page hero subtitle
```

---

## 4. Layout Architecture

### Application Shell
```
┌──────────────────────────────────────────────────┐
│  Global Header (sticky, z-50, glass-effect)      │
│  [SidebarTrigger] [Install] [Lang] [Theme] [User]│
├──────┬───────────────────────────────────────────┤
│      │                                           │
│  S   │  Main Content Area                        │
│  i   │  (overflow-hidden, flex-1)                │
│  d   │                                           │
│  e   │  ┌─────────────────────────────────┐      │
│  b   │  │  Page Content (Router)          │      │
│  a   │  │                                 │      │
│  r   │  │                                 │      │
│      │  └─────────────────────────────────┘      │
│      │                                           │
└──────┴───────────────────────────────────────────┘
```

### Key Dimensions
```
Sidebar Width:           16rem (256px), collapsible to 3rem (48px)
Global Header Height:    ~44px (py-2 + content)
Content Max Width:       3xl (48rem / 768px) for conversation messages
Agent Toolbar Height:    ~40px
Input Area Height:       ~80-100px (textarea + attachments)
Full Height:             100dvh (dynamic viewport height for mobile)
```

### Stacking Order (z-index)
```
z-50:    Global header (sticky)
z-9999:  Floating widget, ICE Entity overlay
```

---

## 5. Landing Page

### File: `client/src/pages/landing.tsx`

### Visual Structure
```
┌────────────────────────────────────────────┐
│ NAV: [ICE logo text] ···· [Lang] [Sign In] │  ← fixed top, z-50
│                                            │
│                                            │
│        ╔══════════════════════╗             │
│        ║   Animated Logo     ║             │  ← Canvas, full-screen
│        ║  (Hexagon ↔ ICE)    ║             │  ← 38% from top
│        ╚══════════════════════╝             │
│                                            │
│                                            │
│     "Infinite · Control · Everywhere"      │  ← Hero subtitle
│                                            │
│          [ Get Started → ]                 │  ← CTA button
│                                            │
│ FOOTER: Owned by Absolute | absoluteksa.com│  ← absolute bottom
│         office@absoluteksa.com | © 2026    │
└────────────────────────────────────────────┘
```

### Background
Multi-layered radial gradient creating a deep space-like atmosphere:
```css
/* Base: Deep navy gradient */
background: radial-gradient(
  ellipse 120% 80% at 50% 30%,
  #0a1628 0%,     /* Dark navy-blue core */
  #0d1f3c 25%,    /* Slightly lighter navy */
  #091428 50%,    /* Mid navy */
  #060e1e 75%,    /* Darker navy */
  #030812 100%    /* Near-black edge */
);

/* Overlay: Subtle colored nebula spots */
background: 
  radial-gradient(circle at 30% 20%, rgba(56, 120, 200, 0.08), transparent 50%),
  radial-gradient(circle at 70% 60%, rgba(100, 60, 180, 0.06), transparent 40%),
  radial-gradient(circle at 50% 80%, rgba(40, 100, 160, 0.05), transparent 50%);
```

### Animated Logo (Canvas-Based)
The centerpiece is a full-screen `<canvas>` element that renders an animated morphing logo:

**Two States:**
1. **Hexagonal Logo**: A geometric hexagon with 6 outer edges, 6 center-to-midpoint lines, and 6 midpoint-to-outer lines (18 bezier curves total)
2. **ICE Text**: The letters "I", "C", "E" rendered as bezier curves with decorative brackets `< >`, accent arcs, and vertical bars (18 curves total)

**Morph Animation:**
- Phase cycle: 16 units (looping)
- 0-20%: Logo state (hexagon)
- 20-38%: Morphing to ICE text (cubic ease-in-out)
- 38-62%: ICE text state
- 62-80%: Morphing back to hexagon
- 80-100%: Logo state (hexagon)

**Visual Effects:**
- **Per-point drift**: Each of 13 control points has independent sinusoidal drift (1.5px X, 1.2px Y amplitude) that fades to 5% during ICE morph
- **Rotation**: Subtle continuous rotation (`sin(t * 0.15) * 0.04 rad`) during hexagon state
- **Breathing**: Scale oscillation (`sin(t * 0.6) * 0.012`) during hexagon state
- **Shimmer**: Per-curve gradient shimmer (`0.15 * sin(t * 2 + i * 0.8)`) visible during ICE morph
- **Depth shadow**: Per-curve shadow offset (`sin(t * 0.4 + i * 1.1) * 1.5px`) during hexagon state
- **Glow dots**: Radial gradient glow circles around ICE letter endpoints

**Color Layers:**
```
ICE Letters:     Linear gradient: rgba(120,200,255) → rgba(200,230,255) → rgba(100,180,255)
                 White highlight stroke at 30% opacity during morph
Brackets:        rgba(140, 180, 220) — Muted steel-blue
Accent Curves:   rgba(80, 130, 180) — Dark steel-blue
Dot Endpoints:   Matching colors with glow effects for letters
```

**Line Weights:**
```
ICE Letters:     2.5px (hexagon) → 4.5px (text) — Bold, prominent
Brackets:        2.0px → 3.0px — Medium
Accents:         1.5px → 2.0px — Thin, decorative
```

**Sizing:**
```
Scale: min(viewportWidth * 0.32, viewportHeight * 0.26, 220px)
Center Y: viewportHeight * 0.38
Responsive: Rebuilds on window resize with DPR scaling
```

### Hero Subtitle
```css
/* Gradient text effect */
background: linear-gradient(135deg, 
  #78c8ff 0%,    /* Ice blue */
  #a0d4ff 30%,   /* Lighter ice */
  #ffffff 50%,   /* White center flash */
  #a0d4ff 70%,   /* Lighter ice */
  #78c8ff 100%   /* Ice blue */
);
-webkit-background-clip: text;
-webkit-text-fill-color: transparent;
filter: drop-shadow(0 0 20px rgba(120, 200, 255, 0.3));
```
Font: `text-xl sm:text-2xl`, `font-bold`, `tracking-[0.12em]`, `uppercase`

### CTA Button
```
Background:  #1a3a5c (deep navy-blue)
Border:      #2a5a8c at 40% opacity
Text:        White
Shape:       rounded-full, px-10
Size:        lg
```

### Navigation Bar
- Fixed top, full width, z-50
- Max width 6xl centered
- Logo text: "ICE" in `text-sm font-medium text-white/30`
- Language toggle: `border-white/10 text-white/70 bg-white/5 rounded-full`
- Sign In button: Same ghost style with ArrowRight icon

### Footer
- Absolute bottom, z-10
- Text color: `text-white/20` (10px size)
- Company: "Owned by Absolute" in `text-white/25`
- Links: absoluteksa.com, office@absoluteksa.com with hover → `text-white/40`

---

## 6. Agent Page (Main Interface)

### File: `client/src/pages/agent.tsx`

### Two States

#### A. Home Screen (No Conversation Selected)
```
┌───────────────────────────────────┐
│ Toolbar: [≡ Conv] .... [Model ▼] [🔔]│
├───────────────────────────────────┤
│                                   │
│    Infinite · Control · Everywhere│  ← text-lg, text-primary
│                                   │
│  "Does everything, anytime,       │
│   anywhere — 28 tools, 20 AI      │
│   models, zero limits"            │
│                                   │
│  [Shell] [Code] [Files] [Search]  │  ← Capability badges
│  [Analysis] [Vision]              │
│                                   │
│  ● Powered by NVIDIA Nemotron...  │  ← Partnership lines
│  ● Powered by Google Gemma...     │
│  ● Powered by Meta Llama...       │
│  ● Wikipedia + DuckDuckGo + ...   │
│                                   │
│    [✨ New Conversation]          │  ← Primary button, size-lg
│  "Camera, mic & voice will..."    │
│                                   │
└───────────────────────────────────┘
```

#### B. Conversation View
```
┌───────────────────────────────────┐
│ Toolbar: [≡] .... [Model ▼] [🔔] │
├───────────────────────────────────┤
│ [← Back] Conversation Title       │  ← border-b, py-2
├───────────────────────────────────┤
│                                   │
│  ┌─────────────────────────────┐  │
│  │ Empty state OR messages     │  │
│  │                             │  │
│  │ 🤖 [Bot message bubble]    │  │
│  │        [User bubble] 👤    │  │
│  │ 🤖 [Streaming content]    │  │
│  │    [Progress bar]          │  │
│  │    [Tool execution blocks] │  │
│  └─────────────────────────────┘  │
│                                   │
├───────────────────────────────────┤
│ Input: [📎] [📷] [Textarea] [Mic]│
│        [🎤 Listening...]  [Send]  │
│ Model: Nemotron 30B | 28 tools    │
└───────────────────────────────────┘
```

### Toolbar Components
```
Left:   [PanelLeftOpen] — Opens conversation drawer (Sheet, slides from left)
Right:  [Cpu + Model Select] — 160px wide, grouped by provider (NVIDIA/Google/Meta/Other)
        [Bell/BellOff] — Notification toggle (only if browser supports)
```

### Model Selector
Provider groups with color-coded headers:
```
NVIDIA:  text-green-500, bg-green-500 dot
Google:  text-blue-400, bg-blue-400 dot
Meta:    text-indigo-400, bg-indigo-400 dot
Others:  Default text color
```
Each model shows: Name, Vision icon (eye), Provider badge, optional description

### Conversation Drawer (Sheet)
- Opens from left side via `Sheet` component
- Width: `w-80` (320px)
- Header: MessageSquare icon + "Conversations" title
- New Conversation button (full width, primary)
- Conversation list with hover actions (Share, Delete — visibility toggled on hover)
- Active conversation highlighted with `bg-accent`

### Message Bubbles
```
User Messages:
  - Aligned right (justify-end)
  - bg-primary text-primary-foreground
  - Rounded-xl, px-4 py-3
  - Max width 80%
  - User avatar: 8x8 rounded-lg, bg-secondary

Assistant Messages:
  - Aligned left (justify-start)
  - bg-card border border-border
  - Rounded-xl, px-4 py-3
  - Max width 80%
  - Bot avatar: 8x8 rounded-lg, bg-primary/10, border-primary/20
```

### Tool Call Blocks
Expandable blocks within assistant messages:
```
┌─────────────────────────────────────────┐
│ [Icon] [tool-name] `command preview`  ✓ ▶│  ← Collapsed
├─────────────────────────────────────────┤
│ INPUT:                                  │  ← Expanded
│ ls -la /projects                        │
│─────────────────────────────────────────│
│ OUTPUT:                                 │
│ total 24                                │
│ drwxr-xr-x 2 user user 4096 ...        │
└─────────────────────────────────────────┘
```
- Icon from `TOOL_ICONS` map (22+ tool icons)
- Status: Spinner (running), Green checkmark (success), Red X (error)
- Tool label: Translated via `agent.toolLabel_{tool}` key

### Streaming State
Shows in real-time:
- Progress bar: `h-1.5 bg-muted rounded-full` track, `bg-primary` fill
- Round counter: "Round 3 / 15 · 12 remaining · 5 steps done"
- Live tool blocks accumulate as they execute
- Streaming text renders via `MarkdownContent` component

### Markdown Rendering
Supports:
- `# ## ###` headings (h1/h2/h3 with proper sizing)
- `**bold**` and `*italic*`
- `` `inline code` `` with bg-muted styling
- ``` code blocks with language label, monospace font, and Live Preview for HTML/CSS/JS
- `> blockquotes` with left border
- `- bullet lists` and `1. numbered lists`
- Sanitized via DOMPurify

### Live Preview
For HTML/CSS/JS code blocks, an expandable iframe preview:
- Sandboxed (`allow-scripts` only)
- Dark-themed body within iframe
- 200-500px height range
- Toggle button with Monitor icon

### Input Area
```
┌────────────────────────────────────┐
│ [Image preview with × remove]      │
├────────────────────────────────────┤
│ [📎 Upload] [📷 Camera] [Textarea]│
│ [🎤 Mic toggle]          [Send →] │
├────────────────────────────────────┤
│ 💡 Status text / model info       │
└────────────────────────────────────┘
```
- Textarea: auto-resize (min 2 rows, max 6), Shift+Enter for newlines, Enter to send
- File upload: Images (preview), PDFs (base64), text files (content injected)
- Camera capture: Uses entity camera stream → canvas → dataURL
- Mic: Starts speech recognition via entity hook
- Send button: disabled during streaming or empty input

---

## 7. Sidebar Navigation

### File: `client/src/components/app-sidebar.tsx`

### Structure
```
┌──────────────────┐
│  [⚡ ICE]        │  ← SidebarHeader: Zap icon, title, subtitle
│  Infinite·Contro…│    Green dot indicator (online status)
│                  │
│  NAVIGATION      │  ← SidebarGroupLabel (uppercase, tracking-widest)
│  ✨ ICE Agent    │  ← Home route "/"
│  📁 Projects     │
│  🏆 Showcase     │
│  📊 Command Ctr  │
│  📜 Audit Logs   │
│  🛡 Policies     │
│  ⚠ Incidents [3] │  ← Badge with count
│  🎤 Voice Console│
│  🛡 Authority    │
│  ⬆ Upgrades     │
│  🧠 Memory       │
│  👥 Analytics    │
│  📈 AI Dashboard │
│  ⏰ Sched. Tasks │
│  🧩 Plugins      │
│  ⚙ Settings     │
│  👤 User Mgmt*   │  ← Admin only
│                  │
│  SYSTEM          │  ← SidebarGroupLabel
│  ● MANUAL_ONLY   │    Green pulse dot
│  "All actions..." │
│                  │
│  [🛑 Emergency]  │  ← SidebarFooter: Destructive button
└──────────────────┘
```

### RTL Support
Sidebar renders on `right` side when Arabic is selected:
```tsx
<Sidebar side={isRTL ? "right" : "left"}>
```

### Active State
```tsx
const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
```
Active items use Shadcn's built-in `isActive` prop on `SidebarMenuButton`.

---

## 8. Global Header

### File: `client/src/App.tsx` → `AuthenticatedApp` component

```
┌────────────────────────────────────────────────────┐
│ [☰]                    [Install] [🌐] [🌙] [👤 ▶] │
│ SidebarTrigger            PWA    Lang  Theme  User  │
└────────────────────────────────────────────────────┘
```

### Styling
```tsx
<header className="flex items-center justify-between gap-2 px-3 py-2 
  border-b sticky top-0 z-50 bg-background/80 glass-effect">
```
- Sticky positioning with glass-effect (12px backdrop blur)
- Semi-transparent background (`bg-background/80`)
- z-50 stacking

### Components
1. **SidebarTrigger**: Toggles sidebar collapse
2. **InstallButton**: Only shows when PWA install is available and not yet installed
3. **LanguageToggle**: Switches between en-US and ar-SA
4. **ThemeToggle**: Sun/Moon icons, toggles light/dark
5. **UserMenu**: Avatar (with fallback initials) + name (hidden on small screens) + Logout button

---

## 9. Animated Logo System

### Files:
- `client/src/pages/landing.tsx` → `AnimatedLogo` (full-screen canvas)
- `client/src/components/ice-entity-overlay.tsx` → `MiniAnimatedLogo` (component-sized canvas)

### MiniAnimatedLogo
A smaller version of the landing page animation used as an icon throughout the app:

**Usage Locations:**
- Floating widget FAB button (48px)
- Floating widget header (28px)
- Floating widget messages (18px)
- Entity overlay camera placeholder (80px expanded, 28px minimized)
- Entity overlay show button (40px)
- Widget minimized state (22px)
- Widget empty state (40px)

**Technical Details:**
- Same morph algorithm as full AnimatedLogo but scaled to component size
- `size` prop controls dimensions (default 64px)
- DPR-aware canvas rendering
- Drift amplitude reduced (0.8px X, 0.6px Y vs 1.5px/1.2px for full version)
- Line widths: 1.2-2.0px for letters (vs 2.5-4.5px full)
- Dot radii: 2.5px for letters (vs 5.5px full)
- Same 16-phase morph cycle
- Independent animation frame loop per instance

---

## 10. Widget Avatar (ICE Mascot)

### File: `client/src/components/widget-avatar.tsx`

### Avatar States
```
idle:       Gentle breathing animation (3s cycle, scale 1→1.04)
thinking:   Tilting/nodding motion (1.5s, translate + rotate)
processing: 360° continuous rotation (0.8s linear)
success:    Celebratory bounce (0.6s, scale 1→1.15 + rotation)
error:      Horizontal shake (0.4s × 3 iterations)
listening:  Pulse scale + opacity (1s, scale 1→1.06)
```

### Visual Composition (SVG)
```
┌────────────────────────────┐
│  Glow circle (bg radial)   │
│    ┌────────────────────┐  │
│    │  Outer ring (stroke)│  │
│    │    ┌──────────┐    │  │
│    │    │ Core     │    │  │
│    │    │(eyes,    │    │  │
│    │    │ mouth)   │    │  │
│    │    └──────────┘    │  │
│    └────────────────────┘  │
│  ○ ○ ○ Particles ○ ○ ○    │
└────────────────────────────┘
```

### Dimensions
```
Core radius:    22% of size
Ring radius:    35% of size
Glow radius:    Ring + 4px
Eye spacing:    40% of core radius
Eye Y position: Core center - 15% of radius
Mouth Y:        Core center + 30% of radius
```

### Time-of-Day Colors
```
Morning (5-12):   Core #34d399, Ring #6ee7b7, Particle #fbbf24  (Green/Gold)
Afternoon (12-17): Core #2dd4bf, Ring #5eead4, Particle #38bdf8  (Teal/Blue)
Evening (17-21):  Core #818cf8, Ring #a5b4fc, Particle #f472b6  (Indigo/Pink)
Night (21-5):     Core #6366f1, Ring #818cf8, Particle #c084fc  (Deep Indigo/Purple)
```

### Eye Expressions
```
open:      Two circles (default)
happy:     Upward curved arcs (U-shaped)
worried:   Enlarged circles shifted down
look-up:   Circles shifted up with ice-eye-think animation
focused:   Narrow horizontal rectangles (squinting)
```

### Mouth Expressions
```
smile:     Upward curve (default)
grin:      Wide upward curve
frown:     Downward curve
working:   Small pulsing circle (ice-mouth-work animation)
open:      Ellipse (surprised)
neutral:   Horizontal line
```

### Particle System
- 5 particles in idle state, 8 during success
- Positioned on ring circumference at equal angles
- Each particle has staggered animation delay (0.15s × index)
- Colors alternate between particle and ring colors
- Size: 1.5px normal, 2.5px on success

---

## 11. Floating Widget

### File: `client/src/components/floating-widget.tsx`

### Three States

#### A. FAB (Collapsed)
```
┌─────┐
│ Logo│  ← Fixed bottom-right, 16×16 rounded-full
│     │     MiniAnimatedLogo 48px, shadow-lg
└─────┘
```
Position: `fixed bottom-6 right-6 z-[9999]`

#### B. Minimized
```
┌──────────────────────────────────┐
│ ≡ [Logo] ICE [⟳] [Model] [⬜][×]│  ← Draggable, rounded-full
└──────────────────────────────────┘
```
- Draggable via mouse events
- Shows streaming indicator if active
- Model name badge

#### C. Expanded
```
┌────────────────────────────────┐
│ ≡ [Logo] ICE         [−] [×]  │  ← Draggable header
│ 🔲 Model: Auto Select         │
├────────────────────────────────┤
│                                │
│ [Logo] Ask ICE anything.       │  ← Empty state
│ [Shell] [Code] [Search] [Anal]│
│                                │
│  Or chat messages...           │
│                                │  ← Max height 360px, scrollable
│  👤 User message bubble        │
│  🤖 Assistant with tools       │
│  🤖 [Streaming...]            │
│                                │
├────────────────────────────────┤
│ [Textarea] [Send]              │  ← Input area
│ 🔲 Auto model selection        │
└────────────────────────────────┘
```

### Dimensions
```
Width:           360px
Max Height:      min(520px, calc(100vh - 40px))
Message Area:    max-height 360px, scrollable
```

### Dragging
Mouse-based drag system:
- `mousedown` on header → set isDragging + offset
- `mousemove` → update position (clamped to viewport)
- `mouseup` → stop dragging

### Conversation Sync
- Syncs with main agent's selected conversation via `syncConversationId` prop
- Auto-loads latest conversation if no sync target
- Creates new conversation on first message if none exists

### Message Rendering
Smaller than main agent view:
- Text size: 11px body, 10px tool labels, 9px metadata
- MiniToolBlock: Compact tool execution display
- MiniMarkdown: Truncated to 2000 chars, simplified rendering
- User bubbles: `bg-primary text-primary-foreground`
- Assistant bubbles: `bg-muted/30 border border-border`

---

## 12. ICE Entity Overlay

### File: `client/src/components/ice-entity-overlay.tsx`

### Three States

#### A. Hidden (FAB Button)
```
┌──────┐
│ Logo │  ← Bottom-right FAB, 14×14 rounded-full
│  ●   │    Green dot if mic/camera active
└──────┘
```
Background: `radial-gradient(circle, #0d1f3c 0%, #060e1e 100%)`

#### B. Minimized
```
┌───────────────────────────────────────┐
│ ≡ [Camera/Logo] ● ●  [⬜]            │  ← Draggable, rounded-full
└───────────────────────────────────────┘
```
- 8×8 rounded camera preview or MiniAnimatedLogo
- Green dot = mic+listening, Blue dot = speaking

#### C. Expanded (Full Panel)
```
┌──────────────────────────────────────┐
│ ≡ ICE [ACTIVE]           [−] [×]    │  ← Draggable header
├──────────────────────────────────────┤
│                                      │
│  ┌──────────────────────────────┐   │
│  │  Camera Feed / Animated Logo │   │  ← aspect-video
│  │  [👁 Seeing]    [👂 Hearing]│   │  ← Status badges
│  │  [🔊 Speaking]              │   │
│  │                              │   │
│  │  ║║║║║ Voice bars ║║║║║     │   │  ← When speaking
│  └──────────────────────────────┘   │
│                                      │
│ 🎤 Listening:                        │  ← Transcript panel
│ "What you said appears here..."      │
│                                      │
│ 💬 Processing command...             │  ← Agent status
│                                      │
│ Progress: Round 3/15 · 12 remaining  │  ← Progress bar
│ [████████░░░░░░░░░░] 20%            │
│                                      │
│ [Type a message...]          [Send]  │  ← Text input
├──────────────────────────────────────┤
│ 📷 🎤 🔇                  [Cam] [Mic]│  ← Control buttons
│ [Stop Speaking]                       │
└──────────────────────────────────────┘
```

### Camera View
```css
/* Background when no camera */
background: radial-gradient(
  ellipse at 50% 40%, 
  #0d1f3c 0%, 
  #060e1e 60%, 
  #030812 100%
);
```
- Camera video: mirrored horizontally (`scale-x-[-1]`)
- Status badges: `bg-black/60 text-white border-0` overlaid on video

### Voice Bars
5 animated bars during speaking state:
```css
animation: ice-voice-bar 0.5s ease-in-out {i * 0.1}s infinite alternate;
/* Transforms from scaleY(0.3) to scaleY(1) */
```

### Dragging
Supports both mouse and touch:
- `mousedown`/`touchstart` → capture offset
- `mousemove`/`touchmove` → update position
- `mouseup`/`touchend` → release
- Constrained to viewport boundaries

---

## 13. Theming & Dark/Light Mode

### File: `client/src/components/theme-provider.tsx`

### Implementation
```tsx
ThemeProvider → React Context
  ├── State: "dark" | "light" (localStorage key: "ice-theme")
  ├── Default: "dark"
  ├── Effect: Adds/removes "dark" class on <html>
  └── toggleTheme: Switches between modes
```

### Tailwind Configuration
```ts
// tailwind.config.ts
darkMode: ["class"]
```
This enables class-based dark mode via the `.dark` class on the root element.

### Theme Toggle Button
```
Dark mode active: Sun icon (☀) — click to switch to light
Light mode active: Moon icon (🌙) — click to switch to dark
```
Button: `size="icon" variant="ghost"`

---

## 14. Internationalization & RTL

### Supported Locales
```
en-US: English (Left-to-Right)
ar-SA: Arabic (Right-to-Left)
```

### Translation System
- Library: `react-i18next`
- Namespace: `common` (single namespace)
- Files: `client/src/locales/en-US/common.json`, `client/src/locales/ar-SA/common.json`

### RTL Handling
When Arabic is selected:
```tsx
document.documentElement.dir = "rtl";
document.documentElement.lang = "ar-SA";
```

Sidebar position flips:
```tsx
<Sidebar side={isRTL ? "right" : "left"}>
```

Sheet (conversation drawer) opens from the appropriate side.

### Translation Keys Structure
```json
{
  "app": { "title", "subtitle", "mode", "modeDesc" },
  "nav": { "navigation", "system", "commandCenter", ... (16 items) },
  "agent": { "title", "description", "conversations", "newChat", "placeholder", 
             "thinking", "processing", "usingTool", "toolLabel_*", "ex1"-"ex6",
             "capShell"-"capVision", "iceI", "iceC", "iceE", "iceTagline",
             "nvidiaPartnership", "googlePartnership", "metaPartnership", ... },
  "entity": { "active", "seeing", "hearing", "speaking", "transcript", ... },
  "widget": { "title", "placeholder", "emptyMessage", "autoModel", "autoNote" },
  "auth": { "login" },
  "landing": { "getStarted", "allRights" },
  "common": { "error", "loading", "back" },
  "projects": { "title", "subtitle", ... },
  "pwa": { "install" }
}
```

---

## 15. Animation System

### CSS Keyframe Animations (defined in `client/src/index.css`)

#### ICE Avatar Animations
```
ice-breathe-kf:      Scale 1 → 1.04 → 1 (3s, ease-in-out, infinite)
ice-think-kf:        TranslateY + Rotate oscillation (1.5s)
ice-process-kf:      360° rotation (0.8s, linear)
ice-celebrate-kf:    Scale 1→1.12→1.08→1.15→1 + rotation (0.6s)
ice-shake-kf:        Horizontal shake ±3px (0.4s × 3)
ice-pulse-listen-kf: Scale 1→1.06 + opacity 1→0.85 (1s)
ice-ring-spin-kf:    Ring 360° rotation (2s, linear)
ice-ring-pulse-kf:   Opacity 0.3→0.7 pulse (2s)
ice-eye-think-kf:    Eye movement ±1px (2s)
ice-mouth-work-kf:   Mouth radius 1.2→2 pulse (0.6s)
ice-particle-orbit:  Opacity 0.4→1 + scale 0.8→1.3 (2s)
ice-glow-pulse:      Opacity 0.6→1 glow (3s)
ice-voice-bar:       ScaleY 0.3→1 (0.5s, alternate)
```

#### Landing Page Animations
```
code-orbit-1:        8s orbit with rotation and scale
code-orbit-2:        10s counter-orbit
code-orbit-3:        12s diagonal orbit
code-orbit-4:        9s reverse orbit
code-float-center:   3s vertical float ±8px
```

#### Utility Animations
```
pulse-glow:          Opacity 0.4→1 pulse (2s) — Status indicators
float:               TranslateY ±4px (3s) — Floating elements
neon-flicker:        Text-shadow flicker (4s) — Neon text effect
```

### CSS Utility Classes
```css
.glass-effect:       backdrop-filter: blur(12px)
.animate-pulse-glow: pulse-glow 2s ease-in-out infinite
.animate-float:      float 3s ease-in-out infinite
.neon-text:          Primary color + neon-flicker animation
```

---

## 16. Interaction Patterns

### Elevation System
Two utility classes from `index.css`:
```
.hover-elevate:     Applies --elevate-1 overlay on hover
.active-elevate-2:  Applies --elevate-2 overlay on active/press
```
- These use `::after` pseudo-elements with absolute positioning
- Inherit border-radius from parent
- Compatible with any background color
- NOT compatible with overflow-hidden

### Button Variants Used
```
default:    Primary background, white text — CTAs, Send buttons
ghost:      Transparent, foreground text — Toolbar icons, actions
outline:    Border, transparent bg — Landing page buttons
destructive: Red background — Emergency stop, delete actions
secondary:  Muted background — Status badges
```

### Button Sizes Used
```
default:  min-h-9 — Standard buttons
sm:       min-h-8 — Compact buttons (Install PWA)
lg:       min-h-10 — Landing CTA, New Conversation
icon:     h-9 w-9 — Icon-only buttons (theme, lang, sidebar trigger)
```

### Toggle Pattern
```tsx
<Button className="toggle-elevate toggle-elevated" />  // Active state
<Button className="toggle-elevate" />                   // Inactive state
```

### Scrollbar Styling
```css
::-webkit-scrollbar           { width: 6px; height: 6px }
::-webkit-scrollbar-track     { background: transparent }
::-webkit-scrollbar-thumb     { background: hsl(--muted-foreground / 0.2); border-radius: 3px }
::-webkit-scrollbar-thumb:hover { background: hsl(--muted-foreground / 0.3) }
```

---

## 17. Component Library

### Shadcn UI Components Used
```
accordion, alert, alert-dialog, aspect-ratio, avatar,
badge, breadcrumb, button, calendar, card, carousel,
chart, checkbox, collapsible, command, context-menu,
dialog, drawer, dropdown-menu, form, hover-card, input,
input-otp, label, menubar, navigation-menu, pagination,
popover, progress, radio-group, resizable, scroll-area,
select, separator, sheet, sidebar, skeleton, slider,
switch, table, tabs, textarea, toast, toaster, toggle,
toggle-group, tooltip
```

### Custom Components
```
AppSidebar:         Navigation sidebar with nav items + emergency stop
ThemeProvider:      Dark/light mode context provider
ThemeToggle:        Sun/Moon toggle button
FloatingWidget:     Draggable mini-chat panel
IceEntityOverlay:   Camera/mic/voice floating panel
MiniAnimatedLogo:   Reusable animated hexagon↔ICE canvas
WidgetAvatar:       SVG mascot with states and time-of-day colors
MiniAvatar:         Compact version of WidgetAvatar
StatusBadge:        Task/system status indicator
AdminSuperpowers:   12-feature analytics dashboard
```

---

## 18. Responsive & Mobile

### Breakpoints (Tailwind defaults)
```
sm:  640px  — Hero text sizes, user name visibility
md:  768px  — (available but sparingly used)
lg:  1024px — (available)
xl:  1280px — (available)
```

### Mobile Adaptations
- Full-height viewport: `height: 100dvh` (dynamic viewport for iOS Safari)
- Sidebar: Collapses to icon-only mode (3rem width)
- User name: `hidden sm:inline` — hidden on small screens
- Hero subtitle: `text-xl sm:text-2xl` — smaller on mobile
- Conversation drawer: Full-height slide-over sheet
- Entity overlay: Touch-friendly drag events
- Floating widget: Constrained to viewport boundaries

### Touch Support
- Entity overlay: `onTouchStart`, `touchmove`, `touchend` events
- Passive touch listeners for performance
- Touch-friendly button sizes (minimum 36px touch targets via Shadcn defaults)

---

## 19. PWA Support

### Manifest
```
Service Worker:   Network-first caching strategy
Install Prompt:   Conditional button in global header
Standalone Check: Hides install button when already installed
```

### Install Flow
```tsx
function InstallButton() {
  const { canInstall, isStandalone, install } = usePWA();
  if (isStandalone || !canInstall) return null;
  // Shows Download icon + "Install App" text
}
```

---

## 20. Accessibility

### Data-TestID Convention
Every interactive and meaningful element has a `data-testid`:
```
Interactive:  button-{action}     (button-send, button-theme-toggle)
              input-{purpose}     (input-entity-text)
              select-{name}       (select-model)
              link-{target}       (link-home, link-nav-agent)
Display:      text-{content}      (text-user-name, text-ice-acronym)
              badge-{type}        (badge-model-provider)
              status-{state}      (status-tool-success)
Dynamic:      {type}-{desc}-{id}  (conversation-item-5, message-user-12)
```

### ARIA
- Canvas elements: `aria-hidden="true"`
- Interactive elements maintain semantic HTML (buttons, links, inputs)
- Form labels via Shadcn Form component
- Screen reader text via semantic structure

---

## 21. File Map

```
client/src/
├── index.css                        — Global styles, CSS variables, animations
├── App.tsx                          — Root: Auth routing, shell layout
├── pages/
│   ├── landing.tsx                  — Public landing page with animated logo
│   ├── agent.tsx                    — Main AI conversation interface
│   ├── admin.tsx                    — Admin dashboard (12 superpowers)
│   ├── dashboard.tsx                — Command center
│   ├── projects.tsx                 — Project management
│   ├── settings.tsx                 — User settings
│   ├── memory.tsx                   — Persistent memory viewer
│   ├── analytics.tsx                — User analytics
│   ├── ai-dashboard.tsx             — AI model dashboard
│   ├── incidents.tsx                — Incident tracker
│   ├── audit-logs.tsx               — Audit trail
│   ├── policies.tsx                 — Governance policies
│   ├── voice-console.tsx            — Voice interface
│   ├── authority.tsx                — Authority management
│   ├── upgrades.tsx                 — System upgrades
│   ├── showcase.tsx                 — Project showcase
│   ├── scheduled-tasks.tsx          — Task scheduler
│   ├── plugins.tsx                  — Plugin system
│   ├── pending-approval.tsx         — User approval gate
│   ├── task-detail.tsx              — Task detail view
│   └── not-found.tsx                — 404 page
├── components/
│   ├── app-sidebar.tsx              — Navigation sidebar
│   ├── theme-provider.tsx           — Dark/light mode context
│   ├── theme-toggle.tsx             — Theme switch button
│   ├── floating-widget.tsx          — Draggable mini-chat widget
│   ├── ice-entity-overlay.tsx       — Camera/mic overlay + MiniAnimatedLogo
│   ├── widget-avatar.tsx            — SVG mascot with expressions
│   ├── admin-superpowers.tsx        — 12 analytical features
│   ├── status-badge.tsx             — Status indicator
│   └── ui/                          — 54 Shadcn UI components
├── hooks/
│   ├── use-ice-entity.ts            — Camera, mic, TTS, speech recognition
│   ├── use-auth.ts                  — Authentication state
│   ├── use-notifications.ts         — Browser notifications
│   ├── use-pwa.ts                   — PWA install state
│   └── use-toast.ts                 — Toast notifications
├── lib/
│   ├── queryClient.ts               — TanStack Query setup
│   └── i18n.ts                      — i18next configuration
└── locales/
    ├── en-US/common.json            — English translations
    └── ar-SA/common.json            — Arabic translations

tailwind.config.ts                   — Tailwind + Shadcn theme configuration
```

---

## Color Quick Reference

| Token | Light Mode | Dark Mode | Usage |
|-------|-----------|-----------|-------|
| `--background` | `216 30% 96%` | `220 55% 5%` | Page background |
| `--foreground` | `216 30% 10%` | `210 30% 94%` | Default text |
| `--card` | `210 25% 99%` | `218 50% 8%` | Card surfaces |
| `--primary` | `205 90% 55%` | `205 90% 60%` | Brand blue, CTAs |
| `--secondary` | `216 20% 91%` | `218 35% 13%` | Secondary surfaces |
| `--muted` | `216 18% 93%` | `218 30% 11%` | Muted backgrounds |
| `--muted-foreground` | `216 14% 45%` | `210 20% 55%` | Secondary text |
| `--destructive` | `0 72% 51%` | `0 72% 45%` | Error/danger |
| `--sidebar` | `218 50% 12%` | `220 60% 6%` | Sidebar background |
| `--border` | `216 20% 88%` | `218 40% 13%` | Borders |

---

*Document generated from codebase analysis. Last updated: February 2026.*
*Owned by Absolute — absoluteksa.com*
