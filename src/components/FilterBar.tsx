import { Search, Trash2 } from './Icons';
import type { FilterTab, SortOption } from '../types/todo';

interface FilterBarProps {
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  counts: Record<FilterTab, number>;
  completedCount: number;
  onClearCompleted: () => void;
}

const TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'active', label: '진행중' },
  { id: 'completed', label: '완료' },
  { id: 'today', label: '오늘' },
  { id: 'upcoming', label: '예정(미래)' },
];

export function FilterBar({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  counts,
  completedCount,
  onClearCompleted,
}: FilterBarProps) {
  return (
    <section className="filter-bar" aria-label="목록 필터 및 검색">
      <div className="filter-tabs" role="tablist" aria-label="할 일 상태 필터">
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`filter-tab ${isSelected ? 'filter-tab--active' : ''}`}
              onClick={() => onTabChange(tab.id)}
            >
              <span>{tab.label}</span>
              <span className="filter-tab__badge">{counts[tab.id]}</span>
            </button>
          );
        })}
      </div>

      <div className="filter-controls">
        <div className="search-box">
          <Search size={15} className="search-box__icon" aria-hidden="true" />
          <input
            type="search"
            className="search-box__input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="할 일 또는 메모 검색..."
            aria-label="할 일 또는 메모 검색"
          />
        </div>

        <select
          className="sort-select"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          aria-label="정렬 기준"
        >
          <option value="dueAsc">예정일 빠른 순</option>
          <option value="dueDesc">예정일 늦은 순</option>
          <option value="createdDesc">최근 등록 순</option>
        </select>

        {completedCount > 0 && (
          <button
            type="button"
            className="btn btn--danger-ghost btn--sm"
            onClick={onClearCompleted}
            title="완료된 모든 항목을 삭제합니다"
          >
            <Trash2 size={14} />
            <span>완료 항목 삭제 ({completedCount})</span>
          </button>
        )}
      </div>
    </section>
  );
}
