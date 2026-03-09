/**
 * IstariAgentsPanel
 *
 * Shows available AI agent executors and MCP server connections
 * in the Istari Workbench right panel.
 */

import { useState } from 'react';
import {
  RobotIcon,
  CheckCircleIcon,
  PlusIcon,
  PlugIcon,
  ArrowSquareOutIcon,
  GearSixIcon,
  SparkleIcon,
  CodeIcon,
  BrainIcon,
} from '@phosphor-icons/react';
import { useUserSystem } from '@/shared/hooks/useUserSystem';

// ── Agent display metadata ────────────────────────────────────────────────

type AgentMeta = {
  label: string;
  description: string;
  icon: React.ReactNode;
  badge?: string;
  docsUrl?: string;
};

// Keyed by lowercase/normalised name — lookup is case-insensitive
const AGENT_META_MAP: Record<string, AgentMeta> = {
  'claude-code': {
    label: 'Claude Code',
    description:
      "Anthropic's Claude in agentic coding mode. Best for complex reasoning, architecture decisions, and nuanced code changes.",
    icon: <SparkleIcon className="h-4 w-4 text-violet-400" weight="fill" />,
    badge: 'Recommended',
    docsUrl: 'https://docs.anthropic.com/en/docs/agents-and-tools/claude-code/overview',
  },
  claude_code: {
    label: 'Claude Code',
    description:
      "Anthropic's Claude in agentic coding mode. Best for complex reasoning, architecture decisions, and nuanced code changes.",
    icon: <SparkleIcon className="h-4 w-4 text-violet-400" weight="fill" />,
    badge: 'Recommended',
    docsUrl: 'https://docs.anthropic.com/en/docs/agents-and-tools/claude-code/overview',
  },
  codex: {
    label: 'OpenAI Codex',
    description:
      'OpenAI Codex — fast code generation with broad language support and GPT-4o under the hood.',
    icon: <CodeIcon className="h-4 w-4 text-emerald-400" weight="fill" />,
    docsUrl: 'https://platform.openai.com/docs/guides/codex',
  },
  gemini: {
    label: 'Google Gemini',
    description:
      'Google Gemini — multimodal capabilities and a 1M-token context window.',
    icon: <SparkleIcon className="h-4 w-4 text-blue-400" weight="fill" />,
    docsUrl: 'https://ai.google.dev/gemini-api',
  },
  copilot: {
    label: 'GitHub Copilot',
    description:
      'GitHub Copilot agent — tightly integrated with GitHub workflows and pull requests.',
    icon: <CodeIcon className="h-4 w-4 text-sky-400" weight="fill" />,
    docsUrl: 'https://docs.github.com/en/copilot',
  },
  cursor_agent: {
    label: 'Cursor Agent',
    description:
      'Cursor\'s AI agent — native IDE integration with multi-file context awareness.',
    icon: <BrainIcon className="h-4 w-4 text-indigo-400" weight="fill" />,
    docsUrl: 'https://docs.cursor.com/agent',
  },
  amp: {
    label: 'AMP',
    description:
      'AMP coding agent — fast, capable agent from Sourcegraph.',
    icon: <RobotIcon className="h-4 w-4 text-orange-400" weight="fill" />,
  },
};

function getAgentMeta(name: string): AgentMeta {
  // Try exact key first, then lowercase normalised key
  const key = name.toLowerCase().replace(/-/g, '_');
  return (
    AGENT_META_MAP[name] ??
    AGENT_META_MAP[key] ??
    AGENT_META_MAP[name.toLowerCase()] ?? {
      label: name
        .replace(/_/g, ' ')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      description: `${name} coding agent`,
      icon: <RobotIcon className="h-4 w-4 text-medium" weight="fill" />,
    }
  );
}

// ── MCP server metadata ───────────────────────────────────────────────────

const MCP_SERVERS = [
  {
    id: 'istari_registry',
    name: 'Istari Digital Registry',
    description:
      'Browse engineering files, CAD models, SysML, and simulation artifacts from the Istari digital thread.',
    logo: '/mcp/istari_logo.svg',
    active: true,
  },
  {
    id: 'playwright',
    name: 'Playwright',
    description: 'Browser automation — let agents interact with web UIs.',
    logo: '/mcp/playwright_logo_icon.svg',
    active: false,
  },
  {
    id: 'context7',
    name: 'Context7',
    description: 'Fetch up-to-date library docs and code examples.',
    logo: '/mcp/context7logo.png',
    active: false,
  },
];

// ── Component ─────────────────────────────────────────────────────────────

export function IstariAgentsPanel() {
  const { profiles, config } = useUserSystem();
  const agentNames = profiles ? Object.keys(profiles).sort() : [];
  const [mcpExpanded, setMcpExpanded] = useState(true);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-secondary border-l">
      {/* Header */}
      <div className="px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-2">
          <RobotIcon className="h-4 w-4 text-brand" weight="fill" />
          <h3 className="text-[13px] font-semibold text-high">Agents</h3>
        </div>
        <p className="text-[11px] text-low mt-0.5 leading-relaxed">
          Select AI agents and connect data sources
        </p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ── Coding Agents ─────────────────────────────────────────── */}
        <div className="p-3">
          <p className="text-[10px] font-semibold text-low uppercase tracking-wider mb-2 px-0.5">
            Coding Agents
          </p>

          {agentNames.length === 0 ? (
            <div className="rounded-lg border border-border bg-primary p-4 text-center">
              <RobotIcon
                className="h-6 w-6 text-low mx-auto mb-2"
                weight="thin"
              />
              <p className="text-[12px] text-low">No agents configured</p>
              <p className="text-[11px] text-low/70 mt-1">
                Add agent profiles in Settings → Agents
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {agentNames.map((agentName) => {
                const meta = getAgentMeta(agentName);
                const isDefault =
                  config?.executor_profile?.executor === agentName;

                return (
                  <div
                    key={agentName}
                    className={`rounded-lg border p-3 flex flex-col gap-2 transition-colors ${
                      isDefault
                        ? 'border-brand/50 bg-brand/[0.04]'
                        : 'border-border bg-primary hover:bg-secondary'
                    }`}
                  >
                    {/* Agent header row */}
                    <div className="flex items-center gap-2">
                      <div className="flex-shrink-0">{meta.icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[12px] font-semibold text-high">
                            {meta.label}
                          </span>
                          {meta.badge && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-px rounded bg-brand text-on-brand leading-tight">
                              {meta.badge}
                            </span>
                          )}
                        </div>
                      </div>
                      {isDefault && (
                        <CheckCircleIcon
                          className="h-4 w-4 text-brand flex-shrink-0"
                          weight="fill"
                        />
                      )}
                    </div>

                    {/* Description */}
                    <p className="text-[11px] text-low leading-relaxed">
                      {meta.description}
                    </p>

                    {/* Action row */}
                    <div className="flex items-center gap-2 pt-0.5">
                      {meta.docsUrl && (
                        <a
                          href={meta.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[10px] text-low hover:text-medium transition-colors"
                        >
                          <ArrowSquareOutIcon className="h-3 w-3" />
                          Docs
                        </a>
                      )}
                      <button className="ml-auto flex items-center gap-1 text-[10px] text-low hover:text-medium transition-colors">
                        <GearSixIcon className="h-3 w-3" />
                        Configure
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── MCP Servers ───────────────────────────────────────────── */}
        <div className="px-3 pb-4 border-t mt-1 pt-3">
          <button
            className="flex items-center justify-between w-full mb-2 px-0.5"
            onClick={() => setMcpExpanded((v) => !v)}
          >
            <div className="flex items-center gap-1.5">
              <PlugIcon className="h-3 w-3 text-low" weight="fill" />
              <p className="text-[10px] font-semibold text-low uppercase tracking-wider">
                MCP Servers
              </p>
            </div>
            <span className="text-[10px] text-low">
              {mcpExpanded ? '▲' : '▼'}
            </span>
          </button>

          {mcpExpanded && (
            <div className="flex flex-col gap-2">
              {MCP_SERVERS.map((server) => (
                <div
                  key={server.id}
                  className="rounded-lg border border-border bg-primary p-2.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2">
                    <img
                      src={server.logo}
                      alt=""
                      className="h-4 w-4 object-contain flex-shrink-0"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <span className="text-[12px] font-medium text-high flex-1 truncate">
                      {server.name}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-[10px] flex-shrink-0 ${
                        server.active ? 'text-emerald-400' : 'text-low'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full inline-block ${
                          server.active ? 'bg-emerald-400' : 'bg-border'
                        }`}
                      />
                      {server.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-[11px] text-low leading-snug">
                    {server.description}
                  </p>
                </div>
              ))}

              {/* Add new MCP server */}
              <button className="rounded-lg border border-dashed border-border p-2.5 flex items-center gap-2 text-low hover:text-medium hover:border-brand/30 transition-colors w-full">
                <PlusIcon className="h-3.5 w-3.5" weight="bold" />
                <span className="text-[12px]">Connect MCP Server</span>
              </button>

              <p className="text-[10px] text-low leading-relaxed px-0.5 pt-1">
                MCP servers let agents read files, run tools, and interact with
                external services.{' '}
                <a
                  href="https://www.vibekanban.com/docs/integrations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand hover:underline"
                >
                  Learn more
                </a>
              </p>
            </div>
          )}
        </div>

        {/* ── Bring Your Own Agent ──────────────────────────────────── */}
        <div className="px-3 pb-4 border-t pt-3">
          <div className="flex items-center gap-1.5 mb-2 px-0.5">
            <BrainIcon className="h-3 w-3 text-low" weight="fill" />
            <p className="text-[10px] font-semibold text-low uppercase tracking-wider">
              Custom Agents
            </p>
          </div>
          <div className="rounded-lg border border-dashed border-border p-3 text-center">
            <p className="text-[11px] text-low">
              Connect any agent that supports the{' '}
              <span className="font-mono text-[10px] bg-secondary px-1 rounded">
                MCP
              </span>{' '}
              or executor protocol.
            </p>
            <a
              href="https://www.vibekanban.com/docs/executors"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-2 text-[11px] text-brand hover:underline"
            >
              <ArrowSquareOutIcon className="h-3 w-3" />
              Executor documentation
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
