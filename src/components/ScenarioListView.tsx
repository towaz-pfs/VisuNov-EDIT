/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { EditorDraft, PlayerPlaybackMode } from '../types';
import type { PlayerTargetConfig } from '../services/githubScenarioSync';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  FileText,
  Film,
  Globe,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';

type ListScope = 'active' | 'archived';
type SortKey = 'assetId' | 'title' | 'createdAt' | 'updatedAt';
type SortDirection = 'asc' | 'desc';

interface ScenarioListViewProps {
  drafts: EditorDraft[];
  activeDraftId: string | null;
  playerTarget: PlayerTargetConfig;
  draftsError: string | null;
  onPlayDraft: (draftId: string, mode?: PlayerPlaybackMode) => void;
  onOpenDraft: (draftId: string) => void;
  onToggleArchive: (draftId: string, archived: boolean) => Promise<boolean | void> | boolean | void;
  onDeleteDraft: (draftId: string) => void;
  onCreateNew: () => void;
  onOpenTargets: () => void;
  onExportAllJson: () => void;
  onExportDraftText: (draft: EditorDraft) => void;
  onImportFile: (file: File) => void;
}

function formatFullDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd} ${hh}:${min}`;
  } catch {
    return iso;
  }
}

export default function ScenarioListView({
  drafts,
  activeDraftId,
  playerTarget,
  draftsError,
  onPlayDraft,
  onOpenDraft,
  onToggleArchive,
  onDeleteDraft,
  onCreateNew,
  onOpenTargets,
  onExportAllJson,
  onExportDraftText,
  onImportFile,
}: ScenarioListViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scope, setScope] = useState<ListScope>('active');
  const [query, setQuery] = useState('');
  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('updatedAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lastArchivedInfo, setLastArchivedInfo] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const activeCount = useMemo(
    () => drafts.filter((d) => !d.archived).length,
    [drafts]
  );
  const archivedCount = useMemo(
    () => drafts.filter((d) => d.archived).length,
    [drafts]
  );

  const availableAssets = useMemo(() => {
    const set = new Set<string>();
    for (const d of drafts) {
      if (d.assetId) set.add(d.assetId);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [drafts]);

  const visibleDrafts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const filtered = drafts.filter((d) => {
      const matchesScope = scope === 'archived' ? d.archived : !d.archived;
      if (!matchesScope) return false;
      if (assetFilter !== 'ALL' && d.assetId !== assetFilter) return false;
      if (!trimmed) return true;
      return (
        d.title.toLowerCase().includes(trimmed) ||
        d.assetId.toLowerCase().includes(trimmed)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'assetId') {
        cmp = a.assetId.localeCompare(b.assetId, 'ja');
      } else if (sortKey === 'title') {
        cmp = a.title.localeCompare(b.title, 'ja');
      } else if (sortKey === 'createdAt') {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else {
        cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [drafts, scope, assetFilter, query, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'assetId' || key === 'title' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-teal-700" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
    );
  };

  const handleArchiveClick = async (draft: EditorDraft) => {
    setConfirmDeleteId(null);
    const ok = await onToggleArchive(draft.id, true);
    if (ok !== false) {
      setLastArchivedInfo({ id: draft.id, title: draft.title });
    }
  };

  const handleRestoreClick = async (draftId: string) => {
    setConfirmDeleteId(null);
    const ok = await onToggleArchive(draftId, false);
    if (ok !== false && lastArchivedInfo?.id === draftId) {
      setLastArchivedInfo(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            シナリオ一覧
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span>一覧 {activeCount} 件 · アーカイブ {archivedCount} 件 · ブラウザに自動保存</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenTargets}
              className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-900 hover:underline cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span>連携先: {playerTarget.label}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.txt,application/json,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportFile(file);
              }
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="JSONバックアップまたはビジュノベ用テキスト (.txt) を読み込む"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>インポート</span>
          </button>

          <button
            type="button"
            onClick={onExportAllJson}
            title="全シナリオと設定をJSONファイルでダウンロード"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>エクスポート</span>
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>新規作成</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs (一覧 / アーカイブ) + Search & Asset Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start"
          role="tablist"
          aria-label="表示切替"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'active'}
            onClick={() => {
              setScope('active');
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              scope === 'active'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>一覧</span>
            <span className="text-slate-400 font-normal">({activeCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={scope === 'archived'}
            onClick={() => {
              setScope('archived');
              setConfirmDeleteId(null);
              setLastArchivedInfo(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              scope === 'archived'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>アーカイブ</span>
            <span className="text-slate-400 font-normal">({archivedCount})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="タイトル・アセット名で検索"
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>

          <select
            value={assetFilter}
            onChange={(e) => setAssetFilter(e.target.value)}
            aria-label="アセットで絞り込み"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:border-teal-700"
          >
            <option value="ALL">すべてのアセット</option>
            {availableAssets.map((assetId) => (
              <option key={assetId} value={assetId}>
                {assetId}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline Undo Banner after Archiving */}
      {lastArchivedInfo && scope === 'active' && (
        <div className="px-4 py-3 rounded-xl bg-slate-900 text-white text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
          <span className="truncate">
            「{lastArchivedInfo.title}」をアーカイブしました。
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleRestoreClick(lastArchivedInfo.id)}
              className="font-semibold text-teal-300 hover:text-teal-200 underline cursor-pointer"
            >
              元に戻す
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('archived');
                setLastArchivedInfo(null);
              }}
              className="text-slate-300 hover:text-white underline cursor-pointer"
            >
              アーカイブを見る
            </button>
            <button
              type="button"
              onClick={() => setLastArchivedInfo(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="通知を閉じる"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {draftsError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          <span>{draftsError}</span>
        </div>
      )}

      {/* Table / Empty State */}
      {visibleDrafts.length === 0 ? (
        <div className="py-16 px-6 bg-white border border-slate-200 rounded-xl text-center space-y-2">
          {scope === 'archived' ? (
            <>
              <Archive className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {query || assetFilter !== 'ALL'
                  ? '条件に一致するアーカイブ済みシナリオはありません。'
                  : 'アーカイブされたシナリオはありません。'}
              </p>
              <p className="text-xs text-slate-500">
                一覧からシナリオをアーカイブすると、ここに移動して後から確認・復元できます。
              </p>
            </>
          ) : (
            <>
              <FileText className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {query || assetFilter !== 'ALL'
                  ? '条件に一致するシナリオが見つかりませんでした。'
                  : '表示するシナリオがありません。'}
              </p>
              {query || assetFilter !== 'ALL' ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setAssetFilter('ALL');
                  }}
                  className="mt-2 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  絞り込みを解除
                </button>
              ) : (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onCreateNew}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>アセットを選んで新規作成</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Desktop / Tablet Structured Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('assetId')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>アセット名</span>
                      {renderSortIcon('assetId')}
                    </button>
                  </th>
                  <th className="py-3 px-3 min-w-[180px]">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>タイトル</span>
                      {renderSortIcon('title')}
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('createdAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>作成日時</span>
                      {renderSortIcon('createdAt')}
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('updatedAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>更新日時</span>
                      {renderSortIcon('updatedAt')}
                    </button>
                  </th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {visibleDrafts.map((draft) => {
                  const isCurrent = draft.id === activeDraftId;
                  const isConfirmingDelete = confirmDeleteId === draft.id;

                  return (
                    <tr
                      key={draft.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {draft.assetId}
                      </td>
                      <td className="py-3.5 px-3 max-w-[320px]">
                        <button
                          type="button"
                          onClick={() => onOpenDraft(draft.id)}
                          className="group flex items-center gap-2 text-left max-w-full cursor-pointer"
                        >
                          <span className="font-semibold text-slate-900 group-hover:text-teal-800 truncate">
                            {draft.title}
                          </span>
                          {isCurrent && (
                            <span className="text-xs font-medium text-teal-700 shrink-0">
                              編集中
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatFullDateTime(draft.createdAt)}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatFullDateTime(draft.updatedAt)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                if (lastArchivedInfo?.id === draft.id) {
                                  setLastArchivedInfo(null);
                                }
                                onDeleteDraft(draft.id);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                            >
                              削除確定
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              中止
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPlayDraft(draft.id, 'standard')}
                              title="本番環境で再生"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>再生</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onPlayDraft(draft.id, 'cinema')}
                              title="シネマモードで再生 (?mode=cinema)"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            >
                              <Film className="w-3 h-3" />
                              <span>シネマ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenDraft(draft.id)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              開く
                            </button>

                            <button
                              type="button"
                              onClick={() => onExportDraftText(draft)}
                              aria-label={`${draft.title} をテキスト形式でダウンロード`}
                              title="ビジュノベ用テキスト (.txt) をダウンロード"
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">TXT</span>
                            </button>

                            {scope === 'active' ? (
                              <button
                                type="button"
                                onClick={() => handleArchiveClick(draft)}
                                title="アーカイブへ移動"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5" />
                                <span>アーカイブ</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRestoreClick(draft.id)}
                                title="一覧へ戻す"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
                              >
                                <ArchiveRestore className="w-3.5 h-3.5" />
                                <span>復元</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(draft.id)}
                              aria-label={`${draft.title} を削除`}
                              title="削除"
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-500 bg-white border border-slate-200 hover:text-red-700 hover:bg-red-50 hover:border-red-200 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">削除</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Card List */}
          <div className="md:hidden divide-y divide-slate-200">
            {visibleDrafts.map((draft) => {
              const isCurrent = draft.id === activeDraftId;
              const isConfirmingDelete = confirmDeleteId === draft.id;

              return (
                <div key={draft.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDraft(draft.id)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-xs font-medium text-slate-500 truncate">
                        {draft.assetId}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {draft.title}
                        </span>
                        {isCurrent && (
                          <span className="text-xs font-medium text-teal-700 shrink-0">
                            編集中
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 tabular-nums">
                    <div>
                      <span className="text-slate-400">作成: </span>
                      <span>{formatFullDateTime(draft.createdAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">更新: </span>
                      <span className="text-slate-700">{formatFullDateTime(draft.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            if (lastArchivedInfo?.id === draft.id) {
                              setLastArchivedInfo(null);
                            }
                            onDeleteDraft(draft.id);
                          }}
                          className="px-3 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg cursor-pointer"
                        >
                          完全に削除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-2 text-xs text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                        >
                          キャンセル
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onPlayDraft(draft.id, 'standard')}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>再生</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onPlayDraft(draft.id, 'cinema')}
                          title="シネマモードで再生 (?mode=cinema)"
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <Film className="w-3 h-3" />
                          <span>シネマ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDraft(draft.id)}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          開く
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportDraftText(draft)}
                          title="ビジュノベ用テキスト (.txt) をダウンロード"
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>TXT出力</span>
                        </button>
                        {scope === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleArchiveClick(draft)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>アーカイブ</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreClick(draft.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg cursor-pointer"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                            <span>一覧へ戻す</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(draft.id)}
                          aria-label={`${draft.title} を削除`}
                          title="削除"
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-500 bg-white border border-slate-200 hover:text-red-700 hover:bg-red-50 hover:border-red-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>削除</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
