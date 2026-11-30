import React from 'react';
import { Cloud, Download, FolderSync, Upload } from 'lucide-react';
import { useSync } from '../../../context/SyncContext';
import { useTaskUi } from '../../../context/TaskUiContext';
import { useTaskData } from '../../../context/TaskDataContext';

interface SyncMenuPanelProps {
  onTriggerImportFile: () => void;
}

export const SyncMenuPanel: React.FC<SyncMenuPanelProps> = ({ onTriggerImportFile }) => {
  const { user, syncStatus, localSync } = useSync();
  const { setDriveSyncModalOpen, setLocalSyncModalOpen } = useTaskUi();
  const { exportData } = useTaskData();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <button
        type="button"
        onClick={() => setDriveSyncModalOpen(true)}
        className="guild-choice-btn p-5 rounded-2xl guild-card border text-left flex items-start gap-3.5 cursor-pointer"
      >
        <div className="p-3 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 shrink-0">
          <Cloud className="w-6 h-6" />
        </div>
        <div>
          <div className="text-sm sm:text-base font-extrabold">GitHub Gist 云端同步</div>
          <div className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            {user
              ? syncStatus === 'conflict'
                ? '检测到云端与本地冲突，点击处理并合并'
                : '已连接 GitHub Gist，支持自动合并同步'
              : '配置 GitHub Token 实现多设备自动同步'}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => setLocalSyncModalOpen(true)}
        className="guild-choice-btn p-5 rounded-2xl guild-card border text-left flex items-start gap-3.5 cursor-pointer"
      >
        <div className="p-3 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
          <FolderSync className="w-6 h-6" />
        </div>
        <div>
          <div className="text-sm sm:text-base font-extrabold">本地目录实时同步</div>
          <div className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            {localSync.enabled
              ? '本地文件夹同步已启用，点击查看状态'
              : '选择本地文件夹实时写入 JSON 卷宗'}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={exportData}
        className="guild-choice-btn p-5 rounded-2xl guild-card border text-left flex items-start gap-3.5 cursor-pointer"
      >
        <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 shrink-0">
          <Download className="w-6 h-6" />
        </div>
        <div>
          <div className="text-sm sm:text-base font-extrabold">导出 JSON 备份</div>
          <div className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            立即下载完整任务与每日打卡日志备份文件
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={onTriggerImportFile}
        className="guild-choice-btn p-5 rounded-2xl guild-card border text-left flex items-start gap-3.5 cursor-pointer"
      >
        <div className="p-3 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-400 shrink-0">
          <Upload className="w-6 h-6" />
        </div>
        <div>
          <div className="text-sm sm:text-base font-extrabold">导入 JSON 备份</div>
          <div className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            从历史备份文件一键恢复公会委托与打卡记录
          </div>
        </div>
      </button>
    </div>
  );
};
