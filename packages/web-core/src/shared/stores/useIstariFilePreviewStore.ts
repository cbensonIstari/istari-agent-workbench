/**
 * useIstariFilePreviewStore
 *
 * Global state for the currently-previewed Istari file.
 * When a user clicks on an .md or .ipynb file in the
 * IstariFileBrowserPanel, we populate this store and the
 * appropriate viewer panel reads from it.
 */

import { create } from 'zustand';

export interface PreviewableFile {
  fileId: string;
  revisionId: string;
  contentTokenId?: string; // used as fallback download path
  name: string;
  ext: string;
  mime?: string;
  size?: number;
  infosecLevel?: { name: string; display_color: string } | null;
  registryUrl: string;
  token: string;
}

interface IstariFilePreviewState {
  previewFile: PreviewableFile | null;
  openPreview: (file: PreviewableFile) => void;
  closePreview: () => void;
}

export const useIstariFilePreviewStore = create<IstariFilePreviewState>(
  (set) => ({
    previewFile: null,
    openPreview: (file) => set({ previewFile: file }),
    closePreview: () => set({ previewFile: null }),
  })
);

/**
 * Try to build a download URL for a file revision.
 * Attempts multiple REST patterns until one succeeds.
 */
export async function fetchFileContent(
  file: PreviewableFile,
  signal?: AbortSignal
): Promise<string> {
  const { registryUrl, token, fileId, revisionId, contentTokenId } = file;

  const candidates = [
    // Most likely pattern based on REST conventions
    `${registryUrl}/api/v2/files/${fileId}/revisions/${revisionId}/content`,
    `${registryUrl}/api/v2/file-revisions/${revisionId}/content`,
    `${registryUrl}/api/v2/files/${fileId}/revisions/${revisionId}/download`,
    `${registryUrl}/api/v2/files/${fileId}/download?revision_id=${revisionId}`,
    // Content token based
    ...(contentTokenId
      ? [`${registryUrl}/api/v2/content-tokens/${contentTokenId}/content`]
      : []),
  ];

  const headers = { Authorization: `Bearer ${token}` };

  for (const url of candidates) {
    try {
      const res = await fetch(url, { headers, signal });
      if (res.ok) {
        return res.text();
      }
      // 404 → try next; other errors → also try next
    } catch (err) {
      if (signal?.aborted) throw err;
      // network error, try next
    }
  }

  throw new Error(
    `Unable to fetch content for ${file.name}. ` +
      `Tried ${candidates.length} endpoint patterns. ` +
      `Open the file directly in the Istari platform.`
  );
}
