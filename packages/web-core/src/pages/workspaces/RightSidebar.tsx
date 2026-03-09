import { useTranslation } from 'react-i18next';
import { FileTreeContainer } from './FileTreeContainer';
import { ProcessListContainer } from './ProcessListContainer';
import { PreviewControlsContainer } from './PreviewControlsContainer';
import { GitPanelContainer } from './GitPanelContainer';
import { TerminalPanelContainer } from '@/shared/components/TerminalPanelContainer';
import { WorkspaceNotesContainer } from './WorkspaceNotesContainer';
import { IstariFileBrowserPanel } from './IstariFileBrowserPanel';
import { IstariMarkdownViewerPanel } from './IstariMarkdownViewerPanel';
import { IstariNotebookViewerPanel } from './IstariNotebookViewerPanel';
import { useIstariFilePreviewStore } from '@/shared/stores/useIstariFilePreviewStore';
import { useChangesView } from '@/shared/hooks/useChangesView';
import { useWorkspaceContext } from '@/shared/hooks/useWorkspaceContext';
import { ArrowsOutSimpleIcon } from '@phosphor-icons/react';
import { useLogsPanel } from '@/shared/hooks/useLogsPanel';
import type { RepoWithTargetBranch, Workspace } from 'shared/types';
import {
  PERSIST_KEYS,
  PersistKey,
  RIGHT_MAIN_PANEL_MODES,
  type RightMainPanelMode,
  useExpandedAll,
  usePersistedExpanded,
  useUiPreferencesStore,
} from '@/shared/stores/useUiPreferencesStore';
import {
  CollapsibleSectionHeader,
  type SectionAction,
} from '@vibe/ui/components/CollapsibleSectionHeader';

type SectionDef = {
  title: string;
  persistKey: PersistKey;
  visible: boolean;
  expanded: boolean;
  content: React.ReactNode;
  actions: SectionAction[];
};

export interface RightSidebarProps {
  rightMainPanelMode: RightMainPanelMode | null;
  selectedWorkspace: Workspace | undefined;
  repos: RepoWithTargetBranch[];
}

export function RightSidebar({
  rightMainPanelMode,
  selectedWorkspace,
  repos,
}: RightSidebarProps) {
  const { t } = useTranslation(['tasks', 'common']);
  const { selectFile } = useChangesView();
  const { diffs } = useWorkspaceContext();
  const { setExpanded } = useExpandedAll();
  const isTerminalVisible = useUiPreferencesStore((s) => s.isTerminalVisible);
  const { expandTerminal, isTerminalExpanded } = useLogsPanel();

  const [changesExpanded] = usePersistedExpanded(
    PERSIST_KEYS.changesSection,
    true
  );
  const [processesExpanded] = usePersistedExpanded(
    PERSIST_KEYS.processesSection,
    true
  );
  const [devServerExpanded] = usePersistedExpanded(
    PERSIST_KEYS.devServerSection,
    true
  );
  const [gitExpanded] = usePersistedExpanded(
    PERSIST_KEYS.gitPanelRepositories,
    true
  );
  const [terminalExpanded] = usePersistedExpanded(
    PERSIST_KEYS.terminalSection,
    false
  );
  const [notesExpanded] = usePersistedExpanded(
    PERSIST_KEYS.notesSection,
    false
  );
  const [istariFilesExpanded] = usePersistedExpanded(
    PERSIST_KEYS.istariFilesSection,
    true
  );
  const [istariMarkdownExpanded] = usePersistedExpanded(
    PERSIST_KEYS.istariMarkdownSection,
    true
  );
  const [istariNotebookExpanded] = usePersistedExpanded(
    PERSIST_KEYS.istariNotebookSection,
    true
  );

  const previewFile = useIstariFilePreviewStore((s) => s.previewFile);

  const hasUpperContent =
    rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.CHANGES ||
    rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.LOGS ||
    rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.PREVIEW;

  const getUpperExpanded = () => {
    if (rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.CHANGES)
      return changesExpanded;
    if (rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.LOGS)
      return processesExpanded;
    if (rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.PREVIEW)
      return devServerExpanded;
    return false;
  };

  const upperExpanded = getUpperExpanded();

  const sections: SectionDef[] = buildWorkspaceSections();

  function buildWorkspaceSections(): SectionDef[] {
    const result: SectionDef[] = [
      {
        title: 'Git',
        persistKey: PERSIST_KEYS.gitPanelRepositories,
        visible: true,
        expanded: gitExpanded,
        content: (
          <GitPanelContainer
            selectedWorkspace={selectedWorkspace}
            repos={repos}
          />
        ),
        actions: [],
      },
      {
        title: 'Terminal',
        persistKey: PERSIST_KEYS.terminalSection,
        visible: isTerminalVisible && !isTerminalExpanded,
        expanded: terminalExpanded,
        content: <TerminalPanelContainer />,
        actions: [{ icon: ArrowsOutSimpleIcon, onClick: expandTerminal }],
      },
      {
        title: t('common:sections.notes'),
        persistKey: PERSIST_KEYS.notesSection,
        visible: true,
        expanded: notesExpanded,
        content: <WorkspaceNotesContainer />,
        actions: [],
      },
      {
        title: 'Snapshot Files',
        persistKey: PERSIST_KEYS.istariFilesSection,
        visible: true,
        expanded: istariFilesExpanded,
        content: <IstariFileBrowserPanel />,
        actions: [],
      },
      {
        title: previewFile?.name ?? 'Document Preview',
        persistKey: PERSIST_KEYS.istariMarkdownSection,
        visible: previewFile?.ext === 'md',
        expanded: istariMarkdownExpanded,
        content: <IstariMarkdownViewerPanel />,
        actions: [],
      },
      {
        title: previewFile?.name ?? 'Notebook Preview',
        persistKey: PERSIST_KEYS.istariNotebookSection,
        visible: previewFile?.ext === 'ipynb',
        expanded: istariNotebookExpanded,
        content: <IstariNotebookViewerPanel />,
        actions: [],
      },
    ];

    switch (rightMainPanelMode) {
      case RIGHT_MAIN_PANEL_MODES.CHANGES:
        if (selectedWorkspace) {
          result.unshift({
            title: 'Changes',
            persistKey: PERSIST_KEYS.changesSection,
            visible: hasUpperContent,
            expanded: upperExpanded,
            content: (
              <FileTreeContainer
                key={selectedWorkspace.id}
                workspaceId={selectedWorkspace.id}
                diffs={diffs}
                onSelectFile={(path) => {
                  selectFile(path);
                  setExpanded(`diff:${path}`, true);
                }}
                className=""
              />
            ),
            actions: [],
          });
        }
        break;
      case RIGHT_MAIN_PANEL_MODES.LOGS:
        result.unshift({
          title: 'Logs',
          persistKey: PERSIST_KEYS.rightPanelprocesses,
          visible: hasUpperContent,
          expanded: upperExpanded,
          content: <ProcessListContainer />,
          actions: [],
        });
        break;
      case RIGHT_MAIN_PANEL_MODES.PREVIEW:
        if (selectedWorkspace) {
          result.unshift({
            title: 'Preview',
            persistKey: PERSIST_KEYS.rightPanelPreview,
            visible: hasUpperContent,
            expanded: upperExpanded,
            content: (
              <PreviewControlsContainer
                attemptId={selectedWorkspace.id}
                className=""
              />
            ),
            actions: [],
          });
        }
        break;
      case null:
        break;
    }

    return result;
  }

  return (
    <div className="h-full border-l bg-secondary overflow-y-auto">
      <div className="divide-y border-b">
        {sections
          .filter((section) => section.visible)
          .map((section) => {
            // Preview panels need more vertical room
            const isPreviewSection =
              section.persistKey === PERSIST_KEYS.istariMarkdownSection ||
              section.persistKey === PERSIST_KEYS.istariNotebookSection;
            return (
              <div
                key={section.persistKey}
                className={
                  isPreviewSection
                    ? 'max-h-[max(75vh,600px)] flex flex-col overflow-hidden'
                    : 'max-h-[max(50vh,400px)] flex flex-col overflow-hidden'
                }
              >
                <CollapsibleSectionHeader
                  title={section.title}
                  persistKey={section.persistKey}
                  defaultExpanded={section.expanded}
                  actions={section.actions}
                >
                  <div
                    className={
                      isPreviewSection
                        ? 'flex flex-1 border-t min-h-[400px] w-full overflow-auto'
                        : 'flex flex-1 border-t min-h-[200px] w-full overflow-auto'
                    }
                  >
                    {section.content}
                  </div>
                </CollapsibleSectionHeader>
              </div>
            );
          })}
      </div>
    </div>
  );
}
