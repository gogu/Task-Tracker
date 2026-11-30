import { describe, it, expect } from 'vitest';
import { addMonths, getGanttDateWindow, getMonthRange, getWeekRange } from '../date';

describe('date utils', () => {
  it('clamps month-end dates in addMonths including leap years', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 2)).toBe('2027-02-15');
  });

  it('computes Monday-Sunday week range and full month range', () => {
    // 2026-11-30 is Monday
    const week = getWeekRange('2026-12-03');
    expect(week.startDate).toBe('2026-11-30');
    expect(week.endDate).toBe('2026-12-06');
    expect(week.dates).toHaveLength(7);

    const month = getMonthRange('2024-02-10');
    expect(month.startDate).toBe('2024-02-01');
    expect(month.endDate).toBe('2024-02-29');
    expect(month.dates).toHaveLength(29);
  });

  it('computes getGanttDateWindow for week (mobile/desktop), month, and capped all', () => {
    const mobileWeek = getGanttDateWindow('week', null, null, '2026-11-30', true);
    expect(mobileWeek.dates).toHaveLength(7);
    expect(mobileWeek.startDate).toBe('2026-11-25');
    expect(mobileWeek.endDate).toBe('2026-12-01');

    const desktopWeek = getGanttDateWindow('week', null, null, '2026-11-30', false);
    expect(desktopWeek.dates).toHaveLength(10);

    const monthWin = getGanttDateWindow('month', null, null, '2026-11-30', false);
    expect(monthWin.dates).toHaveLength(21);

    const allCapped = getGanttDateWindow('all', '2025-01-01', '2026-12-15', '2026-11-30', false);
    expect(allCapped.dates).toHaveLength(35);
    expect(allCapped.startDate).toBe('2026-11-03');
    expect(allCapped.endDate).toBe('2026-12-07');
  });
});
