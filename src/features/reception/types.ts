import { TaskStatus } from '../../types';

export type OverlayMode = 'none' | 'ledger' | 'gantt' | 'stats';

export type DialogueMode =
  | 'hub'
  | 'select_checkin_task'
  | 'inspect_task'
  | 'checkin_form'
  | 'pomodoro'
  | 'rest_prompt'
  | 'rest_dial'
  | 'rest_countdown'
  | 'checkin_done'
  | 'create_task'
  | 'edit_task'
  | 'random_pick'
  | 'stale_review'
  | 'sync_menu';

export const LEDGER_TABS: TaskStatus[] = ['in_progress', 'backlog', 'done', 'paused'];
