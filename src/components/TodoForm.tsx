import { useId, useState, type FormEvent } from 'react';
import { Plus } from './Icons';
import type { CreateTodoPayload } from '../types/todo';
import {
  getTodayDateString,
  parseDirectDateInput,
  parseDirectTimeInput,
} from '../utils/dateTime';
import { DateTimeHybridInput } from './DateTimeHybridInput';

interface TodoFormProps {
  onAdd: (payload: CreateTodoPayload) => Promise<void>;
  disabled?: boolean;
}

export function TodoForm({ onAdd, disabled = false }: TodoFormProps) {
  const titleId = useId();
  const notesId = useId();

  const [title, setTitle] = useState('');
  const [dateText, setDateText] = useState(getTodayDateString);
  const [timeText, setTimeText] = useState('');
  const [notes, setNotes] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const trimmedTitle = title.trim();
    const parsedDate = parseDirectDateInput(dateText);
    const parsedTime = parseDirectTimeInput(timeText);

    setTitleError(trimmedTitle ? null : '할 일 내용을 입력해 주세요.');
    setDateError(parsedDate.ok ? null : (parsedDate.error ?? '날짜를 확인해 주세요.'));
    setTimeError(parsedTime.ok ? null : (parsedTime.error ?? '시간을 확인해 주세요.'));

    if (!trimmedTitle || !parsedDate.ok || !parsedTime.ok) {
      return;
    }

    setSubmitting(true);
    try {
      await onAdd({
        title: trimmedTitle,
        dueDate: parsedDate.value,
        dueTime: parsedTime.value,
        notes: notes.trim(),
      });
      setTitle('');
      setNotes('');
      setDateText(parsedDate.value);
      setTimeText(parsedTime.value);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="card todo-form" onSubmit={handleSubmit} noValidate>
      <div className="field-group">
        <label htmlFor={titleId} className="field-label">
          새로운 할 일
        </label>
        <input
          id={titleId}
          type="text"
          className={`text-input text-input--lg ${titleError ? 'text-input--error' : ''}`}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
          placeholder="예: 주간 보고서 작성, 치과 예약, 프로젝트 발표 준비..."
          aria-invalid={Boolean(titleError)}
          disabled={disabled || submitting}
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
      />

      <div className="todo-form__footer">
        <div className="field-group todo-form__notes">
          <label htmlFor={notesId} className="field-label">
            메모 <span className="field-hint">(선택 · 엑셀 메모 열에 함께 저장)</span>
          </label>
          <input
            id={notesId}
            type="text"
            className="text-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="세부 내용이나 참고 사항을 적어두세요"
            disabled={disabled || submitting}
          />
        </div>

        <button
          type="submit"
          className="btn btn--primary todo-form__submit"
          disabled={disabled || submitting}
        >
          <Plus size={18} />
          <span>{submitting ? '저장 중...' : '할 일 추가'}</span>
        </button>
      </div>
    </form>
  );
}
