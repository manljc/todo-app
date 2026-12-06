import * as XLSX from 'xlsx';
import type { TodoItem } from '../types/todo';
import { getScheduleCategory, getTodayDateString, pad2 } from './dateTime';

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

interface FileSystemWritableFileStreamLike {
  write: (data: BufferSource | Blob | string) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  name: string;
  createWritable: () => Promise<FileSystemWritableFileStreamLike>;
}

interface WindowWithFilePicker extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemFileHandleLike>;
}

export interface LocalFileSyncResult {
  connected: boolean;
  fileName?: string;
  lastSyncedAt?: string;
  locked?: boolean;
  error?: string;
}

let connectedFileHandle: FileSystemFileHandleLike | null = null;

function formatDateTimeLocal(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function getScheduleLabel(todo: TodoItem): '기한 지남' | '오늘' | '예정' | '완료' {
  const scheduleCategory = getScheduleCategory(todo);
  if (scheduleCategory === 'completed') return '완료';
  if (scheduleCategory === 'overdue') return '기한 지남';
  if (scheduleCategory === 'upcoming') return '예정';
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

export function buildExcelUint8Array(todos: TodoItem[]): Uint8Array {
  const rows = sortTodosForExport(todos).map(toExportRow);
  const worksheet = XLSX.utils.aoa_to_sheet([[...EXPORT_HEADERS], ...rows]);

  worksheet['!cols'] = EXPORT_COLUMN_WIDTHS.map((width) => ({ wch: width }));
  worksheet['!autofilter'] = { ref: `A1:H${Math.max(rows.length + 1, 1)}` };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '할 일 목록');

  const workbookBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(workbookBuffer);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsvStringClient(todos: TodoItem[]): string {
  const rows = sortTodosForExport(todos).map(toExportRow);
  const lines = [
    EXPORT_HEADERS.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM for Korean text compatibility in Excel
  return `\uFEFF${lines.join('\r\n')}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function downloadExcelClient(todos: TodoItem[]): void {
  const excelBytes = buildExcelUint8Array(todos);
  const blob = new Blob([excelBytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `todos-${getTodayDateString()}.xlsx`);
}

export function downloadCsvClient(todos: TodoItem[]): void {
  const csvContent = buildCsvStringClient(todos);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `todos-${getTodayDateString()}.csv`);
}

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as WindowWithFilePicker).showSaveFilePicker === 'function'
  );
}

export function getConnectedExcelFileName(): string | null {
  return connectedFileHandle?.name ?? null;
}

export function disconnectLocalExcelFile(): void {
  connectedFileHandle = null;
}

export async function connectLocalExcelFile(todos: TodoItem[]): Promise<LocalFileSyncResult> {
  const openSavePicker = (window as WindowWithFilePicker).showSaveFilePicker;
  if (!openSavePicker) {
    return {
      connected: false,
      error: '현재 브라우저에서는 PC 파일 직접 연결을 지원하지 않습니다. Excel (.xlsx) 다운로드 버튼을 이용해 주세요.',
    };
  }

  try {
    const fileHandle = await openSavePicker({
      suggestedName: 'todos.xlsx',
      types: [
        {
          description: 'Excel 통합 문서 (.xlsx)',
          accept: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
          },
        },
      ],
    });
    connectedFileHandle = fileHandle;
    return writeConnectedExcelFile(todos);
  } catch (error) {
    if ((error as DOMException)?.name === 'AbortError') {
      return { connected: Boolean(connectedFileHandle), fileName: connectedFileHandle?.name };
    }
    return {
      connected: false,
      error: `파일 연결 중 오류가 발생했습니다: ${(error as Error).message}`,
    };
  }
}

export async function writeConnectedExcelFile(todos: TodoItem[]): Promise<LocalFileSyncResult> {
  if (!connectedFileHandle) {
    return { connected: false };
  }

  try {
    const excelBytes = buildExcelUint8Array(todos);
    const writableStream = await connectedFileHandle.createWritable();
    await writableStream.write(excelBytes.buffer as ArrayBuffer);
    await writableStream.close();
    return {
      connected: true,
      fileName: connectedFileHandle.name,
      lastSyncedAt: new Date().toISOString(),
    };
  } catch {
    return {
      connected: true,
      fileName: connectedFileHandle.name,
      locked: true,
      error: `연결된 Excel 파일(${connectedFileHandle.name})에 저장하지 못했습니다. 엑셀에서 파일이 열려 있다면 닫은 뒤 다시 동기화해 주세요.`,
    };
  }
}
