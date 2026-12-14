/* where a chat-list search hit landed — plain text gets no badge; anything else is labelled */
export const MM_ATT: Record<string, string[]> = {
  audio: ['music', 'שם קובץ שמע'],
  image: ['image', 'שם תמונה'],
  video: ['video', 'שם וידאו'],
  pdf: ['pdf', 'שם קובץ'],
  doc: ['doc', 'שם קובץ'],
  sheet: ['sheet', 'שם קובץ'],
  slides: ['slides', 'שם קובץ'],
};
