import { createContext, useContext } from 'react';
import { toast as appToast } from '../../lib/toast';

export type ToastTone = 'success' | 'error' | 'info';

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastOptions = {
  tone?: ToastTone;
  description?: string;
  action?: ToastAction;
  /** Milliseconds before auto dismiss. Pass 0 to keep the toast until dismissed. */
  duration?: number;
};

export type ToastApi = {
  toast: (message: string, options?: ToastOptions) => string;
  success: (message: string, options?: Omit<ToastOptions, 'tone'>) => string;
  error: (message: string, options?: Omit<ToastOptions, 'tone'>) => string;
  dismiss: (id: string) => void;
};

const liveToast: ToastApi = {
  toast: (message, options) => String(appToast.info(message, { description: options?.description, duration: options?.duration })),
  success: (message, options) => String(appToast.success(message, { description: options?.description, duration: options?.duration })),
  error: (message, options) => String(appToast.error(message, { description: options?.description, duration: options?.duration })),
  dismiss: (id) => {
    appToast.dismiss(id);
  },
};

export const ToastContext = createContext<ToastApi>(liveToast);

export function useToast() {
  return useContext(ToastContext) ?? liveToast;
}
