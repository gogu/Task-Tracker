import React from 'react';
import { TaskItem, TaskStatus } from '../../../types';
import { useTaskData } from '../../../context/TaskDataContext';
import { TaskFormFields } from '../../forms/TaskFormFields';
import { useTaskForm } from '../../forms/useTaskForm';

interface TaskFormPanelProps {
  isEdit: boolean;
  task?: TaskItem;
  defaultStatus: TaskStatus;
  onSubmitPayload: (payload: { title: string; status: TaskStatus; tags: string[] }) => void;
  onCancel: () => void;
}

export const TaskFormPanel: React.FC<TaskFormPanelProps> = ({
  isEdit,
  task,
  defaultStatus,
  onSubmitPayload,
  onCancel,
}) => {
  const { allTags } = useTaskData();
  const form = useTaskForm({
    task: isEdit ? task : undefined,
    defaultStatus,
    active: true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = form.buildPayload();
    if (!payload) return;
    onSubmitPayload(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <TaskFormFields
        variant="guild"
        title={form.title}
        onTitleChange={form.setTitle}
        status={form.status}
        onStatusChange={form.setStatus}
        tags={form.tags}
        newTagInput={form.newTagInput}
        onNewTagInputChange={form.setNewTagInput}
        allTags={allTags}
        onAddTag={form.addTag}
        onRemoveTag={form.removeTag}
      />

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 text-stone-700 dark:text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
        >
          取消返回
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm sm:text-base font-extrabold cursor-pointer shadow-md"
        >
          {isEdit ? '💾 保存档案修改' : '✨ 盖章立项'}
        </button>
      </div>
    </form>
  );
};
