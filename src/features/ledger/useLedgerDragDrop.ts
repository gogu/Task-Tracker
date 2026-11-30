import React, { useRef, useState } from 'react';
import { TaskItem, TaskStatus } from '../../types';
import { useTaskData } from '../../context/TaskDataContext';

interface UseLedgerDragDropParams {
  onQuickMoveStatus: (task: TaskItem, targetStatus: TaskStatus) => void;
  onSelectTab: (tab: TaskStatus) => void;
}

export function useLedgerDragDrop({
  onQuickMoveStatus,
  onSelectTab,
}: UseLedgerDragDropParams) {
  const { tasks, reorderTasks } = useTaskData();

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [draggedTaskStatus, setDraggedTaskStatus] = useState<TaskStatus | null>(null);
  const [dragOverTab, setDragOverTab] = useState<TaskStatus | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after'>('after');
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const registerCardRef = (taskId: string, el: HTMLDivElement | null) => {
    if (el) cardRefs.current.set(taskId, el);
    else cardRefs.current.delete(taskId);
  };

  const handleCardDragStart = (e: React.DragEvent, task: TaskItem) => {
    e.dataTransfer.setData('text/plain', task.id);
    setDraggedTaskId(task.id);
    setDraggedTaskStatus(task.status);
    setTimeout(() => {
      const el = cardRefs.current.get(task.id);
      if (el) el.style.opacity = '0.4';
    }, 0);
  };

  const handleCardDragEnd = (taskId: string) => {
    const el = cardRefs.current.get(taskId);
    if (el) el.style.opacity = '';
    setDraggedTaskId(null);
    setDraggedTaskStatus(null);
    setDragOverTab(null);
    setDragOverCardId(null);
  };

  const handleCardDragOver = (e: React.DragEvent, cardId: string, cardStatus: TaskStatus) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedTaskStatus === cardStatus && draggedTaskId !== cardId) {
      const cardEl = cardRefs.current.get(cardId);
      if (cardEl) {
        const rect = cardEl.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        setDragOverCardId(cardId);
        setDropPosition(e.clientY < midY ? 'before' : 'after');
      }
    }
  };

  const handleCardDragLeave = (cardId: string) => {
    if (dragOverCardId === cardId) setDragOverCardId(null);
  };

  const handleCardDrop = (e: React.DragEvent, targetTask: TaskItem) => {
    e.preventDefault();
    e.stopPropagation();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (!taskId || taskId === targetTask.id) return;
    if (draggedTaskStatus === targetTask.status) {
      reorderTasks(taskId, targetTask.id, dropPosition);
    }
    setDraggedTaskId(null);
    setDraggedTaskStatus(null);
    setDragOverCardId(null);
    setDragOverTab(null);
  };

  const handleTabDrop = (e: React.DragEvent, targetTab: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== targetTab) {
      onQuickMoveStatus(task, targetTab);
      onSelectTab(targetTab);
    }
    setDraggedTaskId(null);
    setDraggedTaskStatus(null);
    setDragOverTab(null);
    setDragOverCardId(null);
  };

  return {
    draggedTaskStatus,
    dragOverTab,
    setDragOverTab,
    dragOverCardId,
    dropPosition,
    registerCardRef,
    handleCardDragStart,
    handleCardDragEnd,
    handleCardDragOver,
    handleCardDragLeave,
    handleCardDrop,
    handleTabDrop,
  };
}
