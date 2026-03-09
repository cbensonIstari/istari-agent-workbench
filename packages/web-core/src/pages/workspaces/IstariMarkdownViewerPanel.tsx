/**
 * IstariMarkdownViewerPanel
 *
 * Read-only Milkdown markdown viewer for .md files fetched from
 * the Istari file registry.  Mermaid code blocks are detected after
 * render and replaced with live SVG diagrams.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Editor, rootCtx, defaultValueCtx, editorViewOptionsCtx } from '@milkdown/core';
import { commonmark } from '@milkdown/preset-commonmark';
import { gfm } from '@milkdown/preset-gfm';
import { listener, listenerCtx } from '@milkdown/plugin-listener';

import {
  SpinnerIcon,
  WarningCircleIcon,
  ArrowSquareOutIcon,
  CopyIcon,
  CheckIcon,
  ChatCircleIcon,
  XIcon,
  ArrowClockwiseIcon,
} from '@phosphor-icons/react';
import { cn } from '@/shared/lib/utils';
import {
  useIstariFilePreviewStore,
  fetchFileContent,
  type PreviewableFile,
} from '@/shared/stores/useIstariFilePreviewStore';
import { useChatInjectionStore } from '@/shared/stores/useChatInjectionStore';

// ─── Mermaid post-processor ──────────────────────────────────────────────────

async function renderMermaidBlocks(container: HTMLElement): Promise<void> {
  try {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      fontFamily: 'var(--font-sans, system-ui)',
    });

    // Find code blocks with mermaid language
    const blocks = container.querySelectorAll<HTMLElement>(
      'pre code.language-mermaid, code[class*="language-mermaid"]'
    );
    // Also handle Milkdown's fence blocks
    const fences = container.querySelectorAll<HTMLElement>(
      '[data-language="mermaid"], pre[class*="mermaid"]'
    );

    const allBlocks = [...Array.from(blocks), ...Array.from(fences)];

    for (let i = 0; i < allBlocks.length; i++) {
      const block = allBlocks[i];
      const code = block.textContent ?? '';
      if (!code.trim()) continue;

      try {
        const id = `mermaid-${Date.now()}-${i}`;
        const { svg } = await mermaid.render(id, code);
        const wrapper = document.createElement('div');
        wrapper.className =
          'mermaid-diagram flex justify-center p-4 bg-primary/30 rounded-lg my-4 overflow-x-auto';
        wrapper.innerHTML = svg;
        const parent = block.closest('pre') ?? block;
        parent.replaceWith(wrapper);
      } catch {
        // Leave un-renderable diagrams as code blocks
      }
    }
  } catch {
    // mermaid failed to load, ignore
  }
}

// ─── Milkdown viewer ─────────────────────────────────────────────────────────

function MarkdownDisplay({ content }: { content: string }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<Editor | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!editorRef.current) return;

    let destroyed = false;

    const editor = Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, editorRef.current!);
        ctx.set(defaultValueCtx, content);

        // Make the editor read-only
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          editable: () => false,
        }));

        // No-op listener (required to satisfy plugin)
        ctx.get(listenerCtx);
      })
      .use(commonmark)
      .use(gfm)
      .use(listener);

    editor
      .create()
      .then((instance) => {
        if (destroyed) {
          instance.destroy().catch(() => {});
          return;
        }
        instanceRef.current = instance;
        setReady(true);

        // Post-process Mermaid blocks once the DOM is settled
        if (editorRef.current) {
          void renderMermaidBlocks(editorRef.current);
        }
      })
      .catch(console.error);

    return () => {
      destroyed = true;
      instanceRef.current?.destroy().catch(() => {});
      instanceRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  return (
    <div
      ref={editorRef}
      className={cn(
        'milkdown-viewer prose prose-sm max-w-none',
        !ready && 'invisible'
      )}
    />
  );
}

// ─── Main Panel ──────────────────────────────────────────────────────────────

interface Props {
  file: PreviewableFile;
}

function FilePreviewContent({ file }: Props) {
  const closePreview = useIstariFilePreviewStore((s) => s.closePreview);

  const [content, setContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatted, setChatted] = useState(false);

  const appLink = `https://demo.istari.app/files/${file.fileId}/${file.revisionId}`;

  const load = useCallback(() => {
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();

    fetchFileContent(file, controller.signal)
      .then((text) => {
        setContent(text);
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

  const handleCopy = () => {
    if (!content) return;
    void navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleChatWithDoc = () => {
    if (!content) return;
    const ctx =
      `## Istari File: ${file.name}\n` +
      (file.infosecLevel ? `**Classification:** ${file.infosecLevel.name}\n\n` : '') +
      `---\n\n${content}\n\n---\n\nWhat questions do you have about this document?`;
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
            Markdown Document{file.size ? ` · ${(file.size / 1024).toFixed(1)} KB` : ''}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {content && (
            <>
              <button
                type="button"
                onClick={handleChatWithDoc}
                title="Send to chat"
                className="p-1.5 rounded text-low hover:text-brand hover:bg-brand/10 cursor-pointer transition-colors"
              >
                {chatted ? (
                  <CheckIcon className="h-3.5 w-3.5 text-brand" weight="bold" />
                ) : (
                  <ChatCircleIcon className="h-3.5 w-3.5" weight="regular" />
                )}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy markdown"
                className="p-1.5 rounded text-low hover:text-normal hover:bg-secondary cursor-pointer transition-colors"
              >
                {copied ? (
                  <CheckIcon className="h-3.5 w-3.5 text-brand" weight="bold" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5" weight="regular" />
                )}
              </button>
            </>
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
      <div className="flex-1 overflow-y-auto min-h-0 p-4">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12">
            <SpinnerIcon className="h-5 w-5 text-low animate-spin" />
            <span className="text-[12px] text-low">Fetching document…</span>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-3 py-8 text-center px-4">
            <WarningCircleIcon className="h-8 w-8 text-low" weight="thin" />
            <div>
              <p className="text-[12px] font-medium text-high mb-1">
                Preview unavailable
              </p>
              <p className="text-[10px] text-low leading-relaxed">
                Could not fetch file content from the registry.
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

        {!isLoading && !error && content !== null && (
          <MarkdownDisplay content={content} />
        )}
      </div>
    </div>
  );
}

// ─── Exported panel (reads from global store) ────────────────────────────────

export function IstariMarkdownViewerPanel() {
  const previewFile = useIstariFilePreviewStore((s) => s.previewFile);

  if (!previewFile || previewFile.ext !== 'md') {
    return null;
  }

  return <FilePreviewContent key={`${previewFile.fileId}-${previewFile.revisionId}`} file={previewFile} />;
}
