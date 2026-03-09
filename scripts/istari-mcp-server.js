#!/usr/bin/env node
/**
 * Istari Digital Registry — MCP Server
 *
 * Exposes the Istari file registry as Model Context Protocol (MCP) tools,
 * allowing Claude Code, Cursor, Gemini, and other MCP-aware agents to
 * natively browse, search, and reference Istari systems and files.
 *
 * Transport: stdio (JSON-RPC 2.0)
 * Protocol:  MCP 2024-11-05
 *
 * Tools:
 *   list_systems       — List all engineering systems in the registry
 *   list_files         — List files in a system's baseline snapshot
 *   search_files       — Search files by name / extension
 *   get_system_summary — Full summary of a system: types, counts, sample links
 *
 * Configuration (env vars):
 *   ISTARI_REGISTRY_URL         base URL  (default: https://fileservice-v2.demo.istari.app)
 *   ISTARI_REGISTRY_AUTH_TOKEN  PAT token (required)
 */

'use strict';

const https = require('https');
const http = require('http');

// ─── Config ───────────────────────────────────────────────────────────────────

const REGISTRY_URL =
  process.env.ISTARI_REGISTRY_URL ||
  'https://fileservice-v2.demo.istari.app';

const AUTH_TOKEN = process.env.ISTARI_REGISTRY_AUTH_TOKEN || '';
const APP_BASE_URL = 'https://demo.istari.app';

if (!AUTH_TOKEN) {
  process.stderr.write(
    '[istari-mcp] WARNING: ISTARI_REGISTRY_AUTH_TOKEN not set. API calls will fail.\n'
  );
}

// ─── HTTP helper ──────────────────────────────────────────────────────────────

function apiGet(path) {
  return new Promise((resolve, reject) => {
    const fullUrl = `${REGISTRY_URL}${path}`;
    const parsed = new URL(fullUrl);
    const lib = parsed.protocol === 'https:' ? https : http;

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers: {
        Authorization: `Bearer ${AUTH_TOKEN}`,
        Accept: 'application/json',
      },
    };

    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Non-JSON response (${res.statusCode}): ${data.substring(0, 200)}`));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
    req.end();
  });
}

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileUrl(fileId, revisionId) {
  return revisionId
    ? `${APP_BASE_URL}/files/${fileId}/${revisionId}`
    : `${APP_BASE_URL}/files/${fileId}`;
}

// ─── Tool definitions ─────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: 'list_systems',
    description:
      'List engineering systems in the Istari Digital Registry. ' +
      'Returns system names, IDs, descriptions, and their baseline snapshot IDs ' +
      '(needed for list_files). Use this first to discover available systems.',
    inputSchema: {
      type: 'object',
      properties: {
        page: { type: 'number', description: 'Page number (default: 1)' },
        size: { type: 'number', description: 'Results per page (default: 20, max: 50)' },
      },
    },
  },
  {
    name: 'list_files',
    description:
      'List files in a system\'s baseline snapshot. ' +
      'Returns filenames, types, sizes, classification levels, and direct URLs ' +
      'to view the file in the Istari app. Provide the snapshot_id from list_systems.',
    inputSchema: {
      type: 'object',
      required: ['snapshot_id'],
      properties: {
        snapshot_id: {
          type: 'string',
          description: 'Baseline snapshot ID from list_systems (baseline_snapshot_id field)',
        },
        page: { type: 'number', description: 'Page number (default: 1)' },
        size: { type: 'number', description: 'Files per page (default: 30, max: 100)' },
      },
    },
  },
  {
    name: 'search_files',
    description:
      'Search for files by name or file extension in a system\'s baseline snapshot. ' +
      'Useful for finding specific CAD models (.stp), simulations (.bdf/.nas), ' +
      'requirements (.sysml), or reports (.pdf).',
    inputSchema: {
      type: 'object',
      required: ['snapshot_id', 'query'],
      properties: {
        snapshot_id: {
          type: 'string',
          description: 'Baseline snapshot ID from list_systems',
        },
        query: {
          type: 'string',
          description:
            'Search query — matches against filename and extension (e.g. "stp", "requirements", "thermal")',
        },
        size: {
          type: 'number',
          description: 'Max results to return (default: 20)',
        },
      },
    },
  },
  {
    name: 'get_system_summary',
    description:
      'Get a rich summary of an Istari system: name, description, file-type breakdown, ' +
      'total file count, and sample file links. Ideal for briefing an agent on a system\'s ' +
      'digital thread before analysis.',
    inputSchema: {
      type: 'object',
      required: ['system_id'],
      properties: {
        system_id: {
          type: 'string',
          description: 'System ID from list_systems',
        },
      },
    },
  },
];

// ─── Tool handlers ────────────────────────────────────────────────────────────

async function handleTool(name, args) {
  switch (name) {
    case 'list_systems': {
      const page = Math.max(1, args.page || 1);
      const size = Math.min(args.size || 20, 50);
      const data = await apiGet(`/api/v2/systems?page=${page}&size=${size}`);

      if (data.detail) throw new Error(`API error: ${data.detail}`);

      const systems = (data.items || [])
        .filter((s) => s.archive_status === 'Active')
        .map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description || null,
          baseline_snapshot_id: s.baseline_tagged_snapshot_id || null,
          configurations: (s.configurations || []).map((c) => c.name),
        }));

      const lines = systems.map((s) =>
        [
          `**${s.name}**`,
          `  ID: \`${s.id}\``,
          `  Snapshot: \`${s.baseline_snapshot_id || 'none'}\``,
          s.description ? `  ${s.description}` : null,
          s.configurations.length
            ? `  Configs: ${s.configurations.join(', ')}`
            : null,
        ]
          .filter(Boolean)
          .join('\n')
      );

      return (
        `Found ${data.total} active systems (page ${page}/${data.pages || 1}):\n\n` +
        lines.join('\n\n')
      );
    }

    case 'list_files': {
      const page = Math.max(1, args.page || 1);
      const size = Math.min(args.size || 30, 100);
      const data = await apiGet(
        `/api/v2/files?snapshot_id=${encodeURIComponent(args.snapshot_id)}&page=${page}&size=${size}`
      );

      if (data.detail) throw new Error(`API error: ${data.detail}`);

      const lines = (data.items || []).map((f) => {
        const rev = f.revisions?.[0];
        const fname = rev?.display_name || rev?.name || f.id;
        const sz = rev?.size ? ` · ${formatSize(rev.size)}` : '';
        const typ = f.resource_type ? ` · ${f.resource_type}` : '';
        const cls = f.infosec_level?.name ? ` · **${f.infosec_level.name}**` : '';
        const url = fileUrl(f.id, rev?.id);
        return `- [${fname}](${url})${sz}${typ}${cls}`;
      });

      return (
        `Snapshot \`${args.snapshot_id}\`: **${data.total} files total** ` +
        `(page ${page}/${data.pages || 1}):\n\n` +
        (lines.length ? lines.join('\n') : '_No files on this page_')
      );
    }

    case 'search_files': {
      const maxResults = Math.min(args.size || 20, 100);
      // Fetch a larger page to allow client-side filter
      const data = await apiGet(
        `/api/v2/files?snapshot_id=${encodeURIComponent(args.snapshot_id)}&page=1&size=100`
      );

      if (data.detail) throw new Error(`API error: ${data.detail}`);

      const q = (args.query || '').toLowerCase().trim();
      const matches = (data.items || [])
        .filter((f) => {
          const rev = f.revisions?.[0];
          const fname = (rev?.display_name || rev?.name || '').toLowerCase();
          const ext = (rev?.extension || '').toLowerCase();
          return fname.includes(q) || ext === q || ext.includes(q);
        })
        .slice(0, maxResults);

      if (!matches.length) {
        return (
          `No files found matching \`${args.query}\` in snapshot \`${args.snapshot_id}\`.\n` +
          `(Searched first ${data.items?.length || 0} of ${data.total} files — ` +
          `try a different query or browse with list_files.)`
        );
      }

      const lines = matches.map((f) => {
        const rev = f.revisions?.[0];
        const fname = rev?.display_name || rev?.name || f.id;
        const sz = rev?.size ? ` · ${formatSize(rev.size)}` : '';
        const cls = f.infosec_level?.name ? ` · ${f.infosec_level.name}` : '';
        const url = fileUrl(f.id, rev?.id);
        return `- [${fname}](${url})${sz}${cls}`;
      });

      return `Found **${matches.length} files** matching \`${args.query}\`:\n\n${lines.join('\n')}`;
    }

    case 'get_system_summary': {
      const systems = await apiGet(`/api/v2/systems?page=1&size=50`);
      if (systems.detail) throw new Error(`API error: ${systems.detail}`);

      const system = (systems.items || []).find((s) => s.id === args.system_id);
      if (!system) {
        return (
          `System \`${args.system_id}\` not found. ` +
          `Use list_systems to see available systems.`
        );
      }

      const snapshotId = system.baseline_tagged_snapshot_id;
      if (!snapshotId) {
        return `System "${system.name}" exists but has no baseline snapshot.`;
      }

      const filesData = await apiGet(
        `/api/v2/files?snapshot_id=${snapshotId}&page=1&size=50`
      );
      if (filesData.detail) throw new Error(`API error: ${filesData.detail}`);

      const files = filesData.items || [];

      // Tally by extension
      const byExt = {};
      files.forEach((f) => {
        const ext = (f.revisions?.[0]?.extension || 'unknown').toLowerCase();
        byExt[ext] = (byExt[ext] || 0) + 1;
      });
      const extLines = Object.entries(byExt)
        .sort((a, b) => b[1] - a[1])
        .map(([ext, count]) => `  - \`.${ext}\`: ${count} file${count !== 1 ? 's' : ''}`)
        .join('\n');

      // Classify by infosec level
      const classified = files.filter((f) => f.infosec_level?.name).length;

      // Sample files (prioritise CAD/SysML/PDF)
      const priority = ['stp', 'step', 'stl', 'sysml', 'bdf', 'nas', 'pdf'];
      const sorted = [...files].sort((a, b) => {
        const ea = (a.revisions?.[0]?.extension || '').toLowerCase();
        const eb = (b.revisions?.[0]?.extension || '').toLowerCase();
        const pa = priority.indexOf(ea) >= 0 ? priority.indexOf(ea) : 999;
        const pb = priority.indexOf(eb) >= 0 ? priority.indexOf(eb) : 999;
        return pa - pb;
      });

      const sampleLines = sorted.slice(0, 20).map((f) => {
        const rev = f.revisions?.[0];
        const fname = rev?.display_name || rev?.name || f.id;
        const url = fileUrl(f.id, rev?.id);
        return `  - [${fname}](${url})`;
      });

      return [
        `## Istari System: ${system.name}`,
        '',
        system.description ? `> ${system.description}` : null,
        '',
        `**System ID:** \`${system.id}\``,
        `**Baseline Snapshot:** \`${snapshotId}\``,
        `**Total Files:** ${filesData.total.toLocaleString()}`,
        classified > 0 ? `**Classified Files:** ${classified} in sample` : null,
        '',
        `**File types in baseline snapshot (sample of ${files.length}):**`,
        extLines,
        '',
        `**Sample files (engineering-relevant first):**`,
        sampleLines.join('\n'),
        filesData.total > 20
          ? `\n_…and ${(filesData.total - 20).toLocaleString()} more files. Use list_files or search_files for full access._`
          : null,
      ]
        .filter((l) => l !== null)
        .join('\n');
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ─── MCP stdio transport (JSON-RPC 2.0) ──────────────────────────────────────

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function sendError(id, code, message) {
  send({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    sendError(null, -32600, 'Invalid Request');
    return;
  }

  switch (msg.method) {
    case 'initialize':
      send({
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'istari-registry', version: '1.0.0' },
        },
      });
      break;

    case 'initialized':
      // Notification — no response
      break;

    case 'ping':
      send({ jsonrpc: '2.0', id: msg.id, result: {} });
      break;

    case 'tools/list':
      send({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } });
      break;

    case 'tools/call': {
      const { name, arguments: args } = msg.params || {};
      try {
        const text = await handleTool(name, args || {});
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: { content: [{ type: 'text', text }] },
        });
      } catch (err) {
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            content: [{ type: 'text', text: `Error: ${err.message}` }],
            isError: true,
          },
        });
      }
      break;
    }

    default:
      sendError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

let buffer = '';
let pendingRequests = 0;
let stdinEnded = false;

function checkDone() {
  if (stdinEnded && pendingRequests === 0) process.exit(0);
}

process.stdin.setEncoding('utf8');

process.stdin.on('data', (chunk) => {
  buffer += chunk;
  const lines = buffer.split('\n');
  buffer = lines.pop(); // last element may be incomplete
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const msg = JSON.parse(line);
      pendingRequests++;
      handleMessage(msg)
        .catch((err) => {
          process.stderr.write(`[istari-mcp] Unhandled error: ${err.message}\n`);
          sendError(msg?.id ?? null, -32603, 'Internal error');
        })
        .finally(() => {
          pendingRequests--;
          checkDone();
        });
    } catch {
      sendError(null, -32700, 'Parse error');
    }
  }
});

process.stdin.on('end', () => {
  stdinEnded = true;
  checkDone();
});

process.stderr.write(
  `[istari-mcp] Istari Digital Registry MCP server started. ` +
    `Registry: ${REGISTRY_URL}. Auth: ${AUTH_TOKEN ? 'configured' : 'MISSING'}\n`
);
