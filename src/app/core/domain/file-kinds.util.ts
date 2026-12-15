/* attachment-kind presentation helpers (prototype core primitives) */
export const fileKindIcon = (k: string) =>
  (
    ({
      image: 'image',
      video: 'video',
      gif: 'image',
      pdf: 'pdf',
      audio: 'mic',
      doc: 'doc',
      xls: 'sheet',
      csv: 'sheet',
      ppt: 'slides',
      txt: 'txt',
      zip: 'zip',
      music: 'music',
    }) as any
  )[k] || 'file';
export const fileKindColor = (k: string) =>
  (
    ({
      image: '#5b8def',
      video: '#e06b5e',
      gif: '#3fb6c9',
      pdf: '#e0703a',
      audio: '#9b6cd6',
      doc: '#3b6fd4',
      xls: '#1f8f4e',
      csv: '#2e9e6a',
      ppt: '#d0572c',
      txt: '#667781',
      zip: '#8a6d3b',
      music: '#c45fb0',
    }) as any
  )[k] || '#667781';
export const fileKindLabel = (k: string) =>
  (
    ({
      image: 'תמונה',
      video: 'וידאו',
      gif: 'GIF',
      pdf: 'PDF',
      audio: 'הקלטה',
      doc: 'Word',
      xls: 'Excel',
      csv: 'CSV',
      ppt: 'PowerPoint',
      txt: 'טקסט',
      zip: 'ארכיון ZIP',
      music: 'שמע',
    }) as any
  )[k] || 'קובץ';
export const isMediaKind = (k: string) => k === 'image' || k === 'video' || k === 'gif';
export const stateLabel = (s: string) =>
  (({ present: 'קיים', requestable: 'ניתן לבקש', unavailable: 'לא זמין' }) as any)[s] || s;
export function dirOf(text: string): 'rtl' | 'ltr' {
  if (!text) {
    return 'rtl';
  }
  return /[A-Za-zЀ-ӿ]/.test(text[0]) && !/[֐-׿]/.test(text.slice(0, 3)) ? 'ltr' : 'rtl';
}
