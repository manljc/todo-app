import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Calendar, Check, Clock, Pencil, Trash2, X } from './Icons';
import type { TodoItem as TodoItemType, UpdateTodoPayload } from '../types/todo';
import {
  formatIsoShort,
  formatKoreanDate,
  formatTimeDisplay,
  getRelativeDayBadge,
  getScheduleCategory,
  parseDirectDateInput,
  parseDirectTimeInput,
} from '../utils/dateTime';
import { DateTimeHybridInput } from './DateTimeHybridInput';

interface TodoItemProps {
  todo: TodoItemType;
  onToggle: (todo: TodoItemType) => Promise<void>;
  onUpdate: (id: string, payload: UpdateTodoPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORY_META = {
  overdue: { label: '기한 지남', className: 'badge--overdue' },
  today: { label: '오늘', className: 'badge--today' },
  upcoming: { label: '예정', className: 'badge--upcoming' },
  completed: { label: '완료', className: 'badge--completed' },
} as const;

export function TodoItem({ todo, onToggle, onUpdate, onDelete }: TodoItemProps) {
  const checkboxId = useId();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(todo.title);
  const [dateText, setDateText] = useState(todo.dueDate);
  const [timeText, setTimeText] = useState(todo.dueTime);
  const [notes, setNotes] = useState(todo.notes);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const category = getScheduleCategory(todo);
  const meta = CATEGORY_META[category];
  const relativeDay = !todo.completed ? getRelativeDayBadge(todo.dueDate) : null;

  const startEdit = () => {
    if (busy) return;
    setTitle(todo.title);
    setDateText(todo.dueDate);
    setTimeText(todo.dueTime);
    setNotes(todo.notes);
    setTitleError(null);
    setDateError(null);
    setTimeError(null);
    setEditing(true);
  };

  const handleFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Escape' && !busy && !e.nativeEvent.isComposing) {
      e.preventDefault();
      setEditing(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const parsedDate = parseDirectDateInput(dateText);
    const parsedTime = parseDirectTimeInput(timeText);

    setTitleError(trimmedTitle ? null : '할 일 내용을 입력해 주세요.');
    setDateError(parsedDate.ok ? null : (parsedDate.error ?? '날짜를 확인해 주세요.'));
    setTimeError(parsedTime.ok ? null : (parsedTime.error ?? '시간을 확인해 주세요.'));

    if (!trimmedTitle || !parsedDate.ok || !parsedTime.ok) return;

    setBusy(true);
    try {
      await onUpdate(todo.id, {
        title: trimmedTitle,
        dueDate: parsedDate.value,
        dueTime: parsedTime.value,
        notes: notes.trim(),
      });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async () => {
    setBusy(true);
    try {
      await onToggle(todo);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete(todo.id);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <li className="todo-card todo-card--editing">
        <form
          className="edit-form"
          onSubmit={handleSave}
          onKeyDown={handleFormKeyDown}
          noValidate
        >
          <div className="field-group">
            <label className="field-label">할 일 수정</label>
            <input
              type="text"
              className={`text-input ${titleError ? 'text-input--error' : ''}`}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError(null);
              }}
              autoFocus
            />
            {titleError && <p className="field-error">{titleError}</p>}
          </div>

          <DateTimeHybridInput
            dateText={dateText}
            timeText={timeText}
            onDateTextChange={(val) => {
              setDateText(val);
              if (dateError) setDateError(null);
            }}
            onTimeTextChange={(val) => {
              setTimeText(val);
              if (timeError) setTimeError(null);
            }}
            dateError={dateError}
            timeError={timeError}
            compact
          />

          <div className="field-group">
            <label className="field-label">메모</label>
            <input
              type="text"
              className="text-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="메모 입력 (선택)"
            />
          </div>

          <div className="edit-form__actions">
            <span className="edit-form__hint">Enter 저장 · ESC 취소</span>
            <div className="edit-form__buttons">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setEditing(false)}
                disabled={busy}
              >
                <X size={14} />
                <span>취소</span>
              </button>
              <button type="submit" className="btn btn--primary btn--sm" disabled={busy}>
                <Check size={14} />
                <span>저장</span>
              </button>
            </div>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`todo-card ${todo.completed ? 'todo-card--completed' : ''}`}>
      <label htmlFor={checkboxId} className="todo-check">
        <input
          id={checkboxId}
          type="checkbox"
          className="todo-check__input"
          checked={todo.completed}
          onChange={handleToggle}
          disabled={busy}
        />
        <span className="visually-hidden">
          {todo.title} {todo.completed ? '완료 해제' : '완료 처리'}
        </span>
      </label>

      <div
        className="todo-body todo-body--editable"
        onDoubleClick={startEdit}
        title="더블클릭하여 수정"
      >
        <div className="todo-body__head">
          <span className={`badge ${meta.className}`}>{meta.label}</span>
          {relativeDay && relativeDay !== meta.label && (
            <span className="badge badge--subtle">{relativeDay}</span>
          )}
          <span className="todo-title">{todo.title}</span>
        </div>

        {todo.notes && <p className="todo-notes">{todo.notes}</p>}

        <div className="todo-meta">
          <span className="todo-meta__item">
            <Calendar size={13} aria-hidden="true" />
            <span>{formatKoreanDate(todo.dueDate)}</span>
          </span>
          <span className="todo-meta__item">
            <Clock size={13} aria-hidden="true" />
            <span>{formatTimeDisplay(todo.dueTime)}</span>
          </span>
          {todo.completed && todo.completedAt && (
            <span className="todo-meta__item todo-meta__item--done">
              완료: {formatIsoShort(todo.completedAt)}
            </span>
          )}
        </div>
      </div>

      <div className="todo-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={startEdit}
          disabled={busy}
          title="수정"
          aria-label={`${todo.title} 수정`}
        >
          <Pencil size={15} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--danger"
          onClick={handleDelete}
          disabled={busy}
          title="삭제"
          aria-label={`${todo.title} 삭제`}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </li>
  );
}
