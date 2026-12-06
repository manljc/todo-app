import type {
  CreateTodoPayload,
  StorageMode,
  SyncStatus,
  TodoItem,
  TodosResponse,
  UpdateTodoPayload,
} from '../types/todo';
import {
  connectLocalExcelFile,
  disconnectLocalExcelFile,
  getConnectedExcelFileName,
  writeConnectedExcelFile,
} from '../utils/excelClient';

const LOCAL_STORAGE_KEY = 'todo-app:v1:todos';
const SERVER_PROBE_TIMEOUT_MS = 1500;

let activeMode: StorageMode = 'server';
let lastBrowserSyncAt: string | null = null;

function generateTodoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `todo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalTodos(): TodoItem[] {
  try {
    const storedJson = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!storedJson) return [];
    const parsed = JSON.parse(storedJson);
    return Array.isArray(parsed) ? (parsed as TodoItem[]) : [];
  } catch {
    return [];
  }
}

function writeLocalTodos(todos: TodoItem[]): void {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(todos));
}

function buildBrowserSyncStatus(overrides?: Partial<SyncStatus>): SyncStatus {
  const connectedFileName = getConnectedExcelFileName();
  return {
    mode: 'browser',
    synced: true,
    locked: false,
    excelPath: connectedFileName ?? '브라우저 저장소 (localStorage)',
    fileName: connectedFileName ?? undefined,
    fileConnected: Boolean(connectedFileName),
    lastSyncedAt: lastBrowserSyncAt,
    ...overrides,
  };
}

async function persistBrowserTodos(todos: TodoItem[]): Promise<TodosResponse> {
  writeLocalTodos(todos);
  const connectedFileName = getConnectedExcelFileName();
  if (connectedFileName) {
    const syncResult = await writeConnectedExcelFile(todos);
    if (syncResult.lastSyncedAt) lastBrowserSyncAt = syncResult.lastSyncedAt;
    return {
      todos,
      sync: buildBrowserSyncStatus({
        synced: !syncResult.error,
        locked: Boolean(syncResult.locked),
        fileConnected: syncResult.connected,
        fileName: syncResult.fileName,
        lastSyncedAt: lastBrowserSyncAt,
        error: syncResult.error,
      }),
    };
  }

  lastBrowserSyncAt = new Date().toISOString();
  return {
    todos,
    sync: buildBrowserSyncStatus(),
  };
}

function isJsonResponse(response: Response): boolean {
  const contentType = response.headers.get('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

async function parseServerResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `요청 실패 (${response.status})`;
    if (isJsonResponse(response)) {
      try {
        const errorBody = await response.json();
        if (errorBody && typeof errorBody.error === 'string') {
          errorMessage = errorBody.error;
        }
      } catch {
        // Keep status-based fallback message
      }
    }
    throw new Error(errorMessage);
  }
  return response.json() as Promise<T>;
}

export async function fetchTodos(): Promise<TodosResponse> {
  const abortController = new AbortController();
  const timeoutId = window.setTimeout(() => abortController.abort(), SERVER_PROBE_TIMEOUT_MS);

  try {
    const response = await fetch('/api/todos', { signal: abortController.signal });
    if (response.ok && isJsonResponse(response)) {
      const data = (await response.json()) as TodosResponse;
      if (Array.isArray(data.todos) && data.sync) {
        activeMode = 'server';
        return {
          todos: data.todos,
          sync: { ...data.sync, mode: 'server' },
        };
      }
    }
  } catch {
    // Fallback to browser localStorage mode when no backend server is available
  } finally {
    window.clearTimeout(timeoutId);
  }

  activeMode = 'browser';
  return {
    todos: readLocalTodos(),
    sync: buildBrowserSyncStatus(),
  };
}

export async function createTodo(payload: CreateTodoPayload): Promise<TodosResponse> {
  if (activeMode === 'server') {
    const response = await fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseServerResponse<TodosResponse>(response);
    return { ...data, sync: { ...data.sync, mode: 'server' } };
  }

  const title = payload.title.trim();
  if (!title) throw new Error('할 일 내용을 입력해 주세요.');

  const existingTodos = readLocalTodos();
  const newTodo: TodoItem = {
    id: generateTodoId(),
    title,
    dueDate: payload.dueDate.trim(),
    dueTime: payload.dueTime.trim(),
    notes: (payload.notes ?? '').trim(),
    completed: false,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  return persistBrowserTodos([newTodo, ...existingTodos]);
}

export async function updateTodo(
  id: string,
  payload: UpdateTodoPayload,
): Promise<TodosResponse> {
  if (activeMode === 'server') {
    const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseServerResponse<TodosResponse>(response);
    return { ...data, sync: { ...data.sync, mode: 'server' } };
  }

  const existingTodos = readLocalTodos();
  const targetIndex = existingTodos.findIndex((todo) => todo.id === id);
  if (targetIndex === -1) throw new Error('해당 할 일을 찾을 수 없습니다.');

  const existingTodo = existingTodos[targetIndex];
  const nextTitle =
    typeof payload.title === 'string' ? payload.title.trim() : existingTodo.title;
  if (!nextTitle) throw new Error('할 일 내용은 비워둘 수 없습니다.');

  const nextCompleted =
    typeof payload.completed === 'boolean' ? payload.completed : existingTodo.completed;
  let nextCompletedAt = existingTodo.completedAt;
  if (nextCompleted !== existingTodo.completed) {
    nextCompletedAt = nextCompleted ? new Date().toISOString() : null;
  }

  const updatedTodo: TodoItem = {
    ...existingTodo,
    title: nextTitle,
    dueDate: typeof payload.dueDate === 'string' ? payload.dueDate.trim() : existingTodo.dueDate,
    dueTime: typeof payload.dueTime === 'string' ? payload.dueTime.trim() : existingTodo.dueTime,
    notes: typeof payload.notes === 'string' ? payload.notes.trim() : existingTodo.notes,
    completed: nextCompleted,
    completedAt: nextCompletedAt,
  };

  const nextTodos = [...existingTodos];
  nextTodos[targetIndex] = updatedTodo;
  return persistBrowserTodos(nextTodos);
}

export async function deleteTodo(id: string): Promise<TodosResponse> {
  if (activeMode === 'server') {
    const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const data = await parseServerResponse<TodosResponse>(response);
    return { ...data, sync: { ...data.sync, mode: 'server' } };
  }

  const nextTodos = readLocalTodos().filter((todo) => todo.id !== id);
  return persistBrowserTodos(nextTodos);
}

export async function deleteCompletedTodos(): Promise<TodosResponse> {
  if (activeMode === 'server') {
    const response = await fetch('/api/todos/completed', {
      method: 'DELETE',
    });
    const data = await parseServerResponse<TodosResponse>(response);
    return { ...data, sync: { ...data.sync, mode: 'server' } };
  }

  const nextTodos = readLocalTodos().filter((todo) => !todo.completed);
  return persistBrowserTodos(nextTodos);
}

export async function resyncExcel(): Promise<{ sync: SyncStatus }> {
  if (activeMode === 'server') {
    const response = await fetch('/api/export/sync', { method: 'POST' });
    const data = await parseServerResponse<{ sync: SyncStatus }>(response);
    return { sync: { ...data.sync, mode: 'server' } };
  }

  const syncResult = await writeConnectedExcelFile(readLocalTodos());
  if (syncResult.lastSyncedAt) lastBrowserSyncAt = syncResult.lastSyncedAt;
  return {
    sync: buildBrowserSyncStatus({
      synced: !syncResult.error,
      locked: Boolean(syncResult.locked),
      fileConnected: syncResult.connected,
      fileName: syncResult.fileName,
      lastSyncedAt: lastBrowserSyncAt,
      error: syncResult.error,
    }),
  };
}

export async function connectBrowserExcelFile(
  todos: TodoItem[],
): Promise<{ sync: SyncStatus }> {
  const syncResult = await connectLocalExcelFile(todos);
  if (syncResult.lastSyncedAt) lastBrowserSyncAt = syncResult.lastSyncedAt;
  return {
    sync: buildBrowserSyncStatus({
      synced: !syncResult.error,
      locked: false,
      fileConnected: syncResult.connected,
      fileName: syncResult.fileName,
      lastSyncedAt: lastBrowserSyncAt,
      error: syncResult.error,
    }),
  };
}

export function disconnectBrowserExcelFile(): { sync: SyncStatus } {
  disconnectLocalExcelFile();
  return {
    sync: buildBrowserSyncStatus({
      fileConnected: false,
      fileName: undefined,
      error: undefined,
    }),
  };
}
