import { useCallback, useEffect, useRef, useState } from 'react';
import { DailyLog, ProgressType, TaskItem } from '../../types';
import { useTaskData } from '../../context/TaskDataContext';

export interface ParsedCheckInSubmission {
  effectiveType: ProgressType;
  validHours: number | undefined;
  validRest: number | undefined;
  isCompleted: boolean;
  submitMode: 'append' | 'replace';
  trimmedNote: string;
  isBackfill: boolean;
  shouldOfferRest: boolean;
  existingLog: DailyLog | undefined;
}

interface UseCheckInFormOptions {
  task: TaskItem | null;
  active: boolean;
  initialDate: string;
  todayStr: string;
  preferredMode?: 'append' | 'replace' | null;
}

export function useCheckInForm({
  task,
  active,
  initialDate,
  todayStr,
  preferredMode = null,
}: UseCheckInFormOptions) {
  const { getLog } = useTaskData();

  const [selectedDate, setSelectedDate] = useState<string>(initialDate || todayStr);
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [progressType, setProgressType] = useState<ProgressType>('progress');
  const [hours, setHours] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [restMinutes, setRestMinutes] = useState<string>('');
  const [isBackfill, setIsBackfill] = useState<boolean>(false);
  const [markAsCompleted, setMarkAsCompleted] = useState<boolean>(false);

  const lastInitKeyRef = useRef<string>('');
  const preferredModeRef = useRef<'append' | 'replace' | null>(preferredMode);
  preferredModeRef.current = preferredMode;

  useEffect(() => {
    lastInitKeyRef.current = '';
    setSelectedDate(initialDate || todayStr);
  }, [initialDate, task, active, todayStr]);

  const applyModeToForm = useCallback(
    (
      targetMode: 'append' | 'replace',
      existing: DailyLog | undefined,
      taskStatus?: string
    ) => {
      setMode(targetMode);
      setRestMinutes('');
      if (existing && targetMode === 'replace') {
        setProgressType(existing.progressType);
        setNote(existing.note || '');
        setHours(
          typeof existing.hours === 'number' && !isNaN(existing.hours)
            ? String(existing.hours)
            : ''
        );
        setIsBackfill(
          Boolean(
            existing.isBackfill ||
              (existing.workSessions?.length === 1 && existing.workSessions[0].isBackfill)
          )
        );
        setMarkAsCompleted(existing.progressType === 'completed' || taskStatus === 'done');
      } else {
        setProgressType('progress');
        setNote('');
        setHours('');
        setIsBackfill(false);
        setMarkAsCompleted(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!active || !task || !selectedDate) {
      lastInitKeyRef.current = '';
      return;
    }
    const initKey = `${task.id}:${selectedDate}`;
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;

    const existing = getLog(task.id, selectedDate);
    const pref = preferredModeRef.current;
    preferredModeRef.current = null;
    const defaultMode: 'append' | 'replace' = existing
      ? pref ?? (selectedDate === todayStr ? 'append' : 'replace')
      : 'replace';
    applyModeToForm(defaultMode, existing, task.status);
  }, [active, task, selectedDate, todayStr, getLog, applyModeToForm]);

  const forceLoad = useCallback(
    (targetTask: TaskItem, date: string, targetMode: 'append' | 'replace') => {
      lastInitKeyRef.current = `${targetTask.id}:${date}`;
      setSelectedDate(date);
      const existing = getLog(targetTask.id, date);
      applyModeToForm(targetMode, existing, targetTask.status);
    },
    [getLog, applyModeToForm]
  );

  const parseSubmission = useCallback((): ParsedCheckInSubmission | null => {
    if (!task) return null;
    const effectiveType: ProgressType = markAsCompleted ? 'completed' : progressType;
    const parsedHours = hours.trim() !== '' ? parseFloat(hours) : undefined;
    const validHours =
      parsedHours !== undefined && !isNaN(parsedHours) ? parsedHours : undefined;
    const parsedRest = restMinutes.trim() !== '' ? parseInt(restMinutes, 10) : undefined;
    const validRest =
      parsedRest !== undefined && !isNaN(parsedRest) && parsedRest > 0
        ? parsedRest
        : undefined;
    const isCompleted = markAsCompleted || effectiveType === 'completed';
    const existingLog = getLog(task.id, selectedDate);
    const submitMode: 'append' | 'replace' = existingLog ? mode : 'replace';
    const shouldOfferRest =
      selectedDate === todayStr &&
      !isBackfill &&
      effectiveType !== 'rest' &&
      validHours !== undefined &&
      validHours > 0.3 &&
      !validRest;

    return {
      effectiveType,
      validHours,
      validRest,
      isCompleted,
      submitMode,
      trimmedNote: note.trim(),
      isBackfill,
      shouldOfferRest,
      existingLog,
    };
  }, [
    task,
    markAsCompleted,
    progressType,
    hours,
    restMinutes,
    getLog,
    selectedDate,
    mode,
    todayStr,
    isBackfill,
    note,
  ]);

  return {
    selectedDate,
    setSelectedDate,
    mode,
    setMode,
    progressType,
    setProgressType,
    hours,
    setHours,
    note,
    setNote,
    restMinutes,
    setRestMinutes,
    isBackfill,
    setIsBackfill,
    markAsCompleted,
    setMarkAsCompleted,
    applyModeToForm,
    forceLoad,
    parseSubmission,
  };
}
