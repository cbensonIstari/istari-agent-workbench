/**
 * useChatInjectionStore
 *
 * A lightweight "message bus" that allows any component (e.g. IstariFileBrowserPanel)
 * to inject text into the active workspace chat input without needing to pass
 * callbacks through multiple layers of the component tree.
 *
 * Usage:
 *   // Producer (e.g. file browser sidebar)
 *   useChatInjectionStore.getState().injectMessage('hello from Istari!');
 *
 *   // Consumer (SessionChatBoxContainer)
 *   const { pending, clearPending } = useChatInjectionStore();
 *   useEffect(() => {
 *     if (pending) { setLocalMessage(prev => prev + pending); clearPending(); }
 *   }, [pending]);
 */

import { create } from 'zustand';

interface ChatInjectionState {
  /** Pending text to inject into the chat input. null = nothing pending. */
  pending: string | null;
  /** Set a message to inject */
  injectMessage: (text: string) => void;
  /** Clear after the consumer has consumed it */
  clearPending: () => void;
}

export const useChatInjectionStore = create<ChatInjectionState>((set) => ({
  pending: null,
  injectMessage: (text) => set({ pending: text }),
  clearPending: () => set({ pending: null }),
}));
