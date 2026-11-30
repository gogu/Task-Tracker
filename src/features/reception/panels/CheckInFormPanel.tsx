import React from 'react';
import { ChevronLeft, ChevronRight, ScrollText, Send, Trash2 } from 'lucide-react';
import { TaskItem } from '../../../types';
import { addDays, formatHours, getWeekdayChinese } from '../../../utils/date';
import { getQuestCategoryBadge } from '../../../utils/guildNpc';
import { extractLogWorkIntervals } from '../../../utils/timeDistribution';
import { useTaskData } from '../../../context/TaskDataContext';
import { CheckInCoreFields } from '../../forms/CheckInFormFields';
import { ParsedCheckInSubmission, useCheckInForm } from '../../forms/useCheckInForm';

interface CheckInFormPanelProps {
  task: TaskItem;
  todayStr: string;
  yesterdayStr: string;
  checkInDate: string;
  onChangeDate: (date: string) => void;
  preferredMode: 'append' | 'replace' | null;
  activeInProgressTasks: TaskItem[];
  onSwitchTask: (task: TaskItem, date: string) => void;
  onOpenRestDial: (info: {
    taskId: string;
    taskTitle: string;
    date: string;
    sessionId?: string;
  }) => void;
  onSubmitParsed: (date: string, parsed: ParsedCheckInSubmission) => void;
  onDeleteLog: (logId: string, date: string) => void;
  onCancel: () => void;
}

export const CheckInFormPanel: React.FC<CheckInFormPanelProps> = ({
  task,
  todayStr,
  yesterdayStr,
  checkInDate,
  onChangeDate,
  preferredMode,
  activeInProgressTasks,
  onSwitchTask,
  onOpenRestDial,
  onSubmitParsed,
  onDeleteLog,
  onCancel,
}) => {
  const { getLog, getLogsForTask, getTaskTotalHours, deleteWorkSession } = useTaskData();

  const form = useCheckInForm({
    task,
    active: true,
    initialDate: checkInDate,
    todayStr,
    preferredMode,
  });

  const handleDateChange = (nextDate: string) => {
    form.setSelectedDate(nextDate);
    onChangeDate(nextDate);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = form.parseSubmission();
    if (!parsed) return;
    onSubmitParsed(form.selectedDate, parsed);
  };

  const existingDayLog = getLog(task.id, form.selectedDate);
  const taskLogs = getLogsForTask(task.id);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Quick In-Progress Switcher Strip */}
      {activeInProgressTasks.length > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-bold text-amber-900/75 dark:text-amber-300/80 mr-1">
            切换攻略中委托:
          </span>
          {activeInProgressTasks.slice(0, 6).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSwitchTask(t, form.selectedDate)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                t.id === task.id
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-white/75 dark:bg-black/25 text-stone-700 dark:text-stone-300 border-amber-800/20 hover:border-amber-500'
              }`}
            >
              {getQuestCategoryBadge(t.tags).icon} {t.title}
            </button>
          ))}
        </div>
      )}

      {/* Quest Summary & Date Selector */}
      <div className="p-4 rounded-2xl guild-card border flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-amber-50 truncate">
            {getQuestCategoryBadge(task.tags).icon} 《{task.title}》
          </div>
          <div className="text-xs sm:text-sm text-stone-600 dark:text-amber-200/80 mt-0.5">
            累计投入 {formatHours(getTaskTotalHours(task.id, form.selectedDate))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleDateChange(addDays(form.selectedDate, -1))}
            className="p-2 rounded-lg bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-stone-800 dark:text-amber-100 cursor-pointer"
            title="前一天"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={form.selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="px-3 py-1.5 text-sm sm:text-base font-mono bg-white dark:bg-[#1a140f] border border-amber-800/30 dark:border-amber-600/40 rounded-lg text-stone-900 dark:text-amber-50 focus:outline-none focus:border-amber-500"
            required
          />
          <button
            type="button"
            onClick={() => handleDateChange(addDays(form.selectedDate, 1))}
            className="p-2 rounded-lg bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/20 text-stone-800 dark:text-amber-100 cursor-pointer"
            title="后一天"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300 px-1">
            {getWeekdayChinese(form.selectedDate)}
            {form.selectedDate === todayStr
              ? ' · 今天'
              : form.selectedDate === yesterdayStr
                ? ' · 昨天'
                : ''}
          </span>
          {form.selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => handleDateChange(todayStr)}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-500/20 text-amber-900 dark:text-amber-200 hover:bg-amber-500/30 cursor-pointer"
            >
              回今天
            </button>
          )}
        </div>
      </div>

      {/* Existing Day Sessions List & Append/Replace Switcher */}
      {existingDayLog &&
        (() => {
          const daySessions = extractLogWorkIntervals(existingDayLog);
          const hasSessionsList = daySessions.length > 0;
          return (
            <div className="p-4 rounded-2xl guild-subpanel border border-amber-500/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
                  <ScrollText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>
                    {form.selectedDate} 已登记{' '}
                    {hasSessionsList ? `${daySessions.length} 笔记录` : '1 笔汇总'}
                    {existingDayLog.hours ? `（当日合计 ${formatHours(existingDayLog.hours)}）` : ''}
                  </span>
                </div>
                <div className="inline-flex items-center p-0.5 rounded-xl bg-amber-900/10 dark:bg-black/35 border border-amber-800/20 text-xs">
                  <button
                    type="button"
                    onClick={() => form.applyModeToForm('append', existingDayLog, task.status)}
                    className={`px-3 py-1.5 rounded-lg font-extrabold transition-colors cursor-pointer ${
                      form.mode === 'append'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-stone-700 dark:text-stone-300 hover:text-amber-900'
                    }`}
                  >
                    ➕ 追加新记录
                  </button>
                  <button
                    type="button"
                    onClick={() => form.applyModeToForm('replace', existingDayLog, task.status)}
                    className={`px-3 py-1.5 rounded-lg font-extrabold transition-colors cursor-pointer ${
                      form.mode === 'replace'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-stone-700 dark:text-stone-300 hover:text-amber-900'
                    }`}
                  >
                    ✏️ 修改当日汇总
                  </button>
                </div>
              </div>

              {hasSessionsList && (
                <div className="space-y-1.5">
                  {daySessions.map((iv, idx) => (
                    <div
                      key={iv.id}
                      className="px-3 py-2 rounded-xl bg-white/75 dark:bg-black/25 border border-amber-800/15 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-extrabold text-amber-800 dark:text-amber-300">
                            #{idx + 1} {idx > 0 ? '(追加)' : ''}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              iv.isBackfill
                                ? 'text-amber-700 dark:text-amber-200'
                                : 'text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {iv.isBackfill ? '🏷️ 补标（不计时段）' : `🕒 ${iv.startTime}-${iv.endTime}`}
                          </span>
                          <span className="font-mono font-bold text-blue-700 dark:text-blue-300">
                            {iv.hours > 0 ? formatHours(iv.hours) : '0.0h'}
                          </span>
                          {iv.restSessions.map((rs) => (
                            <span
                              key={rs.id}
                              className="font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                            >
                              ☕ 休 {rs.startTime}-{rs.endTime} ({rs.durationMinutes}m)
                            </span>
                          ))}
                        </div>
                        {iv.note && (
                          <div className="text-stone-600 dark:text-stone-300 truncate">
                            {iv.note}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {form.selectedDate === todayStr && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenRestDial({
                                taskId: task.id,
                                taskTitle: task.title,
                                date: form.selectedDate,
                                sessionId: iv.id,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] cursor-pointer"
                            title="为该笔记录打开休息表盘"
                          >
                            ☕ 记休息
                          </button>
                        )}
                        {!iv.isEstimated && (
                          <button
                            type="button"
                            onClick={() => deleteWorkSession(task.id, form.selectedDate, iv.id)}
                            className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                            title="删除该笔记录"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {form.mode === 'append'
                  ? '当前为「追加模式」：下方填写的时长、备注与休息时间将作为全新一笔记录叠加到当天，不会覆盖已有记录。'
                  : '当前为「修改汇总模式」：提交将覆写当日顶层汇总；如需补充一笔独立时间与备注请切换回「追加新记录」。'}
              </p>
            </div>
          );
        })()}

      {/* 3 Large Progress Type Cards */}
      <div className="space-y-2">
        <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-amber-200">
          今日推进类型
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                key: 'progress',
                icon: '⚔️',
                label: '实质推进',
                desc: '主线推进、阅读或游玩进展',
              },
              {
                key: 'rest',
                icon: '☕',
                label: '营地休整',
                desc: '今天稍作整备保持连击',
              },
              {
                key: 'completed',
                icon: '🏆',
                label: '通关达成',
                desc: '完结全篇并加盖 CLEARED 金印',
              },
            ] as const
          ).map((item) => {
            const active = form.progressType === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  form.setProgressType(item.key);
                  if (item.key === 'completed') form.setMarkAsCompleted(true);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? item.key === 'completed'
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                      : item.key === 'rest'
                        ? 'bg-amber-600 text-white border-amber-400 shadow-md'
                        : 'bg-blue-600 text-white border-blue-400 shadow-md'
                    : 'guild-card text-stone-800 dark:text-amber-100 hover:border-amber-500'
                }`}
              >
                <div className="text-sm sm:text-base font-extrabold flex items-center gap-1.5">
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                <div
                  className={`text-xs mt-1 ${
                    active ? 'text-white/90' : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {item.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <CheckInCoreFields
        variant="guild"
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
          if (checked) form.setProgressType('completed');
        }}
      />

      {/* Footer Action Row */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {existingDayLog && (
          <button
            type="button"
            onClick={() => onDeleteLog(existingDayLog.id, form.selectedDate)}
            className="mr-auto px-3.5 py-2 rounded-xl bg-rose-100 dark:bg-rose-950/70 hover:bg-rose-200 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-500/40 text-xs sm:text-sm font-bold cursor-pointer"
          >
            清空当日记录
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 text-stone-700 dark:text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
        >
          取消
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm sm:text-base font-extrabold flex items-center gap-2 shadow-md cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>
            {existingDayLog && form.mode === 'append' ? '追加记录并盖章入账' : '盖章确认入账'}
          </span>
        </button>
      </div>

      {/* Recent Logs Preview */}
      {taskLogs.length > 0 && (
        <div className="p-4 rounded-2xl guild-subpanel border space-y-2">
          <div className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
            该委托最近记录（点击可切换至该日编辑）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {taskLogs.slice(0, 4).map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => handleDateChange(log.date)}
                className={`px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  log.date === form.selectedDate
                    ? 'bg-amber-500/20 border-amber-500 font-bold'
                    : 'bg-white/70 dark:bg-black/25 border-amber-800/15 hover:border-amber-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono">{log.date}</span>
                  <span>{log.hours ? formatHours(log.hours) : '-'}</span>
                </div>
                {log.note && (
                  <div className="text-stone-600 dark:text-stone-300 truncate mt-0.5">
                    {log.note}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
};
