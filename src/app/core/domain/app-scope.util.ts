/* ---------- multi-app scope: 'all' | 'none' | 'wm' | 'wm,tg' ---------- */
export const appList = (id: string | null | undefined): string[] | null =>
  !id || id === 'all' ? null : id === 'none' ? [] : String(id).split(',');
export const appHas = (id: string, appId: string): boolean => {
  const list = appList(id);
  return !list || list.includes(appId);
};
export const appMulti = (id: string): boolean => id === 'all' || String(id || '').includes(',');
