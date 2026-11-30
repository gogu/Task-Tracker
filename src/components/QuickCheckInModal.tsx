import React, { useEffect, useRef } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
} from 'lucide-react';
import { useTaskData } from '../context/TaskDataContext';
import { useTaskUi } from '../context/TaskUiContext';
import { useFeedback } from '../context/FeedbackContext';
import { ProgressType, PROGRESS_TYPE_CONFIG } from '../types';
import {
  getTodayString,
  addDays,
  getWeekdayChinese,
  diffInDays,
  formatHours,
} from '../utils/date';
import { extractLogWorkIntervals } from '../utils/timeDistribution';
import { useCheckInForm } from '../features/forms/useCheckInForm';
import { CheckInCoreFields } from '../features/forms/CheckInFormFields';

export const QuickCheckInModal: React.FC = () => {
  const { addOrUpdateLog, deleteWorkSession, deleteLog, getLog, getTaskTotalHours } = useTaskData();
  const { checkInModalTask, checkInModalDate, closeCheckInModal, setPendingRestPrompt } =
    useTaskUi();
  const { showToast } = useFeedback();

  const task = checkInModalTask;
  const todayStr = getTodayString();
  const initialDate = checkInModalDate || todayStr;
  const isSubmittingRef = useRef(false);

  const form = useCheckInForm({
    task,
    active: Boolean(task),
    initialDate,
    todayStr,
  });

  useEffect(() => {
    isSubmittingRef.current = false;
  }, [task, form.selectedDate]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!task) return;
    if (isSubmittingRef.current) return;

    const parsed = form.parseSubmission();
    if (!parsed) return;
    isSubmittingRef.current = true;

    const savedLog = addOrUpdateLog({
      taskId: task.id,
      date: form.selectedDate,
      progressType: parsed.effectiveType,
      hours: parsed.validHours,
      note: parsed.trimmedNote,
      isBackfill: parsed.isBackfill,
      markTaskAsCompleted: parsed.isCompleted,
      mode: parsed.submitMode,
      restMinutes: parsed.validRest,
    });

    const latestSession = savedLog.workSessions?.[savedLog.workSessions.length - 1];

    showToast(
      parsed.existingLog
        ? parsed.submitMode === 'append'
          ? `已为「${task.title}」${form.selectedDate} 追加一条新记录`
          : `已更新「${task.title}」${form.selectedDate} 的打卡详情`
        : `已为「${task.title}」添加 ${form.selectedDate} 打卡记录`,
      'success',
      true
    );

    if (parsed.shouldOfferRest && parsed.validHours !== undefined) {
      setPendingRestPrompt({
        taskId: task.id,
        taskTitle: task.title,
        date: form.selectedDate,
        hours: parsed.validHours,
        wasCompleted: parsed.isCompleted,
        sessionId: latestSession?.id,
      });
    }

    closeCheckInModal();
  };

  const handleSubmitRef = useRef(handleSubmit);
  handleSubmitRef.current = handleSubmit;

  useEffect(() => {
    if (!task) return;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmitRef.current();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [task]);

  if (!task) return null;

  const currentLog = form.selectedDate ? getLog(task.id, form.selectedDate) : undefined;
  const existingLogId = currentLog?.id ?? null;

  // Relative day description
  const dayDiff = diffInDays(form.selectedDate, todayStr);
  let relativeDayLabel = '';
  if (dayDiff === 0) relativeDayLabel = '今天';
  else if (dayDiff === 1) relativeDayLabel = '昨天';
  else if (dayDiff === 2) relativeDayLabel = '前天';
  else if (dayDiff > 2) relativeDayLabel = `${dayDiff} 天前`;
  else if (dayDiff === -1) relativeDayLabel = '明天';
  else relativeDayLabel = `${Math.abs(dayDiff)} 天后`;

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      handleSubmit();
    }
  };

  const handleDelete = () => {
    if (existingLogId) {
      deleteLog(existingLogId);
      showToast(`已清空 ${form.selectedDate} 的打卡记录`, 'info', true);
      closeCheckInModal();
    }
  };

  return (
    <div className="guild-modal-overlay guild-anim-backdrop z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="w-full max-w-lg guild-modal-shell guild-anim-modal rounded-2xl shadow-2xl overflow-hidden overflow-x-hidden flex flex-col max-h-full"
        onClick={(e) => e.stopPropagation()}
      >
          {/* Header */}
          <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-amber-800/20 dark:border-amber-700/30 flex items-start justify-between guild-modal-header shrink-0">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>甘特方格 · {currentLog ? '详情与修改' : '录入打卡'}</span>
                </span>
                {currentLog ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    已记录
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                    待打卡
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-base font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                {task.title}
              </h3>
              <div className="flex items-center gap-1.5 mt-1">
                {task.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={closeCheckInModal}
              className="p-1.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body with scroll */}
          <form
            onSubmit={handleSubmit}
            onKeyDown={handleFormKeyDown}
            className="p-3.5 sm:p-5 space-y-3 sm:space-y-4 overflow-y-auto flex-1"
          >
            {/* Date Navigator Bar */}
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>当前方格日期</span>
                </span>
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-900/60">
                  {form.selectedDate} · {getWeekdayChinese(form.selectedDate)} ({relativeDayLabel})
                </span>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => form.setSelectedDate(addDays(form.selectedDate, -1))}
                  className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  title="查看上一天"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">前一天</span>
                </button>

                <div className="relative flex-1">
                  <input
                    type="date"
                    value={form.selectedDate}
                    onChange={(e) => form.setSelectedDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-medium bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-center"
                    required
                  />
                </div>

                <button
                  type="button"
                  onClick={() => form.setSelectedDate(addDays(form.selectedDate, 1))}
                  className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  title="查看后一天"
                >
                  <span className="hidden sm:inline">后一天</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                {form.selectedDate !== todayStr && (
                  <button
                    type="button"
                    onClick={() => form.setSelectedDate(todayStr)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors cursor-pointer border border-blue-200 dark:border-blue-900/60"
                  >
                    回到今天
                  </button>
                )}
              </div>
            </div>

            {/* Current Log Overview Card */}
            {currentLog ? (
              <div className="p-3.5 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-500" />
                    <span>该日已登记记录</span>
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-white/80 dark:bg-zinc-900 border border-blue-200/70 dark:border-blue-800/60 text-[11px]">
                    <button
                      type="button"
                      onClick={() => form.applyModeToForm('append', currentLog, task.status)}
                      className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                        form.mode === 'append'
                          ? 'bg-amber-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-300 hover:text-amber-600'
                      }`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>追加新记录</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => form.applyModeToForm('replace', currentLog, task.status)}
                      className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer ${
                        form.mode === 'replace'
                          ? 'bg-amber-600 text-white'
                          : 'text-zinc-600 dark:text-zinc-300 hover:text-amber-600'
                      }`}
                    >
                      修改当日汇总
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      PROGRESS_TYPE_CONFIG[currentLog.progressType].lightBg
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        PROGRESS_TYPE_CONFIG[currentLog.progressType].dotBg
                      }`}
                    />
                    <span>{PROGRESS_TYPE_CONFIG[currentLog.progressType].label}</span>
                  </span>
                  {typeof currentLog.hours === 'number' && currentLog.hours > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-300 font-semibold bg-sky-50 dark:bg-sky-950/60 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800">
                      <Clock className="w-3.5 h-3.5 text-sky-500" />
                      <span>当日合计 {formatHours(currentLog.hours)}</span>
                    </span>
                  )}
                  {getTaskTotalHours(task.id, form.selectedDate) > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400 font-medium bg-zinc-100 dark:bg-zinc-800/80 px-2 py-1 rounded-lg">
                      <span>
                        截至该日累计: {formatHours(getTaskTotalHours(task.id, form.selectedDate))}
                      </span>
                    </span>
                  )}
                </div>

                {(() => {
                  const daySessions = extractLogWorkIntervals(currentLog);
                  if (daySessions.length === 0) {
                    return currentLog.note ? (
                      <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed break-words">
                        <span className="font-medium text-zinc-500 dark:text-zinc-400 mr-1.5">
                          打卡备注:
                        </span>
                        {currentLog.note}
                      </div>
                    ) : (
                      <div className="text-[11px] text-zinc-400 italic">
                        暂无文字备注，可在下方追加或修改
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-1.5">
                      {daySessions.map((iv, sIdx) => (
                        <div
                          key={iv.id}
                          className="px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/60 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                                #{sIdx + 1}
                              </span>
                              <span
                                className={`font-mono ${
                                  iv.isBackfill
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-sky-700 dark:text-sky-300'
                                }`}
                              >
                                {iv.isBackfill
                                  ? '🏷️ 补标（不计时段）'
                                  : `${iv.startTime}-${iv.endTime}`}
                              </span>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-300">
                                {formatHours(iv.hours)}
                              </span>
                              {iv.restSessions.map((rs) => (
                                <span
                                  key={rs.id}
                                  className="font-mono px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                                >
                                  ☕ 休{rs.durationMinutes}m
                                </span>
                              ))}
                            </div>
                            {iv.note && (
                              <div className="text-zinc-600 dark:text-zinc-300 truncate">
                                {iv.note}
                              </div>
                            )}
                          </div>
                          {!iv.isEstimated && (
                            <button
                              type="button"
                              onClick={() => deleteWorkSession(task.id, form.selectedDate, iv.id)}
                              className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                              title="删除该条分段记录"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-zinc-50/60 dark:bg-zinc-800/30 border border-dashed border-zinc-200 dark:border-zinc-800 text-center py-3.5">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  当前日期暂无推进打卡记录，直接在下方选择状态并保存即可点亮甘特图。
                </p>
              </div>
            )}

            {/* Progress Type options */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                {currentLog
                  ? form.mode === 'append'
                    ? '选择本次追加记录状态'
                    : '修改当日汇总状态'
                  : '选择打卡状态'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['progress', 'rest', 'completed'] as ProgressType[]).map((type) => {
                  const cfg = PROGRESS_TYPE_CONFIG[type];
                  const isSelected = form.progressType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        form.setProgressType(type);
                        if (type === 'completed') {
                          form.setMarkAsCompleted(true);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                        isSelected
                          ? `${cfg.lightBg} ring-2 ring-blue-500/30 shadow-xs font-medium`
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-800/40 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`w-2.5 h-2.5 rounded-full ${cfg.dotBg}`} />
                        <span className="text-xs font-semibold">{cfg.label}</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                        {type === 'progress' && '实质推进投入'}
                        {type === 'rest' && '暂停或休息'}
                        {type === 'completed' && '通关/完结归档'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <CheckInCoreFields
              variant="modal"
              hours={form.hours}
              onHoursChange={form.setHours}
              restMinutes={form.restMinutes}
              onRestMinutesChange={form.setRestMinutes}
              isBackfill={form.isBackfill}
              onBackfillChange={form.setIsBackfill}
              note={form.note}
              onNoteChange={form.setNote}
              markAsCompleted={form.markAsCompleted}
              isCompletedType={form.progressType === 'completed'}
              onMarkAsCompletedChange={(checked) => {
                form.setMarkAsCompleted(checked);
                if (checked && form.progressType !== 'completed') {
                  form.setProgressType('completed');
                }
              }}
              taskCumulativeLabel={
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  截至该日累计：
                  <span className="font-semibold text-blue-600 dark:text-blue-400 ml-1">
                    {formatHours(getTaskTotalHours(task.id, form.selectedDate))}
                  </span>
                </span>
              }
            />

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
              {existingLogId ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer border border-rose-200/70 dark:border-rose-900/60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>清空该日方格记录</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeCheckInModal}
                  className="px-3.5 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  title="按 Ctrl + Enter 快速提交"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 active:scale-[0.98] rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {existingLogId ? (form.mode === 'append' ? '追加记录' : '保存修改') : '保存打卡'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
  );
};
