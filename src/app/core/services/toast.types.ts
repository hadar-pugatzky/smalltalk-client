export type ToastAction = { label: string; onClick: () => void; };

export type Toast = { id: string; text: string; icon: string; action?: ToastAction; };
