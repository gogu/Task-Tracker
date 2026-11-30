import React, { useEffect, useRef } from 'react';
import { X, Trash2, Bookmark, Clock } from 'lucide-react';
import { useTaskData } from '../context/TaskDataContext';
import { useTaskUi } from '../context/TaskUiContext';
import { useFeedback } from '../context/FeedbackContext';
import { formatHours } from '../utils/date';
import { useTaskForm } from '../features/forms/useTaskForm';
import { TaskFormFields } from '../features/forms/TaskFormFields';

export const TaskModal: React.FC = () => {
  const { addTask, updateTask, deleteTask, allTags, getTaskTotalHours } = useTaskData();
  const { taskModalData, closeTaskModal } = useTaskUi();
  const { requestConfirm, confirmDialogState, showToast } = useFeedback();
  const { isOpen, task, defaultStatus } = taskModalData;

  const titleInputRef = useRef<HTMLInputElement>(null);
  const isSubmittingRef = useRef(false);

  const form = useTaskForm({ task, defaultStatus, active: isOpen });

  useEffect(() => {
    isSubmittingRef.current = false;
  }, [task, defaultStatus, isOpen]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const payload = form.buildPayload();
    if (!payload) {
      titleInputRef.current?.focus();
      return;
    }
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    if (task) {
      updateTask(task.id, payload);
    } else {
      addTask(payload);
    }
    closeTaskModal();
  };

  const handleSubmitRef = useRef(handleSubmit);
  handleSubmitRef.current = handleSubmit;

  useEffect(() => {
    if (!isOpen) return;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (confirmDialogState?.isOpen) return;
      if (e.defaultPrevented) return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmitRef.current();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [isOpen, confirmDialogState?.isOpen]);

  if (!isOpen) return null;

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      handleSubmit();
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    const confirmed = await requestConfirm({
      title: '删除任务',
      message: `确定要删除任务「${task.title}」及其所有时序打卡记录吗？删除后可通过「撤销」恢复。`,
      confirmText: '确认删除',
      cancelText: '取消',
      variant: 'danger',
    });
    if (confirmed) {
      deleteTask(task.id);
      closeTaskModal();
      showToast(`已删除任务「${task.title}」`, 'info', true);
    }
  };

  return (
    <div className="guild-modal-overlay guild-anim-backdrop z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="w-full max-w-lg guild-modal-shell guild-anim-modal rounded-2xl shadow-2xl overflow-hidden overflow-x-hidden max-h-full overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
          {/* Modal Header */}
          <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-amber-800/20 dark:border-amber-700/30 flex items-center justify-between guild-modal-header">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100 font-bold text-base">
                <Bookmark className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <span>{task ? '编辑任务条目' : '新建跟踪任务'}</span>
              </div>
              {task && getTaskTotalHours(task.id) > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/60">
                  <Clock className="w-3 h-3 text-blue-500" />
                  <span>累计 {formatHours(getTaskTotalHours(task.id))}</span>
                </span>
              )}
            </div>
            <button
              onClick={closeTaskModal}
              className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            onKeyDown={handleFormKeyDown}
            className="p-4 sm:p-6 space-y-3.5 sm:space-y-5"
          >
            <TaskFormFields
              variant="modal"
              title={form.title}
              onTitleChange={form.setTitle}
              titleInputRef={titleInputRef}
              status={form.status}
              onStatusChange={form.setStatus}
              tags={form.tags}
              newTagInput={form.newTagInput}
              onNewTagInputChange={form.setNewTagInput}
              allTags={allTags}
              onAddTag={form.addTag}
              onRemoveTag={form.removeTag}
              onReorderTag={form.reorderTag}
            />

            {task && (
              <div className="pt-2 text-xs text-zinc-400 dark:text-zinc-500 space-y-1">
                <div className="flex justify-between">
                  <span>首次推进日期：</span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-300">
                    {task.startDate || '未开始'}
                  </span>
                </div>
                {task.completedDate && (
                  <div className="flex justify-between">
                    <span>归档完成日期：</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">
                      {task.completedDate}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              {task ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  删除任务
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeTaskModal}
                  className="px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  title="按 Ctrl + Enter 快速提交"
                  className="px-5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  {task ? '保存更改' : '确认创建'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
  );
};
