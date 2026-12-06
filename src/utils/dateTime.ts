import type { ScheduleCategory, TodoItem } from '../types/todo';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;
const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;

export interface ParseResult {
  ok: boolean;
  value: string;
  error?: string;
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getNowTimeString(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function addDaysToDateString(baseDate: string, daysToAdd: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(baseDate);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  date.setDate(date.getDate() + daysToAdd);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function parseDirectDateInput(rawInput: string): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, value: '', error: '날짜를 입력하거나 선택해 주세요.' };
  }

  let year: number;
  let month: number;
  let day: number;

  const fullSeparatedMatch = /^(\d{4})[-./\s](\d{1,2})[-./\s](\d{1,2})$/.exec(trimmed);
  const fullCompactMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed);
  const shortSeparatedMatch = /^(\d{1,2})[-./\s](\d{1,2})$/.exec(trimmed);
  const shortCompactMatch = /^(\d{2})(\d{2})$/.exec(trimmed);

  if (fullSeparatedMatch) {
    year = Number(fullSeparatedMatch[1]);
    month = Number(fullSeparatedMatch[2]);
    day = Number(fullSeparatedMatch[3]);
  } else if (fullCompactMatch) {
    year = Number(fullCompactMatch[1]);
    month = Number(fullCompactMatch[2]);
    day = Number(fullCompactMatch[3]);
  } else if (shortSeparatedMatch) {
    year = new Date().getFullYear();
    month = Number(shortSeparatedMatch[1]);
    day = Number(shortSeparatedMatch[2]);
  } else if (shortCompactMatch) {
    year = new Date().getFullYear();
    month = Number(shortCompactMatch[1]);
    day = Number(shortCompactMatch[2]);
  } else {
    return {
      ok: false,
      value: trimmed,
      error: '날짜 형식을 확인해 주세요. (예: 2026-12-25 또는 20261225)',
    };
  }

  if (!isValidCalendarDate(year, month, day)) {
    return {
      ok: false,
      value: trimmed,
      error: '존재하지 않는 날짜입니다.',
    };
  }

  return {
    ok: true,
    value: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

export function parseDirectTimeInput(rawInput: string): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed === '종일') {
    return { ok: true, value: '' };
  }

  let meridiem: 'am' | 'pm' | null = null;
  let remainingText = trimmed;

  if (/^(오전|am)\s*/i.test(remainingText)) {
    meridiem = 'am';
    remainingText = remainingText.replace(/^(오전|am)\s*/i, '');
  } else if (/^(오후|pm)\s*/i.test(remainingText)) {
    meridiem = 'pm';
    remainingText = remainingText.replace(/^(오후|pm)\s*/i, '');
  }

  let hours: number;
  let minutes = 0;

  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(remainingText);
  const koreanTimeMatch = /^(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분?)?$/.exec(remainingText);
  const compactFourDigitMatch = /^(\d{2})(\d{2})$/.exec(remainingText);
  const compactThreeDigitMatch = /^(\d{1})(\d{2})$/.exec(remainingText);
  const hourOnlyMatch = /^(\d{1,2})$/.exec(remainingText);

  if (colonMatch) {
    hours = Number(colonMatch[1]);
    minutes = Number(colonMatch[2]);
  } else if (koreanTimeMatch) {
    hours = Number(koreanTimeMatch[1]);
    minutes = koreanTimeMatch[2] ? Number(koreanTimeMatch[2]) : 0;
  } else if (compactFourDigitMatch) {
    hours = Number(compactFourDigitMatch[1]);
    minutes = Number(compactFourDigitMatch[2]);
  } else if (compactThreeDigitMatch) {
    hours = Number(compactThreeDigitMatch[1]);
    minutes = Number(compactThreeDigitMatch[2]);
  } else if (hourOnlyMatch) {
    hours = Number(hourOnlyMatch[1]);
  } else {
    return {
      ok: false,
      value: trimmed,
      error: '시간 형식을 확인해 주세요. (예: 14:30, 1430, 오후 2:30)',
    };
  }

  if (meridiem === 'pm' && hours >= 1 && hours <= 11) {
    hours += 12;
  } else if (meridiem === 'am' && hours === 12) {
    hours = 0;
  }

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return {
      ok: false,
      value: trimmed,
      error: '시간은 00:00 ~ 23:59 범위로 입력해 주세요.',
    };
  }

  return {
    ok: true,
    value: `${pad2(hours)}:${pad2(minutes)}`,
  };
}

export function getScheduleCategory(todo: TodoItem): ScheduleCategory {
  if (todo.completed) return 'completed';
  const todayDate = getTodayDateString();
  if (!todo.dueDate) return 'today';
  if (todo.dueDate < todayDate) return 'overdue';
  if (todo.dueDate > todayDate) return 'upcoming';

  if (todo.dueTime && todo.dueTime < getNowTimeString()) {
    return 'overdue';
  }
  return 'today';
}

export function getRelativeDayBadge(dateString: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) return null;

  const targetDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayDifference = Math.round(
    (targetDate.getTime() - todayMidnight.getTime()) / MILLISECONDS_PER_DAY,
  );

  if (dayDifference === 0) return '오늘';
  if (dayDifference === 1) return '내일';
  if (dayDifference === 2) return '모레';
  if (dayDifference > 2) return `D-${dayDifference}`;
  if (dayDifference === -1) return '어제';
  return `${Math.abs(dayDifference)}일 지남`;
}

export function formatKoreanDate(dateString: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) return dateString || '날짜 미지정';

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  const weekday = WEEKDAYS_KO[date.getDay()];
  return `${year}.${pad2(month)}.${pad2(day)} (${weekday})`;
}

export function formatTimeDisplay(timeString: string): string {
  if (!timeString) return '종일';
  const match = /^(\d{2}):(\d{2})$/.exec(timeString);
  if (!match) return timeString;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = hours < 12 ? '오전' : '오후';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${period} ${hour12}:${pad2(minutes)}`;
}

export function formatIsoShort(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getMonth() + 1)}.${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}
