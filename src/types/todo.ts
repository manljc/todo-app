export interface TodoItem {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  dueDate: string;
  /** HH:mm 또는 종일일 경우 빈 문자열 "" */
  dueTime: string;
  notes: string;
  completed: boolean;
  /** ISO 8601 timestamp */
  createdAt: string;
  /** ISO 8601 timestamp | null */
  completedAt: string | null;
}

export type StorageMode = 'server' | 'browser';

export interface SyncStatus {
  mode: StorageMode;
  synced: boolean;
  locked: boolean;
  excelPath: string;
  fileName?: string;
  fileConnected?: boolean;
  lastSyncedAt: string | null;
  error?: string;
}

export interface TodosResponse {
  todos: TodoItem[];
  sync: SyncStatus;
}

export interface CreateTodoPayload {
  title: string;
  dueDate: string;
  dueTime: string;
  notes?: string;
}

export interface UpdateTodoPayload {
  title?: string;
  dueDate?: string;
  dueTime?: string;
  notes?: string;
  completed?: boolean;
}

export type ScheduleCategory = 'overdue' | 'today' | 'upcoming' | 'completed';

export type FilterTab = 'all' | 'active' | 'today' | 'upcoming' | 'completed';

export type SortOption = 'dueAsc' | 'dueDesc' | 'createdDesc';
