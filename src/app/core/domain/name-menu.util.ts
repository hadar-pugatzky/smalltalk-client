import { Nickname } from './nickname.util';

/** right-click on a person's name → the shell's name menu (nickname actions) */
export function openNameMenu(event: MouseEvent, id: string, extra?: any): boolean {
  if (!Nickname.inGroup) {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  const element = event.currentTarget as HTMLElement;
  window.dispatchEvent(
    new CustomEvent('st-namemenu', {
      detail: { id, x: event.clientX, y: event.clientY, rect: element.getBoundingClientRect(), extra },
    }),
  );
  return true;
}
export function openNicknameEditor(id: string, element: Element): void {
  window.dispatchEvent(
    new CustomEvent('app-nickname-edit', { detail: { id, rect: element.getBoundingClientRect(), openedAt: Date.now() } }),
  );
}
