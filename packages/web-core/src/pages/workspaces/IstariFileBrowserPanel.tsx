/**
 * IstariFileBrowserPanel
 *
 * Connects to the Istari Digital file registry and renders a browsable
 * file list that users can reference in their agent sessions.
 *
 * API:   https://fileservice-v2.demo.istari.app
 * Auth:  Bearer token (Personal Access Token)
 *
 * Flow:
 *   1. GET /api/v2/systems → list of systems (each has baseline_tagged_snapshot_id)
 *   2. User selects a system
 *   3. GET /api/v2/files?snapshot_id={baseline_snapshot_id} → files in that snapshot
 */

import { useState, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowClockwiseIcon,
  FileIcon,
  FileSvgIcon,
  FileCodeIcon,
  FileCsvIcon,
  FileDocIcon,
  FileXlsIcon,
  FilePdfIcon,
  FileZipIcon,
  PaperclipIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
  SpinnerIcon,
  CopyIcon,
  CheckIcon,
  GearIcon,
  FolderIcon,
  CaretDownIcon,
  ChatCircleIcon,
  EyeIcon,
} from '@phosphor-icons/react';
import { cn } from '@/shared/lib/utils';
import { useChatInjectionStore } from '@/shared/stores/useChatInjectionStore';
import { useIstariFilePreviewStore } from '@/shared/stores/useIstariFilePreviewStore';

// ─── Config ──────────────────────────────────────────────────────────────────

const DEFAULT_REGISTRY_URL =
  (import.meta as unknown as { env: Record<string, string> }).env
    ?.VITE_ISTARI_REGISTRY_URL ?? 'https://fileservice-v2.demo.istari.app';

const DEFAULT_AUTH_TOKEN =
  (import.meta as unknown as { env: Record<string, string> }).env
    ?.VITE_ISTARI_REGISTRY_AUTH_TOKEN ?? '';

const APP_BASE_URL = 'https://demo.istari.app';

const STORAGE_KEY_TOKEN = 'istari-registry-auth-token';
const STORAGE_KEY_URL = 'istari-registry-url';

function getStoredToken(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_TOKEN) ?? DEFAULT_AUTH_TOKEN;
  } catch {
    return DEFAULT_AUTH_TOKEN;
  }
}

function getStoredUrl(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_URL) ?? DEFAULT_REGISTRY_URL;
  } catch {
    return DEFAULT_REGISTRY_URL;
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface SystemConfiguration {
  id: string;
  name: string;
  system_id: string;
  created: string;
  sha: string;
  archive_status: string;
}

interface IstariSystem {
  id: string;
  name: string;
  description?: string;
  archive_status: string;
  baseline_tagged_snapshot_id?: string;
  configurations: SystemConfiguration[];
}

interface ContentToken {
  id: string;
  sha: string;
  salt: string;
}

interface InfosecLevel {
  id: string;
  name: string;
  display_color: string;
}

interface FileRevision {
  id: string;
  created: string;
  file_id: string;
  name: string;
  extension?: string;
  size?: number;
  description?: string;
  display_name?: string;
  mime?: string;
  version_name?: string;
  external_identifier?: string;
  content_token?: ContentToken;
}

interface IstariFile {
  id: string;
  created: string;
  revisions: FileRevision[];
  resource_id?: string;
  resource_type?: string;
  infosec_level?: InfosecLevel | null;
  archive_status_history: Array<{ name: string }>;
}

interface PageResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages?: number;
}

// ─── API ─────────────────────────────────────────────────────────────────────

async function fetchSystems(
  baseUrl: string,
  token: string
): Promise<PageResponse<IstariSystem>> {
  const res = await fetch(`${baseUrl}/api/v2/systems?page=1&size=50`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<PageResponse<IstariSystem>>;
}

async function fetchFilesForSnapshot(
  baseUrl: string,
  token: string,
  snapshotId: string,
  page = 1,
  size = 100
): Promise<PageResponse<IstariFile>> {
  const res = await fetch(
    `${baseUrl}/api/v2/files?snapshot_id=${snapshotId}&page=${page}&size=${size}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<PageResponse<IstariFile>>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getLatestRevision(file: IstariFile): FileRevision | undefined {
  return file.revisions?.[0];
}

function getFileName(file: IstariFile): string {
  const rev = getLatestRevision(file);
  return rev?.display_name ?? rev?.name ?? file.id;
}

function getFileExt(file: IstariFile): string {
  const rev = getLatestRevision(file);
  return (rev?.extension ?? '').toLowerCase();
}

type IconComponent = React.ComponentType<{
  className?: string;
  weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone';
}>;

function FileTypeIcon({ ext, className }: { ext: string; className?: string }) {
  const icons: Record<string, IconComponent> = {
    svg: FileSvgIcon,
    pdf: FilePdfIcon,
    csv: FileCsvIcon,
    xls: FileXlsIcon,
    xlsx: FileXlsIcon,
    doc: FileDocIcon,
    docx: FileDocIcon,
    zip: FileZipIcon,
    gz: FileZipIcon,
    py: FileCodeIcon,
    ts: FileCodeIcon,
    tsx: FileCodeIcon,
    js: FileCodeIcon,
    jsx: FileCodeIcon,
    json: FileCodeIcon,
    yaml: FileCodeIcon,
    yml: FileCodeIcon,
    toml: FileCodeIcon,
    stp: FileSvgIcon,
    step: FileSvgIcon,
    stl: FileSvgIcon,
    obj: FileSvgIcon,
    sysml: FileCodeIcon,
    bdf: FileCodeIcon,
    nas: FileCodeIcon,
    txt: FileDocIcon,
    md: FileDocIcon,
    png: FileSvgIcon,
    jpg: FileSvgIcon,
    jpeg: FileSvgIcon,
  };
  const Icon = icons[ext] ?? FileIcon;
  return <Icon className={className} weight="regular" />;
}

function formatSize(bytes: number | undefined): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ExtBadge({ ext }: { ext: string }) {
  if (!ext) return null;
  const colorMap: Record<string, string> = {
    stp: 'bg-blue-600/20 text-blue-400',
    step: 'bg-blue-600/20 text-blue-400',
    stl: 'bg-purple-600/20 text-purple-400',
    obj: 'bg-purple-600/20 text-purple-400',
    sysml: 'bg-emerald-600/20 text-emerald-400',
    pdf: 'bg-red-600/20 text-red-400',
    csv: 'bg-green-600/20 text-green-400',
    json: 'bg-yellow-600/20 text-yellow-400',
    py: 'bg-sky-600/20 text-sky-400',
    bdf: 'bg-orange-600/20 text-orange-400',
    nas: 'bg-orange-600/20 text-orange-400',
    png: 'bg-pink-600/20 text-pink-400',
    jpg: 'bg-pink-600/20 text-pink-400',
    jpeg: 'bg-pink-600/20 text-pink-400',
  };
  const cls = colorMap[ext] ?? 'bg-muted text-muted-foreground';
  return (
    <span
      className={cn(
        'shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide',
        cls
      )}
    >
      {ext}
    </span>
  );
}

// ─── Previewable extensions ──────────────────────────────────────────────────

const PREVIEWABLE_EXTS = new Set(['md', 'ipynb']);

// ─── File row ─────────────────────────────────────────────────────────────────

function FileRow({
  file,
  onInsert,
  registryUrl,
  authToken,
}: {
  file: IstariFile;
  onInsert: (ref: string) => void;
  registryUrl: string;
  authToken: string;
}) {
  const [copied, setCopied] = useState(false);
  const rev = getLatestRevision(file);
  const name = getFileName(file);
  const ext = getFileExt(file);
  const size = rev?.size;

  const openPreview = useIstariFilePreviewStore((s) => s.openPreview);
  const currentPreview = useIstariFilePreviewStore((s) => s.previewFile);
  const isPreviewActive = currentPreview?.fileId === file.id;
  const canPreview = PREVIEWABLE_EXTS.has(ext);

  // Link to file in Istari app
  const appLink = rev
    ? `${APP_BASE_URL}/files/${file.id}/${rev.id}`
    : `${APP_BASE_URL}/files/${file.id}`;

  // Markdown reference for inserting into chat
  const fileRef = `[${name}](${appLink})`;

  const handleCopy = () => {
    void navigator.clipboard.writeText(fileRef).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handlePreview = () => {
    if (!rev) return;
    openPreview({
      fileId: file.id,
      revisionId: rev.id,
      contentTokenId: rev.content_token?.id,
      name,
      ext,
      mime: rev.mime ?? undefined,
      size: size ?? undefined,
      infosecLevel: file.infosec_level ?? null,
      registryUrl,
      token: authToken,
    });
  };

  return (
    <div
      className={cn(
        'group flex items-start gap-2 px-3 py-2 hover:bg-primary/40 transition-colors cursor-default',
        isPreviewActive && 'bg-brand/10 border-l-2 border-brand pl-2.5'
      )}
    >
      {/* Icon */}
      <FileTypeIcon ext={ext} className="h-4 w-4 mt-0.5 shrink-0 text-low" />

      {/* Name + meta */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={cn(
              'text-[12px] font-medium leading-tight truncate',
              isPreviewActive ? 'text-brand' : 'text-high'
            )}
            title={name}
          >
            {name}
          </span>
          <ExtBadge ext={ext} />
          {file.infosec_level?.name && (
            <span
              className="shrink-0 rounded px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide"
              style={{
                backgroundColor: `${file.infosec_level.display_color}20`,
                color: file.infosec_level.display_color,
              }}
            >
              {file.infosec_level.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {size && (
            <span className="text-[10px] text-low">{formatSize(size)}</span>
          )}
          {file.resource_type && (
            <span className="text-[10px] text-low">{file.resource_type}</span>
          )}
          {rev?.version_name && (
            <span className="text-[10px] text-low italic">
              v{rev.version_name}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        {/* Preview — only for .md and .ipynb */}
        {canPreview && (
          <button
            type="button"
            onClick={handlePreview}
            title={`Preview ${ext === 'ipynb' ? 'notebook' : 'document'}`}
            className={cn(
              'p-1 rounded cursor-pointer transition-colors',
              isPreviewActive
                ? 'text-brand bg-brand/20'
                : 'text-low hover:text-brand hover:bg-brand/10'
            )}
          >
            <EyeIcon className="h-3.5 w-3.5" weight="regular" />
          </button>
        )}

        {/* Copy reference */}
        <button
          type="button"
          onClick={handleCopy}
          title="Copy file reference"
          className="p-1 rounded text-low hover:text-normal hover:bg-secondary cursor-pointer"
        >
          {copied ? (
            <CheckIcon className="h-3.5 w-3.5 text-brand" weight="bold" />
          ) : (
            <CopyIcon className="h-3.5 w-3.5" weight="regular" />
          )}
        </button>

        {/* Insert into chat */}
        <button
          type="button"
          onClick={() => onInsert(fileRef)}
          title="Insert into chat"
          className="p-1 rounded text-low hover:text-normal hover:bg-secondary cursor-pointer"
        >
          <PaperclipIcon className="h-3.5 w-3.5" weight="regular" />
        </button>
      </div>
    </div>
  );
}

// ─── System selector ─────────────────────────────────────────────────────────

function SystemSelector({
  systems,
  selectedId,
  onSelect,
}: {
  systems: IstariSystem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const selected = systems.find((s) => s.id === selectedId);
  return (
    <div className="relative px-2 py-1.5 border-b border-border shrink-0">
      <div className="flex items-center gap-1">
        <FolderIcon className="h-3 w-3 text-low shrink-0" weight="regular" />
        <div className="relative flex-1">
          <select
            value={selectedId ?? ''}
            onChange={(e) => onSelect(e.target.value)}
            className="w-full appearance-none bg-transparent text-[11px] text-normal pr-5 focus:outline-none cursor-pointer truncate"
            title={selected?.name}
          >
            {systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <CaretDownIcon className="absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 text-low pointer-events-none" />
        </div>
      </div>
      {selected?.description && (
        <p className="text-[9px] text-low mt-0.5 truncate pl-4" title={selected.description}>
          {selected.description}
        </p>
      )}
    </div>
  );
}

// ─── Settings panel ───────────────────────────────────────────────────────────

function SettingsPanel({
  onClose,
  onSave,
  initialUrl,
  initialToken,
}: {
  onClose: () => void;
  onSave: (url: string, token: string) => void;
  initialUrl: string;
  initialToken: string;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [token, setToken] = useState(initialToken);

  return (
    <div className="p-3 space-y-3 bg-secondary border-b border-border">
      <p className="text-[11px] font-semibold text-high">Registry Settings</p>
      <div className="space-y-1">
        <label className="text-[10px] text-low font-medium">Registry URL</label>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full px-2 py-1.5 text-[11px] rounded border border-border bg-primary text-normal focus:outline-none focus:ring-1 focus:ring-brand"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1">
        <label className="text-[10px] text-low font-medium">
          Personal Access Token (PAT)
        </label>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="w-full px-2 py-1.5 text-[11px] rounded border border-border bg-primary text-normal focus:outline-none focus:ring-1 focus:ring-brand font-mono"
          spellCheck={false}
          placeholder="Generate in app: Settings → Developer"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSave(url, token)}
          className="flex-1 py-1.5 rounded text-[11px] font-medium bg-brand text-on-brand hover:bg-brand-hover cursor-pointer"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-1.5 rounded text-[11px] font-medium bg-secondary border border-border text-normal hover:bg-panel cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

interface IstariFileBrowserPanelProps {
  onInsertReference?: (ref: string) => void;
}

export function IstariFileBrowserPanel({
  onInsertReference,
}: IstariFileBrowserPanelProps) {
  const [registryUrl, setRegistryUrl] = useState(getStoredUrl);
  const [authToken, setAuthToken] = useState(getStoredToken);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);

  // ── Fetch systems ────────────────────────────────────────────────────────────
  const {
    data: systemsData,
    isLoading: systemsLoading,
    isError: systemsError,
    error: systemsErr,
    refetch: refetchSystems,
  } = useQuery({
    queryKey: ['istari-systems', registryUrl, authToken],
    queryFn: () => fetchSystems(registryUrl, authToken),
    staleTime: 60_000,
    retry: 1,
    enabled: !!authToken,
    select: (data) => {
      // Filter to only active systems with a baseline snapshot
      return {
        ...data,
        items: data.items.filter(
          (s) => s.archive_status === 'Active' && !!s.baseline_tagged_snapshot_id
        ),
      };
    },
  });

  const systems = systemsData?.items ?? [];

  // Auto-select first system when systems load
  const effectiveSystemId = useMemo(() => {
    if (selectedSystemId && systems.find((s) => s.id === selectedSystemId)) {
      return selectedSystemId;
    }
    return systems[0]?.id ?? null;
  }, [selectedSystemId, systems]);

  const selectedSystem = systems.find((s) => s.id === effectiveSystemId) ?? null;
  const snapshotId = selectedSystem?.baseline_tagged_snapshot_id ?? null;

  // ── Fetch files for selected system's baseline snapshot ──────────────────────
  const {
    data: filesData,
    isLoading: filesLoading,
    isError: filesError,
    error: filesErr,
    refetch: refetchFiles,
    isFetching: filesFetching,
  } = useQuery({
    queryKey: ['istari-files', registryUrl, authToken, snapshotId],
    queryFn: () => fetchFilesForSnapshot(registryUrl, authToken, snapshotId!),
    staleTime: 60_000,
    retry: 1,
    enabled: !!authToken && !!snapshotId,
  });

  const isLoading = systemsLoading || filesLoading;
  const isError = systemsError || filesError;
  const apiError = systemsErr ?? filesErr;

  const handleSaveSettings = useCallback((url: string, token: string) => {
    setRegistryUrl(url);
    setAuthToken(token);
    try {
      localStorage.setItem(STORAGE_KEY_URL, url);
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
    } catch {
      // ignore
    }
    setShowSettings(false);
  }, []);

  const handleInsert = useCallback(
    (ref: string) => {
      onInsertReference?.(ref);
    },
    [onInsertReference]
  );

  const handleRefresh = useCallback(() => {
    void refetchSystems();
    void refetchFiles();
  }, [refetchSystems, refetchFiles]);

  // ── "Chat with this system" — builds a rich context block and injects into chat ─
  const [chatInjected, setChatInjected] = useState(false);

  const handleChatWithSystem = useCallback(() => {
    if (!selectedSystem || !filesData) return;

    const total = filesData.total;
    const preview = filesData.items.slice(0, 30);

    // Sort: engineering files first (CAD/SysML/FEA), then docs, then data
    const priority = ['stp', 'step', 'stl', 'sysml', 'bdf', 'nas', 'pdf', 'doc', 'docx'];
    const sorted = [...preview].sort((a, b) => {
      const extA = getFileExt(a);
      const extB = getFileExt(b);
      const pa = priority.indexOf(extA) >= 0 ? priority.indexOf(extA) : 999;
      const pb = priority.indexOf(extB) >= 0 ? priority.indexOf(extB) : 999;
      return pa - pb;
    });

    const fileLines = sorted.map((f) => {
      const rev = getLatestRevision(f);
      const name = getFileName(f);
      const ext = getFileExt(f);
      const size = rev?.size ? ` · ${formatSize(rev.size)}` : '';
      const type = f.resource_type ? ` · ${f.resource_type}` : '';
      const sec = f.infosec_level?.name ? ` · ${f.infosec_level.name}` : '';
      const link = rev
        ? `${APP_BASE_URL}/files/${f.id}/${rev.id}`
        : `${APP_BASE_URL}/files/${f.id}`;
      return `- [${name}](${link}) (\`${ext || '?'}\`${size}${type}${sec})`;
    });

    const context =
      `## Istari System: ${selectedSystem.name}\n` +
      (selectedSystem.description
        ? `\n> ${selectedSystem.description}\n`
        : '') +
      `\n**Baseline snapshot contains ${total.toLocaleString()} files.**` +
      ` Showing top ${sorted.length} by engineering relevance:\n\n` +
      fileLines.join('\n') +
      (total > 30
        ? `\n\n_…and ${(total - 30).toLocaleString()} more files in the registry._`
        : '') +
      `\n\n---\nWhat would you like to know about this system?`;

    // Inject via global store (consumed by SessionChatBoxContainer)
    useChatInjectionStore.getState().injectMessage(context);
    // Also call prop callback if provided
    onInsertReference?.(context);
    setChatInjected(true);
    setTimeout(() => setChatInjected(false), 2500);
  }, [selectedSystem, filesData, onInsertReference]);

  // ── Filter files ─────────────────────────────────────────────────────────────
  const allFiles = filesData?.items ?? [];
  const filteredFiles = useMemo(() => {
    if (!searchQuery.trim()) return allFiles;
    const q = searchQuery.toLowerCase();
    return allFiles.filter((file) => {
      const name = getFileName(file).toLowerCase();
      const ext = getFileExt(file);
      const revName = (getLatestRevision(file)?.name ?? '').toLowerCase();
      return name.includes(q) || ext.includes(q) || revName.includes(q);
    });
  }, [allFiles, searchQuery]);

  return (
    <div className="flex flex-col w-full h-full min-h-0">
      {/* Settings panel */}
      {showSettings && (
        <SettingsPanel
          initialUrl={registryUrl}
          initialToken={authToken}
          onClose={() => setShowSettings(false)}
          onSave={handleSaveSettings}
        />
      )}

      {/* Header toolbar */}
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border bg-secondary shrink-0">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-low pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files…"
            className="w-full pl-6 pr-2 py-1 text-[11px] rounded border border-border bg-primary text-normal focus:outline-none focus:ring-1 focus:ring-brand placeholder:text-low"
          />
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={filesFetching || systemsLoading}
          title="Refresh"
          className="p-1.5 rounded text-low hover:text-normal hover:bg-primary border border-transparent hover:border-border cursor-pointer disabled:opacity-40"
        >
          <ArrowClockwiseIcon
            className={cn(
              'h-3.5 w-3.5',
              (filesFetching || systemsLoading) && 'animate-spin'
            )}
            weight="bold"
          />
        </button>

        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          title="Registry settings"
          className={cn(
            'p-1.5 rounded text-low hover:text-normal hover:bg-primary border border-transparent hover:border-border cursor-pointer',
            showSettings && 'text-brand border-brand/30 bg-brand/10'
          )}
        >
          <GearIcon className="h-3.5 w-3.5" weight="regular" />
        </button>
      </div>

      {/* System selector (once systems are loaded) */}
      {!authToken || isLoading || isError ? null : systems.length > 0 ? (
        <SystemSelector
          systems={systems}
          selectedId={effectiveSystemId}
          onSelect={setSelectedSystemId}
        />
      ) : null}

      {/* Chat with System CTA */}
      {filesData && !filesLoading && !isError && selectedSystem && (
        <div className="px-2 py-2 border-b border-border bg-brand/5 shrink-0">
          <button
            type="button"
            onClick={handleChatWithSystem}
            disabled={chatInjected}
            className={cn(
              'w-full flex items-center justify-center gap-2 py-2 rounded text-[12px] font-semibold transition-all cursor-pointer',
              chatInjected
                ? 'bg-brand/20 text-brand'
                : 'bg-brand text-on-brand hover:bg-brand-hover shadow-sm'
            )}
          >
            {chatInjected ? (
              <>
                <CheckIcon className="h-3.5 w-3.5" weight="bold" />
                Context added to chat
              </>
            ) : (
              <>
                <ChatCircleIcon className="h-3.5 w-3.5" weight="bold" />
                Chat with this System
              </>
            )}
          </button>
          <p className="text-[9px] text-low text-center mt-1.5">
            Injects {filesData.total.toLocaleString()} files as agent context
          </p>
        </div>
      )}

      {/* File count */}
      {filesData && !filesLoading && (
        <div className="px-3 py-1 border-b border-border shrink-0">
          <span className="text-[10px] text-low">
            {searchQuery
              ? `${filteredFiles.length} of ${allFiles.length} files`
              : `${filesData.total.toLocaleString()} file${filesData.total !== 1 ? 's' : ''}`}
          </span>
        </div>
      )}

      {/* Content area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {/* No token */}
        {!authToken && (
          <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
            <FolderIcon className="h-8 w-8 text-low" weight="thin" />
            <div>
              <p className="text-[12px] font-medium text-high">
                Connect to Istari
              </p>
              <p className="text-[11px] text-low mt-1">
                Enter your Personal Access Token to browse files.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="px-3 py-1.5 rounded text-[11px] font-medium bg-brand text-on-brand hover:bg-brand-hover cursor-pointer"
            >
              Configure PAT
            </button>
          </div>
        )}

        {/* Loading */}
        {authToken && isLoading && (
          <div className="flex items-center justify-center gap-2 py-8">
            <SpinnerIcon className="h-4 w-4 text-low animate-spin" />
            <span className="text-[11px] text-low">
              {systemsLoading ? 'Loading systems…' : 'Loading files…'}
            </span>
          </div>
        )}

        {/* Error */}
        {authToken && isError && (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <WarningCircleIcon
              className="h-6 w-6 text-destructive"
              weight="regular"
            />
            <div>
              <p className="text-[12px] font-medium text-high">
                Failed to load
              </p>
              <p className="text-[10px] text-low mt-1 font-mono break-all">
                {apiError instanceof Error
                  ? apiError.message
                  : String(apiError)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3 py-1 rounded text-[11px] font-medium bg-secondary border border-border text-normal hover:bg-panel cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty — no systems */}
        {authToken && !isLoading && !isError && systems.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <FolderIcon className="h-6 w-6 text-low" weight="thin" />
            <p className="text-[12px] text-low">No active systems found.</p>
          </div>
        )}

        {/* Empty — no files */}
        {authToken &&
          !isLoading &&
          !isError &&
          systems.length > 0 &&
          filteredFiles.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
              <FolderIcon className="h-6 w-6 text-low" weight="thin" />
              <p className="text-[12px] text-low">
                {searchQuery
                  ? 'No files match your search.'
                  : 'No files in this snapshot.'}
              </p>
            </div>
          )}

        {/* File list */}
        {!isLoading && !isError && filteredFiles.length > 0 && (
          <div className="divide-y divide-border/50">
            {filteredFiles.map((file) => (
              <FileRow
                key={file.id}
                file={file}
                onInsert={handleInsert}
                registryUrl={registryUrl}
                authToken={authToken}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 px-3 py-1.5 border-t border-border bg-secondary flex items-center justify-between">
        <span className="text-[9px] text-low tracking-wide uppercase">
          Istari Digital Registry
        </span>
        <img
          src="/istari-icon.svg"
          alt="Istari"
          className="h-3 w-3 opacity-40"
        />
      </div>
    </div>
  );
}
