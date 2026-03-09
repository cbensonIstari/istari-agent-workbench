# Istari Agent Workbench

> A custom fork of [vibe-kanban](https://github.com/BloopAI/vibe-kanban) tailored for the **Istari** defence-engineering platform — combining AI coding agents, a digital-thread file browser, document/notebook viewing, and MCP server orchestration in a single workbench interface.

---

## What is this?

Istari builds a **digital thread** for complex engineered systems: every CAD model, SysML diagram, simulation result, and requirements doc lives in one traceable registry. The hard part has always been *doing things* with that data — exploring artefacts, understanding context, and steering autonomous agents toward the right answer.

**Istari Agent Workbench** solves that by embedding a full AI-agent task runner (vibe-kanban) directly beside the file browser, document viewer, and notebook renderer that engineers already use. The result is a three-column layout where:

- **Left panel** — browse the Istari digital registry (folders, files, metadata)
- **Centre panel** — chat with an AI coding agent (Claude Code, Codex, AMP, etc.)
- **Right panel** — view the artefact the agent is working on (markdown, Jupyter notebooks) *or* manage your agent pool / MCP servers

Engineers can click a file, immediately see it rendered, and ask an agent to explain it, transform it, or generate downstream artefacts — all without leaving the workbench.

---

## Screenshot

```
┌────────────────────────────────────────────────────────────────────────────┐
│  ⬛ ISTARI AGENT WORKBENCH                               [Standard view ↗] │
├──────────────────┬──────────────────────────────┬───────────────────────────┤
│  📁 Files        │   💬 Chat                    │  📄 Document  🤖 Agents  │
│                  │                              │                           │
│  > systems/      │  ┌──────────────────────┐   │  # README.md              │
│    ├─ README.md  │  │ Explain the MBSE     │   │                           │
│    ├─ model.sysml│  │ model constraints in │   │  This project uses SysML  │
│    └─ sim/       │  │ this SysML file      │   │  to define...             │
│  > notebooks/    │  └──────────────────────┘   │                           │
│    └─ analysis.  │                              │  [Python notebook cells   │
│       ipynb      │  Claude Code ✦ Recommended   │   rendered inline]        │
│                  │  [Send ↵]                    │                           │
└──────────────────┴──────────────────────────────┴───────────────────────────┘
```

---

## Features

### Five views in one interface
| View | What it shows |
|------|---------------|
| **File Browser** | Istari digital-thread registry — folders, files, metadata pulled from the MCP server |
| **Chat** | Full vibe-kanban AI agent session — multi-turn conversation, diff view, task timeline |
| **Document Viewer** | Renders README / Markdown files with syntax-highlighted code blocks (Milkdown) |
| **Notebook Viewer** | Renders Jupyter `.ipynb` files — code cells, markdown cells, output blocks |
| **Agents Panel** | Shows configured coding agents (Claude Code ✦ recommended), MCP server connections, and a slot for custom executors |

### Istari brand identity
- Purple-blue brand palette (replaces vibe-kanban orange)
- Inter + Roboto Mono typography
- Istari wordmark, compass icon, and favicon throughout
- Classification banner (CUI / FOUO / UNCLASSIFIED) at top of every page

### Agent-first defaults
- **Claude Code** is the default and recommended executor
- Workbench mode is on by default when you open any workspace
- `V W` keyboard shortcut to toggle Workbench ↔ Standard view
- Persisted panel sizes (survive page refresh via Zustand + localStorage)

### MCP orchestration
- **Istari Digital Registry** MCP server — reads engineering files, CAD metadata, SysML, and simulation artefacts from the Istari digital thread
- Extendable: add Playwright (browser automation), Context7 (live docs), or any custom MCP server via the Agents panel
- MCP servers configured in `crates/executors/default_mcp.json`

---

## Architecture

```
vibe-kanban (upstream)
└── Istari customisations
    ├── packages/public/
    │   ├── istari-logo.svg              # Wordmark (light + dark)
    │   ├── istari-icon.svg              # Compass icon
    │   ├── favicon-istari.svg           # Browser tab icon
    │   └── mcp/istari_logo.svg          # MCP server logo
    │
    ├── packages/web-core/src/
    │   ├── pages/workspaces/
    │   │   ├── WorkspacesLayout.tsx     # + isWorkbenchMode 3-column layout
    │   │   ├── IstariAgentsPanel.tsx    # NEW — agents + MCP servers panel
    │   │   ├── IstariFileBrowserPanel.tsx # NEW — registry file tree
    │   │   ├── IstariFileViewerContainer.tsx # NEW — routes .md / .ipynb
    │   │   ├── IstariMarkdownViewerPanel.tsx  # NEW — Milkdown renderer
    │   │   └── IstariNotebookViewerPanel.tsx  # NEW — Jupyter renderer
    │   │
    │   ├── shared/
    │   │   ├── stores/
    │   │   │   ├── useUiPreferencesStore.ts   # + isWorkbenchMode state
    │   │   │   ├── useIstariFilePreviewStore.ts # NEW — selected file state
    │   │   │   └── useChatInjectionStore.ts   # NEW — inject files into chat
    │   │   ├── actions/index.ts         # + ToggleWorkbenchMode action (V W)
    │   │   ├── hooks/useActionVisibilityContext.ts # + isWorkbenchMode
    │   │   ├── types/actions.ts         # + isWorkbenchMode field
    │   │   └── components/ClassificationBanner.tsx # NEW — CUI/FOUO banner
    │   │
    │   ├── app/styles/new/index.css     # Istari purple brand + Inter font
    │   └── i18n/locales/en/common.json  # "Istari Agent Workbench" strings
    │
    ├── packages/local-web/
    │   ├── index.html                   # Title, favicon, meta
    │   └── vite.config.ts               # Removed BloopAI Sentry
    │
    └── scripts/
        └── istari-mcp-server.js         # NEW — Istari registry MCP server
```

### State management
| Store | Purpose |
|-------|---------|
| `useUiPreferencesStore` | `isWorkbenchMode`, persisted pane sizes |
| `useIstariFilePreviewStore` | Currently selected file from browser |
| `useChatInjectionStore` | Queue messages / file references into the chat box |

### How "workbench mode" works
1. `isWorkbenchMode` defaults to `true` in `useUiPreferencesStore`
2. `WorkspacesLayout` checks this flag first; if set, renders the 3-column `react-resizable-panels` layout instead of the standard vibe-kanban layout
3. Clicking a file in `IstariFileBrowserPanel` sets `useIstariFilePreviewStore.previewFile`
4. A `useEffect` in `WorkspacesLayout` detects the new file and flips the right panel to the **Document** tab
5. `IstariFileViewerContainer` routes to the correct renderer based on file extension (`.md` → Milkdown, `.ipynb` → notebook renderer, others → raw text / coming soon)

---

## Running locally

### Prerequisites
- **Node ≥ 18** + **pnpm** (`npm install -g pnpm`)
- **Rust nightly-2025-12-04** (`rustup toolchain install nightly-2025-12-04`)

### Install
```bash
git clone https://github.com/cbensonIstari/istari-agent-workbench
cd istari-agent-workbench
pnpm install
```

### Development (frontend only — no Rust required for UI iteration)
```bash
pnpm run local-web:dev
# → http://localhost:3000
```
API calls gracefully fail until the backend starts (UI renders immediately).

### Full stack (with Rust backend)
```bash
# Terminal 1 — Rust API server (first build: ~5-10 min)
cargo run --bin server

# Terminal 2 — Vite dev server
pnpm run local-web:dev
```

### Production build
```bash
pnpm run build
cargo build --release
```

---

## The bigger idea

This prototype explores a pattern that will become increasingly important in complex engineering environments:

**AI agents need context, and context lives in the digital thread.**

Today, an engineer using Claude Code has to manually copy-paste file paths, paste snippets into the chat, and explain system architecture from scratch on every session. The Istari Agent Workbench collapses that gap: the agent can *see* the digital thread directly through the MCP server, the engineer can click any artefact to bring it into context, and the conversation history is scoped to the workspace.

The MCP server architecture (`scripts/istari-mcp-server.js`) is intentionally thin today — it reads from a static registry fixture — but is designed to be swapped out for a live Istari API call that returns real CAD models, SysML requirements, and simulation telemetry.

### What's next
- [ ] Live Istari Registry MCP server (authenticated API, not fixture data)
- [ ] File "inject into chat" button — single click to add any artefact as context
- [ ] Diff view for AI-generated artefact changes (leverages existing vibe-kanban diff renderer)
- [ ] Classification-aware filtering (only show artefacts at or below current clearance banner)
- [ ] Agent chaining — hand off between Claude Code (reasoning) → Codex (fast codegen)
- [ ] Persistent agent memory scoped to a workspace / programme

---

## Upstream

This is a fork of **[vibe-kanban](https://github.com/BloopAI/vibe-kanban)** by BloopAI (MIT licence).
All Istari-specific additions are in the `Istari customisations` layer described above and are kept maximally non-invasive to the upstream to ease future rebasing.

---

*Built as a prototype — March 2026*
