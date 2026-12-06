import type { TodoItem } from '../types/todo';
import { getScheduleCategory } from '../utils/dateTime';

interface SummaryBarProps {
  todos: TodoItem[];
}

export function SummaryBar({ todos }: SummaryBarProps) {
  const totalCount = todos.length;
  let activeCount = 0;
  let todayCount = 0;
  let upcomingCount = 0;
  let overdueCount = 0;
  let completedCount = 0;

  for (const todo of todos) {
    const scheduleCategory = getScheduleCategory(todo);
    if (scheduleCategory === 'completed') {
      completedCount += 1;
    } else {
      activeCount += 1;
      if (scheduleCategory === 'today') todayCount += 1;
      else if (scheduleCategory === 'upcoming') upcomingCount += 1;
      else if (scheduleCategory === 'overdue') overdueCount += 1;
    }
  }

  const completionRate = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  return (
    <section className="summary-section" aria-label="할 일 요약">
      <div className="summary-grid">
        <div className="stat-card">
          <span className="stat-card__label">진행중</span>
          <strong className="stat-card__value stat-card__value--primary">{activeCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">오늘 할 일</span>
          <strong className="stat-card__value stat-card__value--today">{todayCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">예정(미래)</span>
          <strong className="stat-card__value stat-card__value--upcoming">{upcomingCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">기한 지남</span>
          <strong className="stat-card__value stat-card__value--overdue">{overdueCount}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">완료됨</span>
          <strong className="stat-card__value stat-card__value--done">{completedCount}</strong>
        </div>
      </div>

      <div className="progress-row">
        <div className="progress-row__labels">
          <span>전체 완료율</span>
          <strong>
            {completedCount} / {totalCount} ({completionRate}%)
          </strong>
        </div>
        <progress className="progress-bar" max={100} value={completionRate}>
          {completionRate}%
        </progress>
      </div>
    </section>
  );
}
