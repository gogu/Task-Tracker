import React from 'react';
import { Coffee } from 'lucide-react';
import { TaskItem } from '../../../types';
import { formatHours } from '../../../utils/date';
import { LastCheckInSummary } from '../../pomodoro/RestFlowPanel';

interface CheckInDonePanelProps {
  todayStr: string;
  selectedTask: TaskItem | null;
  lastCheckInResult: LastCheckInSummary | null;
  lastRecordedRest: { startTime: string; endTime: string; durationMinutes: number } | null;
  restSessionId?: string;
  onStartCheckInFlow: () => void;
  onAppendToday: (task: TaskItem) => void;
  onOpenRestDial: (info: {
    taskId: string;
    taskTitle: string;
    date: string;
    sessionId?: string;
  }) => void;
  onInspectTask: (task: TaskItem) => void;
  onOpenLedger: () => void;
  onReturnToHub: () => void;
}

export const CheckInDonePanel: React.FC<CheckInDonePanelProps> = ({
  todayStr,
  selectedTask,
  lastCheckInResult,
  lastRecordedRest,
  restSessionId,
  onStartCheckInFlow,
  onAppendToday,
  onOpenRestDial,
  onInspectTask,
  onOpenLedger,
  onReturnToHub,
}) => {
  return (
    <div className="space-y-5">
      <div className="p-6 rounded-2xl guild-card border-2 border-emerald-500/50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-amber-50">
            《{lastCheckInResult?.taskTitle}》
          </span>
          <span className="px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold guild-stamp-slam">
            {lastCheckInResult?.wasCompleted ? '🏆 CLEARED!' : '✅ 今日已盖章入账'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-stone-600 dark:text-amber-200/80">
          <span>日期: {lastCheckInResult?.date}</span>
          <span>
            投入时长: {lastCheckInResult?.hours ? formatHours(lastCheckInResult.hours) : '未填写'}
          </span>
          <span className="text-rose-600 dark:text-rose-300 font-bold">
            看板娘默契度 +{lastCheckInResult?.wasCompleted ? 5 : 2}
          </span>
        </div>
        {lastRecordedRest && (
          <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-2 flex-wrap">
            <Coffee className="w-4 h-4 shrink-0" />
            <span>
              事后休息已记入任务档案：{lastRecordedRest.startTime} ~ {lastRecordedRest.endTime}
              （共 {lastRecordedRest.durationMinutes} 分钟）
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onStartCheckInFlow}
          className="guild-choice-btn p-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm sm:text-base text-left cursor-pointer"
        >
          📝 继续汇报其他委托
        </button>
        {selectedTask && (
          <button
            type="button"
            onClick={() => onAppendToday(selectedTask)}
            className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
          >
            ➕ 为《{selectedTask.title}》追加今日记录
          </button>
        )}
        {selectedTask && lastCheckInResult?.date === todayStr && (
          <button
            type="button"
            onClick={() =>
              onOpenRestDial({
                taskId: selectedTask.id,
                taskTitle: selectedTask.title,
                date: todayStr,
                sessionId: restSessionId,
              })
            }
            className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
          >
            ☕ 开启事后休息表盘
          </button>
        )}
        {selectedTask && (
          <button
            type="button"
            onClick={() => onInspectTask(selectedTask)}
            className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
          >
            📜 查看该委托卷宗
          </button>
        )}
        <button
          type="button"
          onClick={onOpenLedger}
          className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
        >
          📖 打开委托账本
        </button>
        <button
          type="button"
          onClick={onReturnToHub}
          className="guild-choice-btn p-4 rounded-2xl guild-card border font-bold text-sm sm:text-base text-left cursor-pointer"
        >
          🏠 返回接待大厅中央
        </button>
      </div>
    </div>
  );
};
