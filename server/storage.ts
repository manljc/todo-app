import fs from 'node:fs/promises';
import path from 'node:path';
import * as XLSX from 'xlsx';
import type { SyncStatus, TodoItem } from '../src/types/todo.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const JSON_PATH = path.join(DATA_DIR, 'todos.json');
const XLSX_PATH = path.join(DATA_DIR, 'todos.xlsx');

const EXPORT_HEADERS = [
  '상태',
  '일정 구분',
  '예정 일자',
  '예정 시간',
  '할 일',
  '메모',
  '생성 일시',
  '완료 일시',
] as const;

const EXPORT_COLUMN_WIDTHS = [10, 12, 14, 11, 42, 32, 19, 19] as const;

let lastSyncStatus: SyncStatus = {
  mode: 'server',
  synced: false,
  locked: false,
  excelPath: XLSX_PATH,
  lastSyncedAt: null,
};

function padTwoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function formatDateTimeLocal(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())} ${padTwoDigits(date.getHours())}:${padTwoDigits(date.getMinutes())}`;
}

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${padTwoDigits(now.getMonth() + 1)}-${padTwoDigits(now.getDate())}`;
}

function getScheduleLabel(todo: TodoItem): '기한 지남' | '오늘' | '예정' | '완료' {
  if (todo.completed) return '완료';
  const todayDate = getTodayDateString();
  if (!todo.dueDate) return '오늘';

  if (todo.dueDate < todayDate) return '기한 지남';
  if (todo.dueDate > todayDate) return '예정';

  if (todo.dueTime) {
    const now = new Date();
    const currentTime = `${padTwoDigits(now.getHours())}:${padTwoDigits(now.getMinutes())}`;
    if (todo.dueTime < currentTime) return '기한 지남';
  }
  return '오늘';
}

function sortTodosForExport(todos: TodoItem[]): TodoItem[] {
  return [...todos].sort((first, second) => {
    if (first.completed !== second.completed) {
      return first.completed ? 1 : -1;
    }
    if (!first.completed) {
      const firstDueKey = `${first.dueDate || '9999-99-99'} ${first.dueTime || '23:59'}`;
      const secondDueKey = `${second.dueDate || '9999-99-99'} ${second.dueTime || '23:59'}`;
      if (firstDueKey !== secondDueKey) return firstDueKey.localeCompare(secondDueKey);
      return first.createdAt.localeCompare(second.createdAt);
    }
    const firstCompletedAt = first.completedAt || first.createdAt;
    const secondCompletedAt = second.completedAt || second.createdAt;
    return secondCompletedAt.localeCompare(firstCompletedAt);
  });
}

function toExportRow(todo: TodoItem): string[] {
  return [
    todo.completed ? '완료' : '진행중',
    getScheduleLabel(todo),
    todo.dueDate || '-',
    todo.dueTime || '종일',
    todo.title,
    todo.notes || '',
    formatDateTimeLocal(todo.createdAt),
    formatDateTimeLocal(todo.completedAt),
  ];
}

export async function buildExcelBuffer(todos: TodoItem[]): Promise<Buffer> {
  const rows = sortTodosForExport(todos).map(toExportRow);
  const worksheet = XLSX.utils.aoa_to_sheet([[...EXPORT_HEADERS], ...rows]);

  worksheet['!cols'] = EXPORT_COLUMN_WIDTHS.map((width) => ({ wch: width }));
  worksheet['!autofilter'] = { ref: `A1:H${Math.max(rows.length + 1, 1)}` };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '할 일 목록');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsvString(todos: TodoItem[]): string {
  const rows = sortTodosForExport(todos).map(toExportRow);
  const lines = [
    EXPORT_HEADERS.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM for Korean text compatibility in Excel
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function syncExcelFile(todos: TodoItem[]): Promise<SyncStatus> {
  await ensureDataDir();
  try {
    const excelBuffer = await buildExcelBuffer(todos);
    await fs.writeFile(XLSX_PATH, excelBuffer);
    lastSyncStatus = {
      mode: 'server',
      synced: true,
      locked: false,
      excelPath: XLSX_PATH,
      lastSyncedAt: new Date().toISOString(),
    };
  } catch (error) {
    const errorCode = (error as NodeJS.ErrnoException)?.code;
    const isLocked = errorCode === 'EBUSY' || errorCode === 'EPERM' || errorCode === 'EACCES';
    lastSyncStatus = {
      mode: 'server',
      synced: false,
      locked: isLocked,
      excelPath: XLSX_PATH,
      lastSyncedAt: lastSyncStatus.lastSyncedAt,
      error: isLocked
        ? 'Excel 파일(data/todos.xlsx)이 열려 있어 자동 저장이 보류되었습니다. 엑셀을 닫은 뒤 다시 동기화해 주세요.'
        : `엑셀 파일 저장 중 오류가 발생했습니다: ${(error as Error).message}`,
    };
  }
  return lastSyncStatus;
}

export async function loadTodos(): Promise<{ todos: TodoItem[]; sync: SyncStatus }> {
  await ensureDataDir();
  let todos: TodoItem[] = [];

  try {
    const rawJson = await fs.readFile(JSON_PATH, 'utf-8');
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed)) {
      todos = parsed;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.error('todos.json 읽기 오류:', error);
    }
  }

  try {
    await fs.access(XLSX_PATH);
    if (!lastSyncStatus.lastSyncedAt) {
      const fileStats = await fs.stat(XLSX_PATH);
      lastSyncStatus = {
        mode: 'server',
        synced: true,
        locked: false,
        excelPath: XLSX_PATH,
        lastSyncedAt: fileStats.mtime.toISOString(),
      };
    }
  } catch {
    await syncExcelFile(todos);
  }

  return { todos, sync: lastSyncStatus };
}

export async function saveTodos(todos: TodoItem[]): Promise<SyncStatus> {
  await ensureDataDir();
  const tempPath = `${JSON_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(todos, null, 2), 'utf-8');
  await fs.rename(tempPath, JSON_PATH);
  return syncExcelFile(todos);
}
