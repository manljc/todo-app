import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  connectBrowserExcelFile,
  createTodo,
  deleteCompletedTodos,
  deleteTodo,
  disconnectBrowserExcelFile,
  fetchTodos,
  resyncExcel,
  updateTodo,
} from './api/todoApi';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { SummaryBar } from './components/SummaryBar';
import { TodoForm } from './components/TodoForm';
import { TodoList } from './components/TodoList';
import type {
  CreateTodoPayload,
  FilterTab,
  SortOption,
  SyncStatus,
  TodoItem,
  UpdateTodoPayload,
} from './types/todo';
import { getScheduleCategory } from './utils/dateTime';

export function App() {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('dueAsc');

  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const confirmTitleId = useId();

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const response = await fetchTodos();
      setTodos(response.todos);
      setSync(response.sync);
    } catch (error) {
      setErrorBanner(
        `로컬 동기화 서버에 연결할 수 없습니다: ${(error as Error).message}`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleAdd = async (payload: CreateTodoPayload) => {
    setErrorBanner(null);
    try {
      const data = await createTodo(payload);
      setTodos(data.todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
      throw err;
    }
  };

  const handleToggle = async (todo: TodoItem) => {
    setErrorBanner(null);
    try {
      const data = await updateTodo(todo.id, { completed: !todo.completed });
      setTodos(data.todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const handleUpdate = async (id: string, payload: UpdateTodoPayload) => {
    setErrorBanner(null);
    try {
      const data = await updateTodo(id, payload);
      setTodos(data.todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
      throw err;
    }
  };

  const handleDelete = async (id: string) => {
    setErrorBanner(null);
    try {
      const data = await deleteTodo(id);
      setTodos(data.todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const handleClearCompleted = async () => {
    setErrorBanner(null);
    try {
      const data = await deleteCompletedTodos();
      setTodos(data.todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const openClearCompletedDialog = () => {
    confirmDialogRef.current?.showModal();
  };

  const handleConfirmDialogClose = () => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = '';
    if (result === 'confirm') {
      void handleClearCompleted();
    }
  };

  const handleResync = async () => {
    setIsSyncing(true);
    setErrorBanner(null);
    try {
      const data = await resyncExcel();
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectLocalFile = async () => {
    setIsSyncing(true);
    setErrorBanner(null);
    try {
      const data = await connectBrowserExcelFile(todos);
      setSync(data.sync);
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnectLocalFile = () => {
    const data = disconnectBrowserExcelFile();
    setSync(data.sync);
  };

  const counts = useMemo<Record<FilterTab, number>>(() => {
    const tabCounts: Record<FilterTab, number> = {
      all: todos.length,
      active: 0,
      today: 0,
      upcoming: 0,
      completed: 0,
    };
    for (const todo of todos) {
      const scheduleCategory = getScheduleCategory(todo);
      if (scheduleCategory === 'completed') {
        tabCounts.completed += 1;
      } else {
        tabCounts.active += 1;
        if (scheduleCategory === 'today') tabCounts.today += 1;
        if (scheduleCategory === 'upcoming') tabCounts.upcoming += 1;
      }
    }
    return tabCounts;
  }, [todos]);

  const filteredAndSortedTodos = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredTodos = todos.filter((todo) => {
      const scheduleCategory = getScheduleCategory(todo);
      if (activeTab === 'active' && todo.completed) return false;
      if (activeTab === 'today' && scheduleCategory !== 'today') return false;
      if (activeTab === 'upcoming' && scheduleCategory !== 'upcoming') return false;
      if (activeTab === 'completed' && !todo.completed) return false;

      if (normalizedQuery) {
        const searchableText =
          `${todo.title} ${todo.notes} ${todo.dueDate} ${todo.dueTime}`.toLowerCase();
        if (!searchableText.includes(normalizedQuery)) return false;
      }
      return true;
    });

    return [...filteredTodos].sort((first, second) => {
      if (sortBy === 'createdDesc') {
        return second.createdAt.localeCompare(first.createdAt);
      }
      const firstDueKey = `${first.dueDate || '9999-99-99'} ${first.dueTime || '23:59'}`;
      const secondDueKey = `${second.dueDate || '9999-99-99'} ${second.dueTime || '23:59'}`;
      const dueComparison = firstDueKey.localeCompare(secondDueKey);
      if (dueComparison !== 0) return sortBy === 'dueAsc' ? dueComparison : -dueComparison;
      return second.createdAt.localeCompare(first.createdAt);
    });
  }, [todos, activeTab, searchQuery, sortBy]);

  return (
    <div className="app-shell">
      <div className="app-container">
        <Header
          todos={todos}
          sync={sync}
          isSyncing={isSyncing}
          onResync={handleResync}
          onConnectLocalFile={handleConnectLocalFile}
          onDisconnectLocalFile={handleDisconnectLocalFile}
        />

        {errorBanner && (
          <div className="error-banner" role="alert">
            <span>{errorBanner}</span>
            <button
              type="button"
              className="btn btn--xs btn--ghost"
              onClick={() => void loadInitial()}
            >
              다시 시도
            </button>
          </div>
        )}

        <main className="app-main">
          <SummaryBar todos={todos} />
          <TodoForm onAdd={handleAdd} disabled={loading} />
          <FilterBar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={setSortBy}
            counts={counts}
            completedCount={counts.completed}
            onClearCompleted={openClearCompletedDialog}
          />

          {loading ? (
            <div className="loading-state">할 일 목록을 불러오는 중...</div>
          ) : (
            <TodoList
              todos={filteredAndSortedTodos}
              activeTab={activeTab}
              hasSearch={Boolean(searchQuery.trim())}
              onToggle={handleToggle}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          )}
        </main>
      </div>

      <dialog
        ref={confirmDialogRef}
        className="confirm-dialog"
        aria-labelledby={confirmTitleId}
        onClose={handleConfirmDialogClose}
      >
        <h1 id={confirmTitleId} className="confirm-dialog__title">
          완료 항목 삭제
        </h1>
        <p className="confirm-dialog__message">
          완료된 항목 <strong>{counts.completed}개</strong>를 모두 삭제하시겠습니까?
          <br />
          삭제된 항목은 복구할 수 없습니다.
        </p>
        <form method="dialog" className="confirm-dialog__actions">
          <button type="submit" value="cancel" className="btn btn--secondary btn--sm" autoFocus>
            취소
          </button>
          <button type="submit" value="confirm" className="btn btn--danger btn--sm">
            삭제
          </button>
        </form>
      </dialog>
    </div>
  );
}

export default App;
