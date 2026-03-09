import {
  useClassificationStore,
  CLASSIFICATION_CONFIG,
} from '@/shared/stores/useClassificationStore';

function isSlashCommandPrompt(prompt: string): boolean {
  const trimmed = prompt.trimStart();
  if (!trimmed.startsWith('/')) return false;

  const match = /^\/([^\s/]+)(?:\s|$)/.exec(trimmed);
  if (!match) return false;

  return true;
}

export function buildAgentPrompt(
  rawUserMessage: string,
  contextParts: (string | null | undefined)[]
) {
  const trimmed = rawUserMessage.trim();
  const isSlashCommand = !!trimmed && isSlashCommandPrompt(trimmed);

  // Inject classification level prefix into every non-slash-command prompt
  const { level } = useClassificationStore.getState();
  const classificationPrefix = CLASSIFICATION_CONFIG[level].promptPrefix;

  const parts = isSlashCommand
    ? [trimmed]
    : [classificationPrefix, ...contextParts, rawUserMessage].filter(Boolean);

  return {
    prompt: parts.join('\n\n---\n\n'),
    isSlashCommand,
  };
}
