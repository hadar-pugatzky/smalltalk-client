import { Nick } from './nickname.util';

/** right-click on a person's name → the shell's name menu (nickname actions) */
export function stNameMenu(e: MouseEvent, id: string, extra?: any): boolean {
  if (!Nick.inGroup) {
    return false;
  }
  e.preventDefault();
  e.stopPropagation();
  const el = e.currentTarget as HTMLElement;
  window.dispatchEvent(
    new CustomEvent('st-namemenu', {
      detail: { id, x: e.clientX, y: e.clientY, rect: el.getBoundingClientRect(), extra },
    }),
  );
  return true;
}
export function stEditNick(id: string, el: Element): void {
  window.dispatchEvent(
    new CustomEvent('st-nickedit', { detail: { id, rect: el.getBoundingClientRect(), t: Date.now() } }),
  );
}
