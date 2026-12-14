export const rqTip = (st: string, what?: string) =>
  st === 'requestable' ? 'בקש ' + (what || 'קובץ') : 'לא ניתן לבקש את קובץ זה';
