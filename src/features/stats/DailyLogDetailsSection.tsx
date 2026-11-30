import React from 'react';
import { ArrowUpRight, Clock, Edit3, FileText } from 'lucide-react';
import {
  PROGRESS_TYPE_CONFIG,
  StatsPeriod,
  TASK_STATUS_CONFIG,
  TaskItem,
} from '../../types';
import { formatHours, getWeekdayChinese } from '../../utils/date';
import { extractLogWorkIntervals } from '../../utils/timeDistribution';
import { ActiveDateDetail } from './statsSelectors';

interface DailyLogDetailsSectionProps {
  period: StatsPeriod;
  activeDateDetail: ActiveDateDetail;
  onSwitchToDayView: (date: string) => void;
  onOpenCheckInModal: (task: TaskItem, date: string) => void;
}

export const DailyLogDetailsSection: React.FC<DailyLogDetailsSectionProps> = ({
  period,
  activeDateDetail,
  onSwitchToDayView,
  onOpenCheckInModal,
}) => {
  return (
    <div className="guild-card border p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>
              {activeDateDetail.date} ({getWeekdayChinese(activeDateDetail.date)}) 当日打卡时间明细
            </span>
          </h3>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-300/70 dark:border-amber-800">
            当日记录时间: {formatHours(activeDateDetail.dayTotalHours)}
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-800">
            当日达成占比: {activeDateDetail.dayCompletedRatio.toFixed(1)}%
          </span>
        </div>

        {period !== 'day' && (
          <button
            type="button"
            onClick={() => onSwitchToDayView(activeDateDetail.date)}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer self-start sm:self-auto"
          >
            <span>切换至该日独立视图</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {activeDateDetail.items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeDateDetail.items.map(({ log, task, hours }) => {
            const progressCfg = PROGRESS_TYPE_CONFIG[log.progressType];
            const statusCfg = TASK_STATUS_CONFIG[task.status];
            const daySharePct =
              activeDateDetail.dayTotalHours > 0
                ? (hours / activeDateDetail.dayTotalHours) * 100
                : 0;
            const workIntervals = extractLogWorkIntervals(log);
            const restList = log.restSessions || [];

            return (
              <div
                key={log.id}
                onClick={() => onOpenCheckInModal(task, log.date)}
                className="group p-3.5 rounded-xl border border-amber-800/20 dark:border-amber-700/30 hover:border-amber-500 dark:hover:border-amber-400 bg-white/60 dark:bg-black/20 hover:bg-white dark:hover:bg-black/35 transition-all cursor-pointer flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${progressCfg.lightBg}`}
                    >
                      {progressCfg.label}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${statusCfg.badgeBg}`}>
                      {statusCfg.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <h4 className="text-sm font-bold text-stone-900 dark:text-amber-50 truncate group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                      {task.title}
                    </h4>
                  </div>

                  {workIntervals.length > 1 ? (
                    <div className="space-y-1.5 pt-0.5">
                      {workIntervals.map((iv, sIdx) => (
                        <div
                          key={iv.id}
                          className="p-2 rounded-lg bg-amber-900/5 dark:bg-black/30 border border-amber-800/10 dark:border-amber-700/20 space-y-0.5 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                              #{sIdx + 1}
                            </span>
                            <span
                              className={`font-mono ${
                                iv.isBackfill
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {iv.isBackfill ? '🏷️ 补标（不计时段）' : `🕒 ${iv.startTime}-${iv.endTime}`}
                            </span>
                            <span className="font-mono font-bold text-stone-800 dark:text-amber-100">
                              {formatHours(iv.hours)}
                            </span>
                            {iv.restSessions.map((rs) => (
                              <span
                                key={rs.id}
                                className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              >
                                ☕ 休 {rs.durationMinutes}m
                              </span>
                            ))}
                          </div>
                          {iv.note && (
                            <p className="text-stone-600 dark:text-stone-300 truncate">{iv.note}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {log.note ? (
                        <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-2 bg-amber-900/5 dark:bg-black/30 p-2 rounded-lg border border-amber-800/10 dark:border-amber-700/20">
                          {log.note}
                        </p>
                      ) : (
                        <p className="text-xs text-stone-400 italic">无备注说明</p>
                      )}

                      {(workIntervals.length > 0 || restList.length > 0) && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {workIntervals.map((iv) => (
                            <span
                              key={iv.id}
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                iv.isBackfill
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20'
                              }`}
                            >
                              {iv.isBackfill ? '🏷️ 补标（不计时段）' : `🕒 ${iv.startTime}-${iv.endTime}`}
                            </span>
                          ))}
                          {restList.map((rs) => (
                            <span
                              key={rs.id}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                            >
                              ☕ 休 {rs.startTime}-{rs.endTime} ({rs.durationMinutes}m)
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="pt-2 border-t border-amber-800/15 dark:border-amber-700/25 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span className="font-bold text-stone-800 dark:text-amber-50">
                      {formatHours(hours)}
                    </span>
                    {hours > 0 && (
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        (占当日 {daySharePct.toFixed(1)}%)
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                    <Edit3 className="w-3 h-3" />
                    编辑打卡
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-8 text-center text-xs text-stone-400 dark:text-stone-500">
          {activeDateDetail.date} 当日暂无打卡记录
        </div>
      )}
    </div>
  );
};
