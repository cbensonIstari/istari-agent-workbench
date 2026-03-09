/**
 * IstariFileViewerContainer
 *
 * Renders in the main resizable right panel (WorkspacesLayout)
 * when rightMainPanelMode === 'viewer'. Shows either the Milkdown
 * markdown viewer or the notebook viewer based on the active
 * preview file in useIstariFilePreviewStore.
 */

import {
  useIstariFilePreviewStore,
} from '@/shared/stores/useIstariFilePreviewStore';
import { IstariMarkdownViewerPanel } from './IstariMarkdownViewerPanel';
import { IstariNotebookViewerPanel } from './IstariNotebookViewerPanel';
import {
  FileIcon,
  ArrowSquareOutIcon,
} from '@phosphor-icons/react';

export function IstariFileViewerContainer() {
  const previewFile = useIstariFilePreviewStore((s) => s.previewFile);

  if (!previewFile) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
        <FileIcon className="h-12 w-12 text-low" weight="thin" />
        <div>
          <p className="text-[14px] font-medium text-high">No file selected</p>
          <p className="text-[11px] text-low mt-1">
            Click the{' '}
            <span className="font-mono bg-secondary px-1 rounded">👁</span>{' '}
            icon on a{' '}
            <span className="font-semibold">.md</span> or{' '}
            <span className="font-semibold">.ipynb</span> file in the
            Snapshot Files panel to preview it here.
          </p>
        </div>
      </div>
    );
  }

  if (previewFile.ext === 'md') {
    return <IstariMarkdownViewerPanel />;
  }

  if (previewFile.ext === 'ipynb') {
    return <IstariNotebookViewerPanel />;
  }

  // Unsupported type — link out
  const appLink = `https://demo.istari.app/files/${previewFile.fileId}/${previewFile.revisionId}`;
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
      <FileIcon className="h-12 w-12 text-low" weight="thin" />
      <div>
        <p className="text-[14px] font-medium text-high">{previewFile.name}</p>
        <p className="text-[11px] text-low mt-1">
          Preview not available for <span className="font-mono">.{previewFile.ext}</span> files.
        </p>
      </div>
      <a
        href={appLink}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-medium bg-brand text-on-brand hover:bg-brand-hover"
      >
        <ArrowSquareOutIcon className="h-4 w-4" weight="bold" />
        Open in Istari
      </a>
    </div>
  );
}
