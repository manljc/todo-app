import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, CircleDot, ClipboardList } from './Icons';
import type { FilterTab, TodoItem as TodoItemType, UpdateTodoPayload } from '../types/todo';
import { TodoItem } from './TodoItem';

interface TodoListProps {
  todos: TodoItemType[];
  activeTab: FilterTab;
  hasSearch: boolean;
  onToggle: (todo: TodoItemType) => Promise<void>;
  onUpdate: (id: string, payload: UpdateTodoPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TodoList({
  todos,
  activeTab,
  hasSearch,
  onToggle,
  onUpdate,
  onDelete,
}: TodoListProps) {
  const [showCompleted, setShowCompleted] = useState(true);

  const activeTodos = todos.filter((todo) => !todo.completed);
  const completedTodos = todos.filter((todo) => todo.completed);

  if (todos.length === 0) {
    return (
      <div className="empty-state">
        <ClipboardList size={38} className="empty-state__icon" aria-hidden="true" />
        <p className="empty-state__title">
          {hasSearch
            ? '검색 조건에 맞는 할 일이 없습니다.'
            : activeTab === 'completed'
              ? '아직 완료된 할 일이 없습니다.'
              : activeTab === 'upcoming'
                ? '예정된 미래 일정이 없습니다.'
                : '등록된 할 일이 없습니다.'}
        </p>
        <p className="empty-state__desc">
          위 입력창에서 오늘 또는 미래 날짜·시간의 할 일을 추가해 보세요.
        </p>
      </div>
    );
  }

  if (activeTab === 'completed') {
    return (
      <section className="todo-section" aria-label="완료된 할 일">
        <h2 className="section-heading section-heading--done">
          <CheckCircle2 size={17} />
          <span>완료됨</span>
          <span className="section-heading__count">{completedTodos.length}</span>
        </h2>
        <ul className="todo-list">
          {completedTodos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={onToggle}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </section>
    );
  }

  if (activeTab !== 'all') {
    return (
      <section className="todo-section" aria-label="진행중인 할 일">
        <h2 className="section-heading section-heading--active">
          <CircleDot size={17} />
          <span>진행중</span>
          <span className="section-heading__count">{activeTodos.length}</span>
        </h2>
        <ul className="todo-list">
          {activeTodos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={onToggle}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </section>
    );
  }

  return (
    <div className="todo-sections">
      <section className="todo-section" aria-label="진행중인 할 일">
        <h2 className="section-heading section-heading--active">
          <CircleDot size={17} />
          <span>진행중</span>
          <span className="section-heading__count">{activeTodos.length}</span>
        </h2>
        {activeTodos.length === 0 ? (
          <p className="section-empty">진행중인 할 일을 모두 완료했습니다!</p>
        ) : (
          <ul className="todo-list">
            {activeTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={onToggle}
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </section>

      {completedTodos.length > 0 && (
        <section className="todo-section todo-section--completed" aria-label="완료된 할 일">
          <button
            type="button"
            className="section-heading section-heading--done section-heading--toggle"
            onClick={() => setShowCompleted((prev) => !prev)}
            aria-expanded={showCompleted}
          >
            {showCompleted ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
            <CheckCircle2 size={17} />
            <span>완료됨</span>
            <span className="section-heading__count">{completedTodos.length}</span>
          </button>

          {showCompleted && (
            <ul className="todo-list">
              {completedTodos.map((todo) => (
                <TodoItem
                  key={todo.id}
                  todo={todo}
                  onToggle={onToggle}
                  onUpdate={onUpdate}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
