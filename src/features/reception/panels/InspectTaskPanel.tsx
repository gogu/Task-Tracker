import React, { useMemo } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import { TaskItem, TaskStatus } from '../../../types';
import { formatHours, getRelativeTimeString } from '../../../utils/date';
import { getQuestCategoryBadge, RPG_STATUS_META } from '../../../utils/guildNpc';
import {
  computeTaskTimeAndRestProfile,
  extractLogWorkIntervals,
  formatRestDuration,
} from '../../../utils/timeDistribution';
import { useTaskData } from '../../../context/TaskDataContext';
import { useTaskUi } from '../../../context/TaskUiContext';
import { LEDGER_TABS } from '../types';

interface InspectTaskPanelProps {
  task: TaskItem;
  todayStr: string;
  onOpenCheckIn: (task: TaskItem, date: string, mode?: 'append' | 'replace') => void;
  onStartEditTask: (task: TaskItem) => void;
  onDeleteTask: () => void;
  onQuickMoveStatus: (task: TaskItem, targetStatus: TaskStatus) => void;
}

export const InspectTaskPanel: React.FC<InspectTaskPanelProps> = ({
  task,
  todayStr,
  onOpenCheckIn,
  onStartEditTask,
  onDeleteTask,
  onQuickMoveStatus,
}) => {
  const { getLog, getLogsForTask, getLatestLogForTask, getTaskTotalHours } = useTaskData();
  const { openTaskDetail } = useTaskUi();

  const taskLogs = getLogsForTask(task.id);
  const totalHours = getTaskTotalHours(task.id);
  const latestLog = getLatestLogForTask(task.id);
  const todayLog = getLog(task.id, todayStr);
  const cat = getQuestCategoryBadge(task.tags);

  const progressDays = useMemo(
    () =>
      taskLogs.filter((l) => l.progressType === 'progress' || l.progressType === 'completed')
        .length,
    [taskLogs]
  );

  const profile = useMemo(() => computeTaskTimeAndRestProfile(taskLogs), [taskLogs]);

  return (
    <div className="space-y-5">
      {/* Title & Tags Banner */}
      <div className="p-5 rounded-2xl guild-card border space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs px-2.5 py-1 rounded-lg border font-bold ${cat.ribbonClass}`}>
                {cat.icon} {cat.label}
              </span>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-900 dark:text-amber-200 font-bold">
                {RPG_STATUS_META[task.status].icon} {RPG_STATUS_META[task.status].rpgLabel}
              </span>
            </div>
            <h4 className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-amber-50 break-words">
              {task.title}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {task.tags.map((t) => (
                <span
                  key={t}
                  className="text-xs px-2 py-0.5 rounded-md bg-amber-900/10 dark:bg-white/10 text-stone-700 dark:text-stone-300"
                >
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {todayLog ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenCheckIn(task, todayStr, 'append')}
                  className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>追加今日记录</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCheckIn(task, todayStr, 'replace')}
                  className="px-3.5 py-2.5 rounded-xl guild-card border text-stone-800 dark:text-amber-100 hover:border-amber-500 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>修改汇总</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenCheckIn(task, todayStr)}
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>立即汇报进度</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3 KPI Stat Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl guild-card border">
          <div className="text-xs text-stone-500 dark:text-stone-400 font-semibold">
            累计投入时长
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-amber-700 dark:text-amber-300 mt-1">
            {formatHours(totalHours)}
          </div>
        </div>
        <div className="p-4 rounded-2xl guild-card border">
          <div className="text-xs text-stone-500 dark:text-stone-400 font-semibold">
            实质推进天数
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
            {progressDays} 天
          </div>
        </div>
        <div className="p-4 rounded-2xl guild-card border">
          <div className="text-xs text-stone-500 dark:text-stone-400 font-semibold">
            最近活跃时间
          </div>
          <div className="text-base sm:text-lg font-extrabold text-stone-800 dark:text-amber-100 mt-1.5">
            {latestLog ? getRelativeTimeString(latestLog.date) : '尚未打卡'}
          </div>
        </div>
      </div>

      {/* Frequent Time-of-Day & Post-Work Rest Summary */}
      <div className="p-4 rounded-2xl guild-card border grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>经常进行的时间段</span>
            {profile.peakWindowLabel && (
              <span className="ml-auto text-[11px] font-mono px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                常驻 {profile.peakWindowLabel}
              </span>
            )}
          </div>
          {profile.frequentPeriods.length > 0 ? (
            <div className="space-y-1.5">
              {profile.frequentPeriods.slice(0, 3).map((fp) => (
                <div key={fp.id} className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700 dark:text-amber-100">
                      {fp.icon} {fp.label} ({fp.rangeLabel})
                    </span>
                    <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                      {formatHours(fp.workHours)} · {fp.workSharePct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-amber-900/10 dark:bg-black/30 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${Math.max(6, fp.workSharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              暂未采集到带投入时长的活跃时段数据
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
            <Coffee className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>事后休息情况</span>
            {profile.totalRestCount > 0 && (
              <span className="ml-auto text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold">
                累计 {formatRestDuration(profile.totalRestMinutes)}
              </span>
            )}
          </div>
          {profile.totalRestCount > 0 ? (
            <div className="space-y-1.5">
              <div className="text-xs text-stone-600 dark:text-stone-300 flex flex-wrap gap-3">
                <span>
                  共休息{' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {profile.totalRestCount} 次
                  </strong>
                </span>
                <span>
                  平均每次 <strong>{profile.avgRestMinutes} 分钟</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.recentRestSessions.slice(0, 4).map((rs) => (
                  <span
                    key={rs.id}
                    className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-mono"
                  >
                    {rs.date.slice(5)} {rs.startTime}-{rs.endTime} ({rs.durationMinutes}m)
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              暂无事后休息记录（当日汇报超过 0.3h 时看板娘会自动询问是否开启休息计时）
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons & Status Transfer Cards */}
      <div className="p-4 rounded-2xl guild-card border space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openTaskDetail(task.id)}
            className="px-3.5 py-2 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/15 dark:hover:bg-white/15 text-stone-800 dark:text-amber-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>展开完整时间轴抽屉</span>
          </button>

          <button
            type="button"
            onClick={() => onStartEditTask(task)}
            className="px-3.5 py-2 rounded-xl bg-amber-900/10 dark:bg-white/10 hover:bg-amber-900/15 dark:hover:bg-white/15 text-stone-800 dark:text-amber-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>修改名称/标签</span>
          </button>

          <button
            type="button"
            onClick={onDeleteTask}
            className="px-3.5 py-2 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 hover:bg-rose-200/80 dark:hover:bg-rose-900/70 text-rose-800 dark:text-rose-200 border border-rose-300/70 dark:border-rose-600/40 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>销毁委托</span>
          </button>
        </div>

        <div className="pt-3 border-t border-amber-800/15 dark:border-white/10">
          <div className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-2 flex items-center gap-1.5">
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>快速调动委托状态</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LEDGER_TABS.map((st) => {
              const meta = RPG_STATUS_META[st];
              const isCurrent = task.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => onQuickMoveStatus(task, st)}
                  className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                    isCurrent
                      ? 'bg-amber-500/25 border-amber-600 text-amber-950 dark:text-amber-100 cursor-default'
                      : 'bg-white/60 dark:bg-black/25 border-amber-800/20 dark:border-white/15 text-stone-700 dark:text-stone-300 hover:border-amber-500 cursor-pointer'
                  }`}
                >
                  {meta.icon} {meta.rpgLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Check-in History */}
      <div className="p-4 rounded-2xl guild-card border space-y-3">
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>近期打卡记录（点击可补录或修改）</span>
          </h5>
        </div>
        {taskLogs.length === 0 ? (
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 py-2">
            暂无打卡记录，点击右上角「立即汇报进度」写下第一笔冒险日志吧！
          </p>
        ) : (
          <div className="space-y-2">
            {taskLogs.slice(0, 6).map((log) => {
              const intervals = extractLogWorkIntervals(log);
              const restList = log.restSessions || [];
              const hasMultiSessions = intervals.length > 1;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => onOpenCheckIn(task, log.date)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl guild-subpanel border hover:border-amber-500 flex items-start justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold flex-wrap">
                      <span className="font-mono">{log.date}</span>
                      <span className="text-amber-800 dark:text-amber-300">
                        {log.progressType === 'completed'
                          ? '🏆 通关达成'
                          : log.progressType === 'rest'
                            ? '☕ 营地休整'
                            : '⚔️ 实质推进'}
                      </span>
                      {hasMultiSessions && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 font-bold">
                          含 {intervals.length} 笔分段记录
                        </span>
                      )}
                      {!hasMultiSessions &&
                        intervals.map((iv) => (
                          <span
                            key={iv.id}
                            className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                              iv.isBackfill
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {iv.isBackfill ? '🏷️ 补标（不计时段）' : `🕒 ${iv.startTime}-${iv.endTime}`}
                          </span>
                        ))}
                      {!hasMultiSessions &&
                        restList.map((rs) => (
                          <span
                            key={rs.id}
                            className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          >
                            ☕ 休 {rs.startTime}-{rs.endTime} ({rs.durationMinutes}m)
                          </span>
                        ))}
                    </div>

                    {hasMultiSessions ? (
                      <div className="space-y-1 pl-2 border-l-2 border-amber-500/35">
                        {intervals.map((iv, sIdx) => (
                          <div
                            key={iv.id}
                            className="text-xs text-stone-700 dark:text-stone-200 flex items-center gap-1.5 flex-wrap"
                          >
                            <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                              #{sIdx + 1}
                            </span>
                            <span
                              className={`font-mono ${
                                iv.isBackfill
                                  ? 'text-amber-700 dark:text-amber-200'
                                  : 'text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {iv.isBackfill ? '🏷️ 补标（不计时段）' : `${iv.startTime}-${iv.endTime}`}
                            </span>
                            {iv.hours > 0 && (
                              <span className="font-mono font-bold text-blue-700 dark:text-blue-300">
                                ({formatHours(iv.hours)})
                              </span>
                            )}
                            {iv.restSessions.map((rs) => (
                              <span
                                key={rs.id}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              >
                                ☕ 休 {rs.durationMinutes}m
                              </span>
                            ))}
                            {iv.note && (
                              <span className="text-stone-600 dark:text-stone-300 truncate max-w-[260px]">
                                · {iv.note}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      log.note && (
                        <p className="text-xs text-stone-600 dark:text-stone-300 truncate">
                          {log.note}
                        </p>
                      )
                    )}
                  </div>
                  <span className="shrink-0 text-xs sm:text-sm font-mono font-bold text-blue-700 dark:text-blue-300">
                    {log.hours ? formatHours(log.hours) : '-'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
