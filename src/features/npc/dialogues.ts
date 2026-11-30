import { TaskItem } from '../../types';
import { formatHours } from '../../utils/date';
import { NpcExpression } from './presets';
import { GuildRankInfo, StaleTaskInfo } from './rankAndStale';

export type TimePeriodKey =
  | 'early_morning'
  | 'morning'
  | 'noon'
  | 'afternoon'
  | 'evening'
  | 'late_night';

export interface TimePeriodInfo {
  key: TimePeriodKey;
  label: string;
  icon: string;
  clockText: string;
}

export function getTimePeriodInfo(now: Date = new Date()): TimePeriodInfo {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const totalMinutes = hours * 60 + minutes;
  const clockText = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  if (totalMinutes >= 300 && totalMinutes < 540) {
    // 05:00 - 08:59
    return { key: 'early_morning', label: '清晨柜台', icon: '🌅', clockText };
  }
  if (totalMinutes >= 540 && totalMinutes < 690) {
    // 09:00 - 11:29
    return { key: 'morning', label: '上午营业', icon: '☀️', clockText };
  }
  if (totalMinutes >= 690 && totalMinutes < 840) {
    // 11:30 - 13:59
    return { key: 'noon', label: '午间小憩', icon: '🍵', clockText };
  }
  if (totalMinutes >= 840 && totalMinutes < 1080) {
    // 14:00 - 17:59
    return { key: 'afternoon', label: '午后营业', icon: '🌤️', clockText };
  }
  if (totalMinutes >= 1080 && totalMinutes < 1350) {
    // 18:00 - 22:29
    return { key: 'evening', label: '夜间灯火', icon: '🏮', clockText };
  }
  // 22:30 - 04:59
  return { key: 'late_night', label: '深夜值守', icon: '🌙', clockText };
}

export function getTimeGreeting(
  stats: GuildRankInfo,
  now: Date = new Date()
): {
  periodKey: TimePeriodKey;
  periodLabel: string;
  periodIcon: string;
  clockText: string;
  greeting: string;
  expression: NpcExpression;
} {
  const period = getTimePeriodInfo(now);

  switch (period.key) {
    case 'early_morning':
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: stats.todayCheckedCount > 0 ? 'happy' : 'normal',
        greeting:
          stats.todayCheckedCount > 0
            ? `早安，冒险者大人！清晨就完成了 ${stats.todayCheckedCount} 项委托汇报，今天也是元气满满的开局呢！`
            : `早安，冒险者大人！清晨的委托柜台已经准备就绪，今天打算先攻略哪一项呢？`,
      };
    case 'morning':
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: stats.todayCheckedCount > 0 ? 'happy' : 'normal',
        greeting:
          stats.todayCheckedCount > 0
            ? `上午好！今天已经完成了 ${stats.todayCheckedCount} 项委托打卡，继续稳步推进手头的 ${stats.inProgressCount} 项冒险吧~`
            : `上午好！公会大厅日头正暖，目前有 ${stats.inProgressCount} 项委托正在攻略中，准备先推进哪一份呢？`,
      };
    case 'noon':
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: 'normal',
        greeting:
          stats.todayCheckedCount > 0
            ? `午安！上午已经拿下 ${stats.todayCheckedCount} 项推进啦，喝杯热茶小憩一下，下午继续加油吧~`
            : `午安！忙里偷闲来公会坐坐吧~ 目前手头有 ${stats.inProgressCount} 项攻略中的委托，饭后要来汇报进度吗？`,
      };
    case 'afternoon':
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: stats.todayCheckedCount > 0 ? 'happy' : 'normal',
        greeting:
          stats.todayCheckedCount > 0
            ? `下午好！今天已经汇报推进 ${stats.todayCheckedCount} 项委托了，午后茶香正浓，继续保持这个好节奏吧！`
            : `下午好！现在是午后营业时段，目前共有 ${stats.inProgressCount} 项正在攻略的委托，今天有新的推进成果要登记吗？`,
      };
    case 'evening':
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: stats.todayCheckedCount > 0 ? 'happy' : 'thinking',
        greeting:
          stats.todayCheckedCount > 0
            ? `晚上好！今日已累计达成 ${stats.todayCheckedCount} 次汇报，真是充实的一天呢！趁着夜灯还要继续登记吗？`
            : `晚上好，忙碌了一天辛苦啦！趁着夜间灯火，把今天的游历进展记录到委托账本里吧~`,
      };
    case 'late_night':
    default:
      return {
        periodKey: period.key,
        periodLabel: period.label,
        periodIcon: period.icon,
        clockText: period.clockText,
        expression: 'sleepy',
        greeting: `呼啊…已经是 ${period.clockText} 的深夜值守时段啦，冒险者大人！虽然柜台随时为你亮着灯，但汇报完也别忘了早点休息哦~`,
      };
  }
}

export function getRandomChatter(
  stats: GuildRankInfo,
  tasks: TaskItem[],
  staleList: StaleTaskInfo[],
  now: Date = new Date()
): { text: string; expression: NpcExpression } {
  const period = getTimePeriodInfo(now);
  const periodChatterMap: Record<TimePeriodKey, { text: string; expression: NpcExpression }> = {
    early_morning: {
      text: `现在是 ${period.clockText}，清晨刚擦拭完柜台，阳光洒在账本上的感觉真让人清醒呢~`,
      expression: 'normal',
    },
    morning: {
      text: `上午时段思维最清明啦，适合攻略需要专注力的新章节，或者整理一下「攻略中」的委托队列！`,
      expression: 'happy',
    },
    noon: {
      text: `午间时段稍微放慢脚步也好~ 记得超过 0.3 小时的专注打卡后，还可以开启表盘小憩几分钟哦！`,
      expression: 'normal',
    },
    afternoon: {
      text: `午后 ${period.clockText} 的公会最适合泡一壶茶慢慢推进度了，累了的话就告诉我开启营地茶歇计时吧~`,
      expression: 'happy',
    },
    evening: {
      text: `夜晚灯火已点亮，正是回顾今日收获的好时候，哪怕只推进半小时也值得在账本上记上一笔呢！`,
      expression: 'thinking',
    },
    late_night: {
      text: `已经到 ${period.clockText} 啦…熬夜开荒虽然刺激，也要注意护眼和休息呀，打完这一段就去睡好不好？`,
      expression: 'sleepy',
    },
  };

  const pool: Array<{ text: string; expression: NpcExpression }> = [
    periodChatterMap[period.key],
    {
      text: `只要每天推进一点点，哪怕只有 0.5h，积少成多也能达成「${stats.rankTitle}」以上的传说成就哦！`,
      expression: 'happy',
    },
    {
      text: `翻了翻总账本，你已经累计投入了 ${formatHours(stats.totalHours)}，成功达成了 ${stats.completedCount} 份委托呢，好厉害！`,
      expression: 'cheer',
    },
    {
      text: `如果「待接取」里囤了太多想玩的坑不知道选哪个，尽管用「帮我抽一个坑填」交给命运决定吧~`,
      expression: 'thinking',
    },
    {
      text: `悄悄告诉你：打开「委托账本」后，把委托卡片直接拖到顶部的状态书签上，就能立刻改派状态哦！`,
      expression: 'normal',
    },
  ];

  if (stats.streakDays >= 2) {
    pool.push({
      text: `哇！你已经保持连续 ${stats.streakDays} 天都有推进记录了，公会大厅的火把都跟着越烧越旺啦！`,
      expression: 'cheer',
    });
  }

  if (staleList.length > 0) {
    const first = staleList[0];
    pool.push({
      text: `那个…《${first.task.title}》已经 ${first.daysSinceLastActive} 天没收到新汇报了，今天有空推一推吗？`,
      expression: 'sleepy',
    });
  }

  if (tasks.length === 0) {
    return {
      text: `账本目前还是空白的呢！点击「登记新委托」，让我们把第一个想攻略的游戏、书籍或目标写上去吧！`,
      expression: 'happy',
    };
  }

  return pool[Math.floor(Math.random() * pool.length)];
}
