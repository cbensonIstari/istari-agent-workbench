import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Layout, Panel, Separator } from 'react-resizable-panels';
import { useWorkspaceContext } from '@/shared/hooks/useWorkspaceContext';
import { usePageTitle } from '@/shared/hooks/usePageTitle';
import { useIsMobile } from '@/shared/hooks/useIsMobile';
import {
  useMobileActiveTab,
  useUiPreferencesStore,
} from '@/shared/stores/useUiPreferencesStore';
import { cn } from '@/shared/lib/utils';
import { CreateModeProvider } from '@/integrations/CreateModeProvider';
import { ReviewProvider } from '@/shared/hooks/ReviewProvider';
import { ChangesViewProvider } from '@/shared/hooks/ChangesViewProvider';
import { WorkspacesSidebarContainer } from './WorkspacesSidebarContainer';
import { LogsContentContainer } from './LogsContentContainer';
import {
  WorkspacesMainContainer,
  type WorkspacesMainContainerHandle,
} from './WorkspacesMainContainer';
import { RightSidebar } from './RightSidebar';
import { ChangesPanelContainer } from './ChangesPanelContainer';
import { CreateChatBoxContainer } from '@/shared/components/CreateChatBoxContainer';
import { PreviewBrowserContainer } from './PreviewBrowserContainer';
import { WorkspacesGuideDialog } from '@/shared/dialogs/shared/WorkspacesGuideDialog';
import { useUserSystem } from '@/shared/hooks/useUserSystem';

import {
  PERSIST_KEYS,
  usePaneSize,
  useWorkspacePanelState,
  RIGHT_MAIN_PANEL_MODES,
} from '@/shared/stores/useUiPreferencesStore';
import { useAppNavigation } from '@/shared/hooks/useAppNavigation';
import { IstariFileViewerContainer } from './IstariFileViewerContainer';
import { IstariFileBrowserPanel } from './IstariFileBrowserPanel';
import { IstariAgentsPanel } from './IstariAgentsPanel';
import { useIstariFilePreviewStore } from '@/shared/stores/useIstariFilePreviewStore';
import {
  SquaresFourIcon,
  SidebarSimpleIcon,
  FilesIcon,
  RobotIcon,
} from '@phosphor-icons/react';

const WORKSPACES_GUIDE_ID = 'workspaces-guide';

export function WorkspacesLayout() {
  const appNavigation = useAppNavigation();
  const {
    workspaceId,
    workspace: selectedWorkspace,
    isLoading,
    isCreateMode,
    selectedSession,
    sessions,
    selectSession,
    repos,
    isNewSessionMode,
    startNewSession,
  } = useWorkspaceContext();

  const { t } = useTranslation('common');
  usePageTitle(
    isCreateMode ? t('workspaces.newWorkspace') : selectedWorkspace?.name
  );

  const isMobile = useIsMobile();
  const [mobileTab] = useMobileActiveTab();
  const mainContainerRef = useRef<WorkspacesMainContainerHandle>(null);
  const previewFile = useIstariFilePreviewStore((s) => s.previewFile);
  const isWorkbenchMode = useUiPreferencesStore((s) => s.isWorkbenchMode);
  const toggleWorkbenchMode = useUiPreferencesStore(
    (s) => s.toggleWorkbenchMode
  );
  // Which tab is active in the workbench right panel
  const [workbenchRightTab, setWorkbenchRightTab] = useState<
    'viewer' | 'agents'
  >('viewer');

  const handleScrollToBottom = useCallback(() => {
    mainContainerRef.current?.scrollToBottom();
  }, []);

  const handleWorkspaceCreated = useCallback(
    (workspaceId: string) => {
      appNavigation.goToWorkspace(workspaceId);
    },
    [appNavigation]
  );

  // Use workspace-specific panel state (pass undefined when in create mode)
  const {
    isLeftSidebarVisible,
    isLeftMainPanelVisible,
    isRightSidebarVisible,
    rightMainPanelMode,
    setLeftSidebarVisible,
    setLeftMainPanelVisible,
    setRightMainPanelMode,
  } = useWorkspacePanelState(isCreateMode ? undefined : workspaceId);

  const {
    config,
    updateAndSaveConfig,
    loading: configLoading,
  } = useUserSystem();
  const hasAutoShownWorkspacesGuide = useRef(false);

  // Auto-show Workspaces Guide on first visit
  useEffect(() => {
    if (hasAutoShownWorkspacesGuide.current) return;
    if (configLoading || !config) return;

    const seenFeatures = config.showcases?.seen_features ?? [];
    if (seenFeatures.includes(WORKSPACES_GUIDE_ID)) return;

    hasAutoShownWorkspacesGuide.current = true;

    void updateAndSaveConfig({
      showcases: { seen_features: [...seenFeatures, WORKSPACES_GUIDE_ID] },
    });
    WorkspacesGuideDialog.show().finally(() => WorkspacesGuideDialog.hide());
  }, [configLoading, config, updateAndSaveConfig]);

  // Ensure left panels visible when right main panel hidden
  useEffect(() => {
    if (rightMainPanelMode === null) {
      setLeftSidebarVisible(true);
      if (!isLeftMainPanelVisible) setLeftMainPanelVisible(true);
    }
  }, [
    isLeftMainPanelVisible,
    rightMainPanelMode,
    setLeftSidebarVisible,
    setLeftMainPanelVisible,
  ]);

  // Auto-activate viewer panel when a previewable file is selected
  useEffect(() => {
    if (previewFile && !isCreateMode) {
      if (isWorkbenchMode) {
        // In workbench mode, switch to the viewer tab
        setWorkbenchRightTab('viewer');
      } else {
        setRightMainPanelMode(RIGHT_MAIN_PANEL_MODES.VIEWER);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewFile?.fileId]);

  // Workbench panel sizes (persisted)
  const [workbenchLeftSize, setWorkbenchLeftSize] = usePaneSize(
    PERSIST_KEYS.workbenchLeftPanel,
    20
  );
  const [workbenchRightSize, setWorkbenchRightSize] = usePaneSize(
    PERSIST_KEYS.workbenchRightPanel,
    33
  );

  const [rightMainPanelSize, setRightMainPanelSize] = usePaneSize(
    PERSIST_KEYS.rightMainPanel,
    50
  );

  const defaultLayout: Layout =
    typeof rightMainPanelSize === 'number'
      ? {
          'left-main': 100 - rightMainPanelSize,
          'right-main': rightMainPanelSize,
        }
      : { 'left-main': 50, 'right-main': 50 };

  const onLayoutChange = (layout: Layout) => {
    if (isLeftMainPanelVisible && rightMainPanelMode !== null)
      setRightMainPanelSize(layout['right-main']);
  };

  // ── Mobile layout ──────────────────────────────────────────────────
  // Uses `hidden` CSS class (NOT conditional rendering) to preserve
  // WebSocket connections and scroll positions across tab switches.
  if (isMobile) {
    const mobileContent = (
      <ReviewProvider attemptId={selectedWorkspace?.id}>
        <ChangesViewProvider>
          <div className="flex flex-col h-full min-h-0">
            {/* Workspaces tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'workspaces' && 'hidden'
              )}
            >
              <WorkspacesSidebarContainer
                onScrollToBottom={handleScrollToBottom}
              />
            </div>

            {/* Chat tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'chat' && 'hidden'
              )}
            >
              {isCreateMode ? (
                <CreateChatBoxContainer
                  onWorkspaceCreated={handleWorkspaceCreated}
                />
              ) : (
                <WorkspacesMainContainer
                  ref={mainContainerRef}
                  selectedWorkspace={selectedWorkspace ?? null}
                  selectedSession={selectedSession}
                  sessions={sessions}
                  onSelectSession={selectSession}
                  isLoading={isLoading}
                  isNewSessionMode={isNewSessionMode}
                  onStartNewSession={startNewSession}
                />
              )}
            </div>

            {/* Changes tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'changes' && 'hidden'
              )}
            >
              {selectedWorkspace?.id && (
                <ChangesPanelContainer
                  className=""
                  attemptId={selectedWorkspace.id}
                />
              )}
            </div>

            {/* Logs tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'logs' && 'hidden'
              )}
            >
              <LogsContentContainer className="" />
            </div>

            {/* Preview tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'preview' && 'hidden'
              )}
            >
              {selectedWorkspace?.id && (
                <PreviewBrowserContainer
                  attemptId={selectedWorkspace.id}
                  className=""
                />
              )}
            </div>

            {/* Git tab */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-hidden',
                mobileTab !== 'git' && 'hidden'
              )}
            >
              {selectedWorkspace && !isCreateMode && (
                <RightSidebar
                  rightMainPanelMode={rightMainPanelMode}
                  selectedWorkspace={selectedWorkspace}
                  repos={repos}
                />
              )}
            </div>
          </div>
        </ChangesViewProvider>
      </ReviewProvider>
    );

    return (
      <div className="flex flex-1 min-h-0 h-full">
        <div className="flex-1 min-w-0 h-full">
          {isCreateMode ? (
            <CreateModeProvider>{mobileContent}</CreateModeProvider>
          ) : (
            mobileContent
          )}
        </div>
      </div>
    );
  }

  // ── Istari Workbench layout ─────────────────────────────────────────
  // 3-panel: [File Browser | Chat | Viewer/Agents] — only in non-create mode
  if (isWorkbenchMode && !isCreateMode) {
    const workbenchDefaultLayout: Layout =
      typeof workbenchLeftSize === 'number' &&
      typeof workbenchRightSize === 'number'
        ? {
            'wb-files': workbenchLeftSize,
            'wb-chat': 100 - workbenchLeftSize - workbenchRightSize,
            'wb-right': workbenchRightSize,
          }
        : { 'wb-files': 20, 'wb-chat': 47, 'wb-right': 33 };

    const workbenchContent = (
      <ReviewProvider attemptId={selectedWorkspace?.id}>
        <ChangesViewProvider>
          <div className="flex flex-col h-full">
            {/* Workbench toolbar */}
            <div className="flex items-center h-8 shrink-0 px-3 border-b bg-secondary gap-2">
              <SquaresFourIcon className="h-3.5 w-3.5 text-brand" weight="fill" />
              <span className="text-[11px] font-semibold text-medium tracking-wide uppercase">
                Istari Agent Workbench
              </span>
              <div className="flex-1" />
              <button
                onClick={toggleWorkbenchMode}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] text-low hover:text-medium hover:bg-primary transition-colors"
                title="Switch to standard layout"
              >
                <SidebarSimpleIcon className="h-3 w-3" />
                Standard view
              </button>
            </div>

            {/* 3-column resizable panel group */}
            <Group
              orientation="horizontal"
              className="flex-1 min-h-0"
              defaultLayout={workbenchDefaultLayout}
              onLayoutChange={(layout) => {
                setWorkbenchLeftSize(layout['wb-files']);
                setWorkbenchRightSize(layout['wb-right']);
              }}
            >
              {/* Column 1: Istari File Browser */}
              <Panel
                id="wb-files"
                minSize="12%"
                className="min-w-0 h-full overflow-hidden"
              >
                <div className="h-full flex flex-col border-r">
                  <IstariFileBrowserPanel />
                </div>
              </Panel>

              <Separator
                id="wb-sep-1"
                className="w-1 bg-transparent hover:bg-brand/50 transition-colors cursor-col-resize"
              />

              {/* Column 2: Chat interface */}
              <Panel
                id="wb-chat"
                minSize="25%"
                className="min-w-0 h-full overflow-hidden"
              >
                <WorkspacesMainContainer
                  ref={mainContainerRef}
                  selectedWorkspace={selectedWorkspace ?? null}
                  selectedSession={selectedSession}
                  sessions={sessions}
                  onSelectSession={selectSession}
                  isLoading={isLoading}
                  isNewSessionMode={isNewSessionMode}
                  onStartNewSession={startNewSession}
                />
              </Panel>

              <Separator
                id="wb-sep-2"
                className="w-1 bg-transparent hover:bg-brand/50 transition-colors cursor-col-resize"
              />

              {/* Column 3: Viewer + Agents (tabbed) */}
              <Panel
                id="wb-right"
                minSize="18%"
                className="min-w-0 h-full overflow-hidden flex flex-col"
              >
                <div className="flex flex-col h-full">
                  {/* Tab bar */}
                  <div className="flex items-center border-b shrink-0 bg-secondary h-8 px-1 gap-0.5">
                    <button
                      onClick={() => setWorkbenchRightTab('viewer')}
                      className={cn(
                        'flex items-center gap-1.5 px-3 h-full text-[11px] font-medium rounded-sm transition-colors',
                        workbenchRightTab === 'viewer'
                          ? 'text-high bg-primary'
                          : 'text-low hover:text-medium'
                      )}
                    >
                      <FilesIcon className="h-3 w-3" />
                      Document
                    </button>
                    <button
                      onClick={() => setWorkbenchRightTab('agents')}
                      className={cn(
                        'flex items-center gap-1.5 px-3 h-full text-[11px] font-medium rounded-sm transition-colors',
                        workbenchRightTab === 'agents'
                          ? 'text-high bg-primary'
                          : 'text-low hover:text-medium'
                      )}
                    >
                      <RobotIcon className="h-3 w-3" weight="fill" />
                      Agents
                    </button>
                    {previewFile && (
                      <span className="ml-auto mr-1 text-[9px] text-brand font-medium truncate max-w-[100px]">
                        {previewFile.name}
                      </span>
                    )}
                  </div>

                  {/* Tab content */}
                  <div className="flex-1 min-h-0 overflow-hidden">
                    {workbenchRightTab === 'viewer' ? (
                      <IstariFileViewerContainer />
                    ) : (
                      <IstariAgentsPanel />
                    )}
                  </div>
                </div>
              </Panel>
            </Group>
          </div>
        </ChangesViewProvider>
      </ReviewProvider>
    );

    return (
      <div className="flex flex-1 min-h-0 h-full">
        <div className="flex-1 min-w-0 h-full">{workbenchContent}</div>
      </div>
    );
  }

  const mainContent = (
    <ReviewProvider attemptId={selectedWorkspace?.id}>
      <ChangesViewProvider>
        <div className="flex h-full">
          <Group
            orientation="horizontal"
            className="flex-1 min-w-0 h-full"
            defaultLayout={defaultLayout}
            onLayoutChange={onLayoutChange}
          >
            {isLeftMainPanelVisible && (
              <Panel
                id="left-main"
                minSize="20%"
                className="min-w-0 h-full overflow-hidden"
              >
                {isCreateMode ? (
                  <CreateChatBoxContainer
                    onWorkspaceCreated={handleWorkspaceCreated}
                  />
                ) : (
                  <WorkspacesMainContainer
                    ref={mainContainerRef}
                    selectedWorkspace={selectedWorkspace ?? null}
                    selectedSession={selectedSession}
                    sessions={sessions}
                    onSelectSession={selectSession}
                    isLoading={isLoading}
                    isNewSessionMode={isNewSessionMode}
                    onStartNewSession={startNewSession}
                  />
                )}
              </Panel>
            )}

            {isLeftMainPanelVisible && rightMainPanelMode !== null && (
              <Separator
                id="main-separator"
                className="w-1 bg-transparent hover:bg-brand/50 transition-colors cursor-col-resize"
              />
            )}

            {rightMainPanelMode !== null && (
              <Panel
                id="right-main"
                minSize="20%"
                className="min-w-0 h-full overflow-hidden"
              >
                {rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.CHANGES &&
                  selectedWorkspace?.id && (
                    <ChangesPanelContainer
                      className=""
                      attemptId={selectedWorkspace.id}
                    />
                  )}
                {rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.LOGS && (
                  <LogsContentContainer className="" />
                )}
                {rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.PREVIEW &&
                  selectedWorkspace?.id && (
                    <PreviewBrowserContainer
                      attemptId={selectedWorkspace.id}
                      className=""
                    />
                  )}
                {rightMainPanelMode === RIGHT_MAIN_PANEL_MODES.VIEWER && (
                  <IstariFileViewerContainer />
                )}
              </Panel>
            )}
          </Group>

          {isRightSidebarVisible && !isCreateMode && (
            <div className="w-[300px] shrink-0 h-full overflow-hidden">
              <RightSidebar
                rightMainPanelMode={rightMainPanelMode}
                selectedWorkspace={selectedWorkspace}
                repos={repos}
              />
            </div>
          )}
        </div>
      </ChangesViewProvider>
    </ReviewProvider>
  );

  return (
    <div className="flex flex-1 min-h-0 h-full">
      {isLeftSidebarVisible && (
        <div className="w-[300px] shrink-0 h-full overflow-hidden">
          <WorkspacesSidebarContainer onScrollToBottom={handleScrollToBottom} />
        </div>
      )}

      <div className="flex-1 min-w-0 h-full">
        {isCreateMode ? (
          <CreateModeProvider>{mainContent}</CreateModeProvider>
        ) : (
          mainContent
        )}
      </div>
    </div>
  );
}
