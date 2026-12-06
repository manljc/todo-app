import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Moon,
  RefreshCw,
  Sun,
} from './Icons';
import type { SyncStatus, TodoItem } from '../types/todo';
import { formatIsoShort } from '../utils/dateTime';
import {
  downloadCsvClient,
  downloadExcelClient,
  isFileSystemAccessSupported,
} from '../utils/excelClient';

interface HeaderProps {
  todos: TodoItem[];
  sync: SyncStatus | null;
  isSyncing: boolean;
  onResync: () => void;
  onConnectLocalFile: () => void;
  onDisconnectLocalFile: () => void;
}

type ResolvedTheme = 'light' | 'dark';

const COLOR_SCHEME_KEY = 'color-scheme';

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredScheme(): ResolvedTheme | null {
  try {
    const val = window.localStorage.getItem(COLOR_SCHEME_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applyMetaColorScheme(scheme: ResolvedTheme | null): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = scheme ?? 'light dark';
  }
}

export function Header({
  todos,
  sync,
  isSyncing,
  onResync,
  onConnectLocalFile,
  onDisconnectLocalFile,
}: HeaderProps) {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(
    () => getStoredScheme() ?? getSystemTheme(),
  );

  useEffect(() => {
    const syncThemeFromEnv = () => {
      const stored = getStoredScheme();
      applyMetaColorScheme(stored);
      setResolvedTheme(stored ?? getSystemTheme());
    };

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      if (!getStoredScheme()) {
        setResolvedTheme(getSystemTheme());
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_KEY || e.key === null) {
        syncThemeFromEnv();
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mediaQuery.removeEventListener('change', handleSystemChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleToggleTheme = () => {
    const target: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    const system = getSystemTheme();
    const nextStored: ResolvedTheme | null = target === system ? null : target;

    try {
      if (nextStored) {
        window.localStorage.setItem(COLOR_SCHEME_KEY, nextStored);
      } else {
        window.localStorage.removeItem(COLOR_SCHEME_KEY);
      }
    } catch {
      // Proceed with in-memory theme switch when storage is unavailable
    }

    applyMetaColorScheme(nextStored);
    setResolvedTheme(target);
  };

  const isBrowserMode = sync?.mode === 'browser';
  const canConnectFile = isBrowserMode && isFileSystemAccessSupported();

  return (
    <header className="app-header">
      <div className="app-header__top">
        <div className="brand">
          <div className="brand__icon" aria-hidden="true">
            <FileSpreadsheet size={24} />
          </div>
          <div>
            <h1 className="brand__title">오늘의 할 일</h1>
            <p className="brand__subtitle">
              {isBrowserMode ? (
                <>
                  브라우저에 자동 저장되며, 언제든 <strong>Excel(.xlsx)</strong>로 내보내거나 PC 파일에 자동 동기화할 수 있습니다.
                </>
              ) : (
                <>
                  일정 추가·완료 시 PC의 Excel 파일(<code>data/todos.xlsx</code>)에 자동 저장됩니다.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="export-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleToggleTheme}
            aria-pressed={resolvedTheme === 'dark'}
            aria-label={resolvedTheme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
            title={resolvedTheme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{resolvedTheme === 'dark' ? '라이트' : '다크'}</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => downloadExcelClient(todos)}
            title="현재 목록을 Excel 통합 문서(.xlsx)로 다운로드"
          >
            <Download size={15} />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => downloadCsvClient(todos)}
            title="현재 목록을 UTF-8 CSV 파일로 다운로드"
          >
            <Download size={15} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {sync && (
        <div
          className={`sync-banner ${
            !sync.synced
              ? sync.locked
                ? 'sync-banner--warn'
                : 'sync-banner--error'
              : isBrowserMode && !sync.fileConnected
                ? 'sync-banner--info'
                : 'sync-banner--ok'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="sync-banner__info">
            {sync.synced ? (
              <CheckCircle2 size={16} className="sync-banner__icon" />
            ) : (
              <AlertTriangle size={16} className="sync-banner__icon" />
            )}
            <span>
              {!sync.synced ? (
                <span>{sync.error || 'Excel 동기화가 대기 중입니다.'}</span>
              ) : isBrowserMode ? (
                sync.fileConnected ? (
                  <>
                    <strong>
                      PC Excel 파일(<code>{sync.fileName}</code>) 자동 동기화 완료
                    </strong>
                    {sync.lastSyncedAt && (
                      <span className="sync-banner__meta">
                        {' '}
                        · 마지막 저장 {formatIsoShort(sync.lastSyncedAt)}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <strong>브라우저 자동 저장 활성화 (정적 웹 모드)</strong>
                    <span className="sync-banner__meta">
                      {' '}
                      · 우측 버튼으로 Excel 다운로드 또는 PC 파일 연결 가능
                    </span>
                  </>
                )
              ) : (
                <>
                  <strong>Excel 자동 동기화 완료</strong>
                  {sync.lastSyncedAt && (
                    <span className="sync-banner__meta">
                      {' '}
                      · 마지막 저장 {formatIsoShort(sync.lastSyncedAt)}
                    </span>
                  )}
                </>
              )}
            </span>
          </div>

          <div className="sync-banner__actions">
            {isBrowserMode ? (
              sync.fileConnected ? (
                <>
                  <button
                    type="button"
                    className="btn btn--xs btn--secondary"
                    onClick={onResync}
                    disabled={isSyncing}
                  >
                    <RefreshCw size={13} className={isSyncing ? 'spin' : ''} />
                    <span>{isSyncing ? '동기화 중...' : '다시 동기화'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--xs btn--ghost"
                    onClick={onDisconnectLocalFile}
                  >
                    <span>연결 해제</span>
                  </button>
                </>
              ) : (
                canConnectFile && (
                  <button
                    type="button"
                    className="btn btn--xs btn--secondary"
                    onClick={onConnectLocalFile}
                    disabled={isSyncing}
                  >
                    <FileSpreadsheet size={13} />
                    <span>PC Excel 파일 연결 (.xlsx)</span>
                  </button>
                )
              )
            ) : (
              <button
                type="button"
                className="btn btn--xs btn--secondary"
                onClick={onResync}
                disabled={isSyncing}
              >
                <RefreshCw size={13} className={isSyncing ? 'spin' : ''} />
                <span>{isSyncing ? '동기화 중...' : '다시 동기화'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
