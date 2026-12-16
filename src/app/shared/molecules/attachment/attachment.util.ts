export const requestTip = (state: string, what?: string) =>
  state === 'requestable' ? 'בקש ' + (what || 'קובץ') : 'לא ניתן לבקש את קובץ זה';
