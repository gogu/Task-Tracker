import React, { ReactNode, useMemo } from 'react';
import { FeedbackProvider, useFeedback } from './FeedbackContext';
import { TaskDataProvider, useTaskData } from './TaskDataContext';
import { TaskUiProvider, useTaskUi } from './TaskUiContext';
import { SyncProvider, useSync } from './SyncContext';

export type {
  SyncChoiceResult,
  ChoiceResult,
  ConfirmDialogOptions,
  ChoiceDialogOptions,
  SyncChoiceDialogOptions,
  ConfirmDialogState,
} from './FeedbackContext';

export { useFeedback } from './FeedbackContext';
export { useTaskData } from './TaskDataContext';
export { useTaskUi } from './TaskUiContext';
export { useSync } from './SyncContext';

export const TaskProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <FeedbackProvider>
      <TaskDataProvider>
        <TaskUiProvider>
          <SyncProvider>{children}</SyncProvider>
        </TaskUiProvider>
      </TaskDataProvider>
    </FeedbackProvider>
  );
};

/**
 * Backward-compatible facade combining all 4 fine-grained contexts.
 * Prefer `useTaskData`, `useTaskUi`, `useFeedback`, or `useSync` in components
 * to avoid unnecessary re-renders on unrelated state updates.
 */
export const useTaskContext = () => {
  const feedback = useFeedback();
  const data = useTaskData();
  const ui = useTaskUi();
  const sync = useSync();

  return useMemo(
    () => ({
      ...data,
      ...ui,
      ...feedback,
      ...sync,
    }),
    [data, ui, feedback, sync]
  );
};
