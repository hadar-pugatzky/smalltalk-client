export const GLOBAL_SEARCH_SOURCE: Record<string, { icon: string; label: string; title: string }> = {
  voiceTranscript: { icon: 'mic', label: 'הקלטה', title: 'בתמלול הקלטה' },
  voiceTranscriptTranslation: { icon: 'mic', label: 'הקלטה · תרגום', title: 'בתרגום תמלול הקלטה' },
  translation: { icon: 'translate', label: 'תרגום', title: 'בתרגום' },
  fileContent: { icon: 'file', label: 'תוכן קובץ', title: 'בתוכן קובץ' },
};

export const FILE_ICONS: Record<string, string> = {
  image: 'image',
  video: 'image',
  gif: 'image',
  audio: 'mic',
  voice: 'mic',
};
