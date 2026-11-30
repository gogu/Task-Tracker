import React, { useMemo, useState } from 'react';
import { StatsPeriod, TaskItem } from '../types';
import { useTaskData } from '../context/TaskDataContext';
import { useTaskUi } from '../context/TaskUiContext';
import { addDays, addMonths, getTodayString } from '../utils/date';
import { computeHourlyDistribution } from '../utils/timeDistribution';
import {
  computeActiveDateDetail,
  computeDailySeries,
  computeDonutSlices,
  computePeriodMetrics,
  computePeriodWindow,
  computeTaskBreakdown,
  resolveActiveDetailDate,
  ShareDimension,
} from '../features/stats/statsSelectors';
import { StatsControlBar } from '../features/stats/StatsControlBar';
import { StatsKpiCards } from '../features/stats/StatsKpiCards';
import { TimeShareDonutSection } from '../features/stats/TimeShareDonutSection';
import { DailyBarChartSection } from '../features/stats/DailyBarChartSection';
import { HourlyDistributionSection } from '../features/stats/HourlyDistributionSection';
import { DailyLogDetailsSection } from '../features/stats/DailyLogDetailsSection';

export const StatsView: React.FC = () => {
  const { logs, getTaskTotalHours } = useTaskData();
  const {
    filteredTasks,
    selectedTag,
    setSelectedTag,
    searchQuery,
    setSearchQuery,
    openTaskDetail,
    openCheckInModal,
  } = useTaskUi();

  const todayStr = getTodayString();
  const [period, setPeriod] = useState<StatsPeriod>('day');
  const [pivotDate, setPivotDate] = useState<string>(todayStr);
  const [shareDimension, setShareDimension] = useState<ShareDimension>('task');
  const [selectedDrillDate, setSelectedDrillDate] = useState<string | null>(null);
  const [timeDistScope, setTimeDistScope] = useState<'period' | 'day'>('period');

  const periodWindow = useMemo(
    () => computePeriodWindow(period, pivotDate),
    [period, pivotDate]
  );

  const isCurrentPeriodToday = useMemo(() => {
    if (period === 'day') return pivotDate === todayStr;
    return todayStr >= periodWindow.startDate && todayStr <= periodWindow.endDate;
  }, [period, pivotDate, todayStr, periodWindow]);

  const handlePrev = () => {
    setSelectedDrillDate(null);
    if (period === 'day') setPivotDate((d) => addDays(d, -1));
    else if (period === 'week') setPivotDate((d) => addDays(d, -7));
    else setPivotDate((d) => addMonths(d, -1));
  };

  const handleNext = () => {
    setSelectedDrillDate(null);
    if (period === 'day') setPivotDate((d) => addDays(d, 1));
    else if (period === 'week') setPivotDate((d) => addDays(d, 7));
    else setPivotDate((d) => addMonths(d, 1));
  };

  const handleResetToday = () => {
    setSelectedDrillDate(null);
    setPivotDate(todayStr);
  };

  const taskMap = useMemo(() => {
    const map = new Map<string, TaskItem>();
    filteredTasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [filteredTasks]);

  const periodLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          taskMap.has(l.taskId) &&
          l.date >= periodWindow.startDate &&
          l.date <= periodWindow.endDate
      ),
    [logs, taskMap, periodWindow]
  );

  const metrics = useMemo(
    () =>
      computePeriodMetrics({
        periodLogs,
        taskMap,
        filteredTasks,
        periodWindow,
        period,
        pivotDate,
        allLogs: logs,
      }),
    [periodLogs, taskMap, filteredTasks, periodWindow, period, pivotDate, logs]
  );

  const taskBreakdown = useMemo(
    () => computeTaskBreakdown(periodLogs, taskMap, metrics.totalHours),
    [periodLogs, taskMap, metrics.totalHours]
  );

  const dailySeries = useMemo(
    () => computeDailySeries(periodWindow.dates, periodLogs, taskMap),
    [periodWindow.dates, periodLogs, taskMap]
  );

  const donutSlices = useMemo(
    () => computeDonutSlices(shareDimension, taskBreakdown, metrics),
    [shareDimension, taskBreakdown, metrics]
  );

  const activeDetailDate = useMemo(
    () =>
      resolveActiveDetailDate({
        period,
        pivotDate,
        selectedDrillDate,
        periodWindow,
        todayStr,
        dailySeries,
      }),
    [period, pivotDate, selectedDrillDate, periodWindow, todayStr, dailySeries]
  );

  const activeDateDetail = useMemo(
    () => computeActiveDateDetail(periodLogs, activeDetailDate, taskMap),
    [periodLogs, activeDetailDate, taskMap]
  );

  const effectiveTimeDistScope = period === 'day' ? 'day' : timeDistScope;
  const timeDistTargetLogs = useMemo(() => {
    if (effectiveTimeDistScope === 'day') {
      return periodLogs.filter((l) => l.date === activeDetailDate);
    }
    return periodLogs;
  }, [effectiveTimeDistScope, periodLogs, activeDetailDate]);

  const hourlyDistribution = useMemo(
    () => computeHourlyDistribution(timeDistTargetLogs),
    [timeDistTargetLogs]
  );

  const topTask = taskBreakdown[0] || null;

  return (
    <div className="space-y-4 pb-6 w-full min-w-0 overflow-x-hidden">
      <StatsControlBar
        period={period}
        pivotDate={pivotDate}
        selectedTag={selectedTag}
        searchQuery={searchQuery}
        isCurrentPeriodToday={isCurrentPeriodToday}
        onChangePeriod={(next) => {
          setPeriod(next);
          setSelectedDrillDate(null);
        }}
        onChangePivotDate={(next) => {
          setPivotDate(next);
          setSelectedDrillDate(null);
        }}
        onPrev={handlePrev}
        onNext={handleNext}
        onResetToday={handleResetToday}
        onClearFilters={() => {
          setSelectedTag(null);
          setSearchQuery('');
        }}
      />

      <StatsKpiCards
        period={period}
        metrics={metrics}
        topTask={topTask}
        taskBreakdownCount={taskBreakdown.length}
        onOpenTaskDetail={openTaskDetail}
      />

      <TimeShareDonutSection
        period={period}
        shareDimension={shareDimension}
        onChangeShareDimension={setShareDimension}
        donutSlices={donutSlices}
        metrics={metrics}
        taskBreakdown={taskBreakdown}
        activeDetailDate={activeDetailDate}
        getTaskTotalHours={getTaskTotalHours}
        onOpenTaskDetail={openTaskDetail}
        onOpenCheckInModal={openCheckInModal}
      />

      <DailyBarChartSection
        period={period}
        dailySeries={dailySeries}
        activeDetailDate={activeDetailDate}
        todayStr={todayStr}
        onToggleDrillDate={(date) =>
          setSelectedDrillDate((prev) => (prev === date ? null : date))
        }
      />

      <HourlyDistributionSection
        period={period}
        activeDetailDate={activeDetailDate}
        effectiveTimeDistScope={effectiveTimeDistScope}
        onChangeTimeDistScope={setTimeDistScope}
        hourlyDistribution={hourlyDistribution}
      />

      <DailyLogDetailsSection
        period={period}
        activeDateDetail={activeDateDetail}
        onSwitchToDayView={(date) => {
          setPeriod('day');
          setPivotDate(date);
          setSelectedDrillDate(null);
        }}
        onOpenCheckInModal={openCheckInModal}
      />
    </div>
  );
};
