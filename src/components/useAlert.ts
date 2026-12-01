import { useCallback, useState } from 'react';

export type AlertType = 'success' | 'error' | 'warning' | 'info';

export type AlertOptions = {
  type?: AlertType;
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  /** false pour les actions critiques : il faut appuyer sur un bouton. */
  isDismissable?: boolean;
};

export type AlertState = AlertOptions & { visible: boolean };

const HIDDEN: AlertState = { visible: false, title: '' };

export function useAlert() {
  const [state, setState] = useState<AlertState>(HIDDEN);
  const show = useCallback((opts: AlertOptions) => setState({ ...opts, visible: true }), []);
  const close = useCallback(() => setState((s) => ({ ...s, visible: false })), []);
  return { state, show, close };
}
