/**
 * IstariNotebookViewerPanel
 *
 * Renders a Jupyter notebook (.ipynb) fetched from the Istari registry.
 *
 * Cell types:
 *   - markdown  → rendered with Milkdown (read-only)
 *   - code      → syntax-highlighted with CodeMirror (Python) + stored outputs
 *   - raw       → plain text
 *
 * Each code cell has an "Ask Claude" button that injects the cell into chat.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { EditorView } from '@codemirror/view';
import { Editor, rootCtx, defaultValueCtx, editorViewOptionsCtx } from '@milkdown/core';
import { commonmark } from '@milkdown/preset-commonmark';
import { gfm } from '@milkdown/preset-gfm';
import { listener, listenerCtx } from '@milkdown/plugin-listener';

import {
  SpinnerIcon,
  WarningCircleIcon,
  ArrowSquareOutIcon,
  ChatCircleIcon,
  CheckIcon,
  XIcon,
  ArrowClockwiseIcon,
  CodeIcon,
  TextTIcon,
  TerminalIcon,
  ImageSquareIcon,
  CaretRightIcon,
} from '@phosphor-icons/react';
import { cn } from '@/shared/lib/utils';
import {
  useIstariFilePreviewStore,
  fetchFileContent,
  type PreviewableFile,
} from '@/shared/stores/useIstariFilePreviewStore';
import { useChatInjectionStore } from '@/shared/stores/useChatInjectionStore';

// ─── Types ────────────────────────────────────────────────────────────────────

type CellOutputType =
  | 'stream'
  | 'execute_result'
  | 'display_data'
  | 'error';

interface NotebookOutput {
  output_type: CellOutputType;
  text?: string | string[];
  data?: Record<string, string | string[]>;
  traceback?: string[];
  ename?: string;
  evalue?: string;
  name?: string; // for stream: stdout/stderr
}

interface NotebookCell {
  id?: string;
  cell_type: 'markdown' | 'code' | 'raw';
  source: string | string[];
  outputs?: NotebookOutput[];
  execution_count?: number | null;
  metadata?: Record<string, unknown>;
}

interface NotebookKernelSpec {
  display_name?: string;
  language?: string;
  name?: string;
}

interface NotebookMetadata {
  kernelspec?: NotebookKernelSpec;
  language_info?: { name?: string; version?: string };
}

interface Notebook {
  nbformat: number;
  nbformat_minor?: number;
  metadata?: NotebookMetadata;
  cells: NotebookCell[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function cellSource(cell: NotebookCell): string {
  if (Array.isArray(cell.source)) return cell.source.join('');
  return cell.source ?? '';
}

function outputText(output: NotebookOutput): string | null {
  if (output.text) {
    return Array.isArray(output.text) ? output.text.join('') : output.text;
  }
  if (output.data?.['text/plain']) {
    const t = output.data['text/plain'];
    return Array.isArray(t) ? t.join('') : t;
  }
  return null;
}

function outputHtml(output: NotebookOutput): string | null {
  if (output.data?.['text/html']) {
    const h = output.data['text/html'];
    return Array.isArray(h) ? h.join('') : h;
  }
  return null;
}

function outputImage(output: NotebookOutput): string | null {
  for (const mime of ['image/png', 'image/jpeg', 'image/svg+xml']) {
    if (output.data?.[mime]) {
      const d = output.data[mime];
      const raw = Array.isArray(d) ? d.join('') : d;
      if (mime === 'image/svg+xml') return raw; // embed directly
      return `data:${mime};base64,${raw}`;
    }
  }
  return null;
}

// ─── Markdown cell renderer ──────────────────────────────────────────────────

function MarkdownCell({ source }: { source: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<Editor | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    let destroyed = false;

    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, ref.current!);
        ctx.set(defaultValueCtx, source);
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          editable: () => false,
        }));
        ctx.get(listenerCtx);
      })
      .use(commonmark)
      .use(gfm)
      .use(listener)
      .create()
      .then((inst) => {
        if (destroyed) { inst.destroy().catch(() => {}); return; }
        instanceRef.current = inst;
        setReady(true);
      })
      .catch(console.error);

    return () => {
      destroyed = true;
      instanceRef.current?.destroy().catch(() => {});
      instanceRef.current = null;
      setReady(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  return (
    <div
      ref={ref}
      className={cn(
        'milkdown-viewer prose prose-sm max-w-none px-4 py-3',
        !ready && 'invisible min-h-[2rem]'
      )}
    />
  );
}

// ─── Code cell output ────────────────────────────────────────────────────────

function CellOutput({ output }: { output: NotebookOutput }) {
  const img = outputImage(output);
  const html = outputHtml(output);
  const text = outputText(output);

  if (output.output_type === 'error') {
    return (
      <div className="bg-destructive/10 border border-destructive/30 rounded p-2 mt-1">
        <p className="text-[10px] font-bold text-destructive font-mono">
          {output.ename}: {output.evalue}
        </p>
        {output.traceback && (
          <pre className="text-[9px] text-destructive/80 mt-1 overflow-x-auto whitespace-pre-wrap">
            {output.traceback
              .map((l) => l.replace(/\x1b\[[0-9;]*m/g, ''))
              .join('\n')}
          </pre>
        )}
      </div>
    );
  }

  if (img) {
    if (img.startsWith('<svg')) {
      return (
        <div
          className="flex justify-center py-3"
          dangerouslySetInnerHTML={{ __html: img }}
        />
      );
    }
    return (
      <div className="flex justify-center py-3">
        <img
          src={img}
          alt="Cell output"
          className="max-w-full rounded"
          style={{ maxHeight: '500px' }}
        />
      </div>
    );
  }

  if (html) {
    return (
      <div className="flex items-center gap-1 text-[10px] text-low py-1.5 px-2">
        <ImageSquareIcon className="h-3 w-3 shrink-0" />
        <span className="italic">HTML output (open in Istari to view)</span>
      </div>
    );
  }

  if (text) {
    const isStream = output.output_type === 'stream';
    const isStderr = isStream && output.name === 'stderr';
    return (
      <pre
        className={cn(
          'text-[10px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap px-3 py-2',
          isStderr ? 'text-yellow-400/80' : 'text-low'
        )}
      >
        {text}
      </pre>
    );
  }

  return null;
}

// ─── Code cell ───────────────────────────────────────────────────────────────

function CodeCell({
  cell,
  index,
}: {
  cell: NotebookCell;
  index: number;
}) {
  const [chatted, setChatted] = useState(false);
  const source = cellSource(cell);

  const handleAskClaude = () => {
    const ctx =
      `**Notebook cell ${index + 1}** (Python):\n\n` +
      `\`\`\`python\n${source}\n\`\`\`` +
      (cell.outputs?.length
        ? `\n\nOutput:\n\`\`\`\n${
            cell.outputs
              .map((o) => outputText(o) ?? (o.output_type === 'error' ? `${o.ename}: ${o.evalue}` : ''))
              .filter(Boolean)
              .join('\n')
          }\n\`\`\``
        : '') +
      '\n\nWhat does this code do? Any suggestions?';
    useChatInjectionStore.getState().injectMessage(ctx);
    setChatted(true);
    setTimeout(() => setChatted(false), 2000);
  };

  const hasOutputs = (cell.outputs?.length ?? 0) > 0;

  return (
    <div className="group">
      {/* Execution counter + action bar */}
      <div className="flex items-center justify-between px-3 py-1 bg-primary/20">
        <div className="flex items-center gap-1.5">
          <CodeIcon className="h-3 w-3 text-low" weight="regular" />
          <span className="text-[9px] font-mono text-low">
            In [{cell.execution_count ?? ' '}]
          </span>
        </div>
        <button
          type="button"
          onClick={handleAskClaude}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium text-low hover:text-brand hover:bg-brand/10 cursor-pointer opacity-0 group-hover:opacity-100 transition-all"
        >
          {chatted ? (
            <>
              <CheckIcon className="h-2.5 w-2.5 text-brand" weight="bold" />
              Sent
            </>
          ) : (
            <>
              <ChatCircleIcon className="h-2.5 w-2.5" weight="regular" />
              Ask Claude
            </>
          )}
        </button>
      </div>

      {/* Code body */}
      <div className="border-l-2 border-brand/30 ml-1">
        <CodeMirror
          value={source}
          extensions={[
            python(),
            EditorView.editable.of(false),
            EditorView.lineWrapping,
          ]}
          theme="dark"
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            dropCursor: false,
            allowMultipleSelections: false,
            highlightActiveLine: false,
          }}
          style={{ fontSize: '11px' }}
        />
      </div>

      {/* Outputs */}
      {hasOutputs && (
        <div className="border-l-2 border-border ml-1 bg-secondary/30">
          <div className="flex items-center gap-1 px-3 py-1 border-b border-border/50">
            <CaretRightIcon className="h-2.5 w-2.5 text-low" weight="bold" />
            <span className="text-[9px] text-low">
              Out [{cell.execution_count ?? ' '}]
            </span>
          </div>
          {cell.outputs!.map((output, i) => (
            <CellOutput key={i} output={output} />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Notebook renderer ───────────────────────────────────────────────────────

function NotebookRenderer({ notebook }: { notebook: Notebook }) {
  const kernelName =
    notebook.metadata?.kernelspec?.display_name ??
    notebook.metadata?.language_info?.name ??
    'Python';
  const lang = notebook.metadata?.language_info;

  return (
    <div className="space-y-0">
      {/* Kernel badge */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-border/50 bg-secondary/60">
        <TerminalIcon className="h-3 w-3 text-low" weight="regular" />
        <span className="text-[10px] text-low">
          {kernelName}
          {lang?.version ? ` ${lang.version}` : ''}
        </span>
        <span className="text-[9px] text-low/60 ml-auto">
          {notebook.cells.length} cell{notebook.cells.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Cells */}
      {notebook.cells.map((cell, i) => (
        <div key={cell.id ?? i} className="border-b border-border/30">
          {cell.cell_type === 'markdown' ? (
            <div className="flex">
              <div className="w-1 shrink-0 bg-brand/20 rounded-l" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 px-3 py-1 bg-brand/5">
                  <TextTIcon className="h-2.5 w-2.5 text-low" weight="regular" />
                  <span className="text-[9px] text-low">Markdown</span>
                </div>
                <MarkdownCell source={cellSource(cell)} />
              </div>
            </div>
          ) : cell.cell_type === 'code' ? (
            <CodeCell cell={cell} index={i} />
          ) : (
            // raw cell
            <div className="px-3 py-2">
              <pre className="text-[10px] text-low font-mono whitespace-pre-wrap">
                {cellSource(cell)}
              </pre>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

function NotebookPreviewContent({ file }: { file: PreviewableFile }) {
  const closePreview = useIstariFilePreviewStore((s) => s.closePreview);

  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chatted, setChatted] = useState(false);

  const appLink = `https://demo.istari.app/files/${file.fileId}/${file.revisionId}`;

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();

    fetchFileContent(file, controller.signal)
      .then((text) => {
        try {
          const nb = JSON.parse(text) as Notebook;
          setNotebook(nb);
        } catch {
          throw new Error('Not a valid .ipynb file (JSON parse failed).');
        }
        setIsLoading(false);
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setError(err.message);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [file]);

  useEffect(() => {
    const cleanup = load();
    return cleanup;
  }, [load]);

  const handleChatWithNotebook = () => {
    if (!notebook) return;
    const codeCells = notebook.cells
      .filter((c) => c.cell_type === 'code' && cellSource(c).trim())
      .slice(0, 10);
    const ctx =
      `## Istari Notebook: ${file.name}\n\n` +
      `**Kernel:** ${notebook.metadata?.kernelspec?.display_name ?? 'Python'}\n` +
      `**Cells:** ${notebook.cells.length}\n\n` +
      codeCells
        .map((c, i) => `### Cell ${i + 1}\n\`\`\`python\n${cellSource(c)}\n\`\`\``)
        .join('\n\n') +
      `\n\n---\nWhat would you like to understand or modify in this notebook?`;
    useChatInjectionStore.getState().injectMessage(ctx);
    setChatted(true);
    setTimeout(() => setChatted(false), 2000);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-secondary shrink-0">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[12px] font-semibold text-high truncate"
              title={file.name}
            >
              {file.name}
            </span>
            {file.infosecLevel && (
              <span
                className="shrink-0 rounded px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide"
                style={{
                  backgroundColor: `${file.infosecLevel.display_color}25`,
                  color: file.infosecLevel.display_color,
                }}
              >
                {file.infosecLevel.name}
              </span>
            )}
          </div>
          <p className="text-[9px] text-low mt-0.5">
            Jupyter Notebook
            {file.size ? ` · ${(file.size / 1024).toFixed(1)} KB` : ''}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {notebook && (
            <button
              type="button"
              onClick={handleChatWithNotebook}
              title="Send notebook to chat"
              className="p-1.5 rounded text-low hover:text-brand hover:bg-brand/10 cursor-pointer transition-colors"
            >
              {chatted ? (
                <CheckIcon className="h-3.5 w-3.5 text-brand" weight="bold" />
              ) : (
                <ChatCircleIcon className="h-3.5 w-3.5" weight="regular" />
              )}
            </button>
          )}
          <a
            href={appLink}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in Istari"
            className="p-1.5 rounded text-low hover:text-normal hover:bg-secondary transition-colors"
          >
            <ArrowSquareOutIcon className="h-3.5 w-3.5" weight="regular" />
          </a>
          <button
            type="button"
            onClick={closePreview}
            title="Close preview"
            className="p-1.5 rounded text-low hover:text-normal hover:bg-secondary cursor-pointer transition-colors"
          >
            <XIcon className="h-3.5 w-3.5" weight="regular" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12">
            <SpinnerIcon className="h-5 w-5 text-low animate-spin" />
            <span className="text-[12px] text-low">Loading notebook…</span>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-3 py-8 text-center px-4">
            <WarningCircleIcon className="h-8 w-8 text-low" weight="thin" />
            <div>
              <p className="text-[12px] font-medium text-high mb-1">
                Preview unavailable
              </p>
              <p className="text-[10px] text-low leading-relaxed max-w-xs">
                Could not fetch notebook from the registry.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={load}
                className="flex items-center gap-1 px-3 py-1.5 rounded text-[11px] font-medium bg-secondary border border-border text-normal hover:bg-panel cursor-pointer"
              >
                <ArrowClockwiseIcon className="h-3 w-3" weight="bold" />
                Retry
              </button>
              <a
                href={appLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-3 py-1.5 rounded text-[11px] font-medium bg-brand text-on-brand hover:bg-brand-hover"
              >
                <ArrowSquareOutIcon className="h-3 w-3" weight="bold" />
                Open in Istari
              </a>
            </div>
          </div>
        )}

        {!isLoading && !error && notebook && (
          <NotebookRenderer notebook={notebook} />
        )}
      </div>
    </div>
  );
}

// ─── Exported panel (reads from global store) ────────────────────────────────

export function IstariNotebookViewerPanel() {
  const previewFile = useIstariFilePreviewStore((s) => s.previewFile);

  if (!previewFile || previewFile.ext !== 'ipynb') {
    return null;
  }

  return (
    <NotebookPreviewContent
      key={`${previewFile.fileId}-${previewFile.revisionId}`}
      file={previewFile}
    />
  );
}
