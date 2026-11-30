import { useCallback, useEffect, useState } from 'react';
import { TaskItem, TaskStatus } from '../../types';

export const COMMON_TAG_PRESETS = [
  '游戏',
  '书籍',
  '影视',
  '漫画',
  '音乐',
  'Steam',
  'PS5',
  'Switch',
  '微信读书',
  '实体书',
  '动画',
];

interface UseTaskFormOptions {
  task?: TaskItem;
  defaultStatus?: TaskStatus;
  active: boolean;
}

export function useTaskForm({ task, defaultStatus, active }: UseTaskFormOptions) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus || 'in_progress');
  const [tags, setTags] = useState<string[]>(['游戏']);
  const [newTagInput, setNewTagInput] = useState('');

  useEffect(() => {
    if (!active) return;
    if (task) {
      setTitle(task.title);
      setStatus(task.status);
      setTags(task.tags.length > 0 ? [...task.tags] : ['游戏']);
    } else {
      setTitle('');
      setStatus(defaultStatus || 'in_progress');
      setTags(['游戏']);
    }
    setNewTagInput('');
  }, [task, defaultStatus, active]);

  const addTag = useCallback((tagToAdd: string) => {
    const trimmed = tagToAdd.trim();
    if (trimmed) {
      setTags((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    }
    setNewTagInput('');
  }, []);

  const removeTag = useCallback((tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  }, []);

  const reorderTag = useCallback((fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setTags((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const buildPayload = useCallback(() => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return null;
    const finalTags = [...tags];
    const pendingTag = newTagInput.trim();
    if (pendingTag && !finalTags.includes(pendingTag)) {
      finalTags.push(pendingTag);
    }
    return {
      title: trimmedTitle,
      status,
      tags: finalTags.length > 0 ? finalTags : ['未分类'],
    };
  }, [title, status, tags, newTagInput]);

  return {
    title,
    setTitle,
    status,
    setStatus,
    tags,
    setTags,
    newTagInput,
    setNewTagInput,
    addTag,
    removeTag,
    reorderTag,
    buildPayload,
  };
}
