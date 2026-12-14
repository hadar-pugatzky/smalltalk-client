export type MenuItem = {
  icon?: string;
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  sep?: boolean;
  onClick?: () => void;
};

export type ContextMenuState = { x: number; y: number; items: MenuItem[]; head?: string; };
