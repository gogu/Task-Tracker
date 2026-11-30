import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export type SyncChoiceResult = 'confirm' | 'alt' | 'secondary_alt' | 'cancel';
export type ChoiceResult = 'confirm' | 'alt' | 'cancel';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'primary' | 'danger';
}

export interface ChoiceDialogOptions {
  title: string;
  message: string;
  confirmText: string;
  altText: string;
  cancelText: string;
}

export interface SyncChoiceDialogOptions extends ChoiceDialogOptions {
  secondaryAltText?: string;
}

export interface ConfirmDialogState extends ConfirmDialogOptions {
  isOpen: boolean;
  /** When set, extra action buttons are rendered and Enter no longer confirms (only Esc/cancel is a safe default). */
  altText?: string;
  secondaryAltText?: string;
  onConfirm: () => void;
  onAlt?: () => void;
  onSecondaryAlt?: () => void;
  onCancel: () => void;
}

export interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
  allowUndo?: boolean;
}

interface FeedbackContextType {
  confirmDialogState: ConfirmDialogState | null;
  requestConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  requestChoice: (options: ChoiceDialogOptions) => Promise<ChoiceResult>;
  requestSyncChoice: (options: SyncChoiceDialogOptions) => Promise<SyncChoiceResult>;
  toast: ToastState | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info', allowUndo?: boolean) => void;
  hideToast: () => void;
}

const FeedbackContext = createContext<FeedbackContextType | undefined>(undefined);

export const FeedbackProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [confirmDialogState, setConfirmDialogState] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const requestConfirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmDialogState({
        ...options,
        isOpen: true,
        onConfirm: () => {
          setConfirmDialogState(null);
          resolve(true);
        },
        onCancel: () => {
          setConfirmDialogState(null);
          resolve(false);
        },
      });
    });
  }, []);

  const requestChoice = useCallback((options: ChoiceDialogOptions): Promise<ChoiceResult> => {
    return new Promise<ChoiceResult>((resolve) => {
      setConfirmDialogState({
        ...options,
        isOpen: true,
        variant: 'primary',
        onConfirm: () => {
          setConfirmDialogState(null);
          resolve('confirm');
        },
        onAlt: () => {
          setConfirmDialogState(null);
          resolve('alt');
        },
        onCancel: () => {
          setConfirmDialogState(null);
          resolve('cancel');
        },
      });
    });
  }, []);

  const requestSyncChoice = useCallback(
    (options: SyncChoiceDialogOptions): Promise<SyncChoiceResult> => {
      return new Promise<SyncChoiceResult>((resolve) => {
        setConfirmDialogState({
          ...options,
          isOpen: true,
          variant: 'primary',
          onConfirm: () => {
            setConfirmDialogState(null);
            resolve('confirm');
          },
          onAlt: () => {
            setConfirmDialogState(null);
            resolve('alt');
          },
          onSecondaryAlt: options.secondaryAltText
            ? () => {
                setConfirmDialogState(null);
                resolve('secondary_alt');
              }
            : undefined,
          onCancel: () => {
            setConfirmDialogState(null);
            resolve('cancel');
          },
        });
      });
    },
    []
  );

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info', allowUndo: boolean = false) => {
      setToast({ message, type, allowUndo });
    },
    []
  );

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  const value = useMemo<FeedbackContextType>(
    () => ({
      confirmDialogState,
      requestConfirm,
      requestChoice,
      requestSyncChoice,
      toast,
      showToast,
      hideToast,
    }),
    [confirmDialogState, requestConfirm, requestChoice, requestSyncChoice, toast, showToast, hideToast]
  );

  return <FeedbackContext.Provider value={value}>{children}</FeedbackContext.Provider>;
};

export const useFeedback = (): FeedbackContextType => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback must be used within a FeedbackProvider');
  }
  return ctx;
};
