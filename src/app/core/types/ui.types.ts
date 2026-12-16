export type MenuItem = {
  icon?: string;
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  isSeparator?: boolean;
  onClick?: () => void;
};

export type ContextMenuState = { x: number; y: number; items: MenuItem[]; head?: string };

export type ToastAction = { label: string; onClick: () => void };

export type Toast = { id: string; text: string; icon: string; action?: ToastAction };
