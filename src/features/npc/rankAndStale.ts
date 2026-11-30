import { DailyLog, TaskItem } from '../../types';
import { diffInDays, getTodayString } from '../../utils/date';

export interface GuildRankInfo {
  level: number;
  exp: number;
  nextLevelExp: number;
  levelProgressPct: number;
  rankTitle: string;
  tierName: string;
  tierColorClass: string;
  totalHours: number;
  totalProgressDays: number;
  completedCount: number;
  inProgressCount: number;
  backlogCount: number;
  pausedCount: number;
  todayCheckedCount: number;
  streakDays: number;
}

export function calculateGuildRank(
  tasks: TaskItem[],
  logs: DailyLog[],
  todayStr: string = getTodayString()
): GuildRankInfo {
  let totalHours = 0;
  let totalProgressDays = 0;
  const activeDateSet = new Set<string>();
  const todayTaskIds = new Set<string>();

  logs.forEach((log) => {
    const h = typeof log.hours === 'number' && !isNaN(log.hours) ? log.hours : 0;
    totalHours += h;
    if (log.progressType === 'progress' || log.progressType === 'completed') {
      totalProgressDays += 1;
    }
    if (h > 0 || log.progressType !== 'rest') {
      activeDateSet.add(log.date);
    }
    if (log.date === todayStr) {
      todayTaskIds.add(log.taskId);
    }
  });

  const completedCount = tasks.filter((t) => t.status === 'done').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const backlogCount = tasks.filter((t) => t.status === 'backlog').length;
  const pausedCount = tasks.filter((t) => t.status === 'paused').length;

  // Calculate consecutive active days streak ending today or yesterday
  let streakDays = 0;
  const sortedDates = Array.from(activeDateSet).sort((a, b) => (a > b ? -1 : 1));
  if (sortedDates.length > 0) {
    const latest = sortedDates[0];
    const gapFromToday = diffInDays(latest, todayStr);
    if (gapFromToday <= 1 && gapFromToday >= 0) {
      streakDays = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const diff = diffInDays(sortedDates[i], sortedDates[i - 1]);
        if (diff === 1) {
          streakDays += 1;
        } else {
          break;
        }
      }
    }
  }

  const exp = Math.round(totalProgressDays * 15 + totalHours * 10 + completedCount * 100);
  const levelSize = 200;
  const level = Math.floor(exp / levelSize) + 1;
  const expInLevel = exp % levelSize;
  const levelProgressPct = Math.min(100, Math.round((expInLevel / levelSize) * 100));

  let rankTitle = '见习冒险者';
  let tierName = '黑铁阶';
  let tierColorClass = 'from-stone-400 to-stone-600 text-stone-100 border-stone-400/50';

  if (level >= 20) {
    rankTitle = '传说缔造者';
    tierName = '秘银传奇';
    tierColorClass = 'from-rose-500 via-amber-400 to-amber-600 text-amber-50 border-amber-300/70';
  } else if (level >= 12) {
    rankTitle = '王牌猎人';
    tierName = '白金阶';
    tierColorClass = 'from-cyan-400 to-blue-600 text-cyan-50 border-cyan-300/60';
  } else if (level >= 7) {
    rankTitle = '资深攻略者';
    tierName = '黄金阶';
    tierColorClass = 'from-amber-400 to-amber-600 text-amber-950 border-amber-300/80';
  } else if (level >= 3) {
    rankTitle = '正式冒险者';
    tierName = '白银阶';
    tierColorClass = 'from-slate-300 to-slate-500 text-slate-950 border-slate-200/70';
  }

  return {
    level,
    exp,
    nextLevelExp: level * levelSize,
    levelProgressPct,
    rankTitle,
    tierName,
    tierColorClass,
    totalHours: Math.round(totalHours * 10) / 10,
    totalProgressDays,
    completedCount,
    inProgressCount,
    backlogCount,
    pausedCount,
    todayCheckedCount: todayTaskIds.size,
    streakDays,
  };
}

export interface StaleTaskInfo {
  task: TaskItem;
  daysSinceLastActive: number;
  lastDateLabel: string;
}

export function getStaleInProgressTasks(
  tasks: TaskItem[],
  logs: DailyLog[],
  todayStr: string = getTodayString()
): StaleTaskInfo[] {
  const latestLogMap = new Map<string, string>();

  logs.forEach((l) => {
    const prev = latestLogMap.get(l.taskId);
    if (!prev || l.date > prev) {
      latestLogMap.set(l.taskId, l.date);
    }
  });

  const stale: StaleTaskInfo[] = [];

  tasks
    .filter((t) => t.status === 'in_progress')
    .forEach((task) => {
      const latestLogDate = latestLogMap.get(task.id);
      const refDate = latestLogDate || task.startDate || task.createdAt.slice(0, 10);
      const days = diffInDays(refDate, todayStr);
      if (days >= 3 && latestLogDate !== todayStr) {
        stale.push({
          task,
          daysSinceLastActive: days,
          lastDateLabel: latestLogDate ? `${days} 天前打卡` : `开坑 ${days} 天暂无记录`,
        });
      }
    });

  return stale.sort((a, b) => b.daysSinceLastActive - a.daysSinceLastActive);
}
