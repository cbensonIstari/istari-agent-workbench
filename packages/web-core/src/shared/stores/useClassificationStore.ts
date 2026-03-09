import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ClassificationLevel = 'UNCLASSIFIED' | 'CUI' | 'SECRET';

export type ClassificationConfig = {
  label: string;
  shortLabel: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  promptPrefix: string;
};

export const CLASSIFICATION_CONFIG: Record<
  ClassificationLevel,
  ClassificationConfig
> = {
  UNCLASSIFIED: {
    label: 'UNCLASSIFIED',
    shortLabel: 'UNCLASSIFIED',
    bgColor: '#1a5c2a',
    textColor: '#ffffff',
    borderColor: '#28a745',
    promptPrefix:
      'CLASSIFICATION: UNCLASSIFIED\n' +
      'This session operates at the UNCLASSIFIED level. ' +
      'All generated content, outputs, and artifacts must remain UNCLASSIFIED. ' +
      'Do not reference or include any classified information.',
  },
  CUI: {
    label: 'CUI // ITAR',
    shortLabel: 'CUI',
    bgColor: '#7d4e00',
    textColor: '#ffffff',
    borderColor: '#fd7e14',
    promptPrefix:
      'CLASSIFICATION: CUI // ITAR\n' +
      'This session contains Controlled Unclassified Information (CUI) subject to ITAR export controls. ' +
      'Handle all content under applicable CUI handling requirements. ' +
      'Do not transmit, share, or expose this information outside of authorized channels or to foreign nationals without proper authorization. ' +
      'All generated code, documentation, and outputs are subject to ITAR restrictions.',
  },
  SECRET: {
    label: '// SECRET //',
    shortLabel: 'SECRET',
    bgColor: '#7d0000',
    textColor: '#ffffff',
    borderColor: '#dc3545',
    promptPrefix:
      'CLASSIFICATION: SECRET\n' +
      'WARNING: This session contains SECRET information. ' +
      'Exercise strict access controls. ' +
      'Do not output, copy, or transmit classified content to unauthorized systems, personnel, or unclassified networks. ' +
      'All access and outputs must comply with applicable security classification guide (SCG) requirements.',
  },
};

export const CLASSIFICATION_LEVELS: ClassificationLevel[] = [
  'UNCLASSIFIED',
  'CUI',
  'SECRET',
];

type ClassificationState = {
  level: ClassificationLevel;
  setLevel: (level: ClassificationLevel) => void;
};

export const useClassificationStore = create<ClassificationState>()(
  persist(
    (set) => ({
      level: 'UNCLASSIFIED',
      setLevel: (level) => set({ level }),
    }),
    {
      name: 'istari-classification-level',
    }
  )
);
