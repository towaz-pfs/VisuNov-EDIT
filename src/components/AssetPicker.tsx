/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { AssetSyncState, CharacterConfig, ScenarioConfig } from '../types';
import type { PlayerTargetConfig } from '../services/githubScenarioSync';
import SafeImage from './SafeImage';
import { ArrowRight, Globe, RefreshCw, Search } from 'lucide-react';

interface AssetPickerProps {
  scenarios: Record<string, ScenarioConfig>;
  syncState: AssetSyncState;
  playerTarget: PlayerTargetConfig;
  isCreatingDraft: boolean;
  draftsError: string | null;
  onSelectAssetForNewDraft: (assetId: string) => void;
  onSyncNow: () => void;
  onOpenTargets: () => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '未同期';
  try {
    const date = new Date(iso);
    return date.toLocaleString('ja-JP', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AssetPicker({
  scenarios,
  syncState,
  playerTarget,
  isCreatingDraft,
  draftsError,
  onSelectAssetForNewDraft,
  onSyncNow,
  onOpenTargets,
}: AssetPickerProps) {
  const [query, setQuery] = useState('');

  const assetList = useMemo<ScenarioConfig[]>(() => {
    const list: ScenarioConfig[] = Object.values(scenarios);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return list;

    return list.filter((asset) => {
      if (asset.id.toLowerCase().includes(trimmed)) return true;
      if (asset.name && asset.name.toLowerCase().includes(trimmed)) return true;
      const chars: CharacterConfig[] = Object.values(asset.characters);
      const charMatch = chars.some(
        (c) =>
          c.key.toLowerCase().includes(trimmed) ||
          c.displayName.toLowerCase().includes(trimmed)
      );
      if (charMatch) return true;
      return Object.keys(asset.scenes).some((s) => s.toLowerCase().includes(trimmed));
    });
  }, [scenarios, query]);

  const sourceLabel =
    syncState.source === 'github'
      ? `GitHub 最新同期 (${syncState.branch || 'main'})`
      : syncState.source === 'cache'
        ? 'キャッシュ済みデータ'
        : '内蔵アセット';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Section 1: Asset Selection Header */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              アセットを選んで執筆を開始
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <button
                type="button"
                onClick={onOpenTargets}
                className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-900 hover:underline cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>連携先: {playerTarget.label}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>登録アセット {Object.keys(scenarios).length} 件</span>
              {syncState.syncedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>最終同期 {formatDateTime(syncState.syncedAt)}</span>
                </>
              )}
            </div>
            {syncState.errorMessage && (
              <p className="text-xs text-amber-700 pt-1">{syncState.errorMessage}</p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="アセット・キャラ・シーン名で絞り込み"
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
              />
            </div>

            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncState.status === 'syncing'}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span>{syncState.status === 'syncing' ? '同期中...' : 'GitHubから再同期'}</span>
            </button>
          </div>
        </div>

        {draftsError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {draftsError}
          </div>
        )}

        {/* Asset Grid */}
        {assetList.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-slate-300 rounded-xl bg-white">
            <p className="text-sm text-slate-600">
              「{query}」に一致するアセットが見つかりませんでした。
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-3 text-sm font-medium text-teal-700 hover:underline cursor-pointer"
            >
              絞り込みを解除
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {assetList.map((asset) => {
              const sceneEntries = Object.entries(asset.scenes);
              const coverUrl =
                asset.scenes['標準'] || (sceneEntries.length > 0 ? sceneEntries[0][1] : '');
              const characters: CharacterConfig[] = Object.values(asset.characters);
              const itemCount = asset.items ? Object.keys(asset.items).length : 0;

              return (
                <button
                  key={asset.id}
                  type="button"
                  disabled={isCreatingDraft}
                  onClick={() => onSelectAssetForNewDraft(asset.id)}
                  className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-400 disabled:opacity-60 transition-colors flex flex-col cursor-pointer"
                >
                  {/* 16:9 Scene Backdrop Preview */}
                  <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                    <SafeImage
                      src={coverUrl}
                      alt={`${asset.id} の代表背景`}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
                      <h2 className="text-base font-bold text-white leading-snug truncate">
                        {asset.id}
                      </h2>
                      <ArrowRight className="w-4 h-4 text-white/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                  </div>

                  {/* Asset Metadata & Cast Strip */}
                  <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                    <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span>役名 {characters.length}</span>
                      <span aria-hidden="true">·</span>
                      <span>シーン {sceneEntries.length}</span>
                      {itemCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>アイテム {itemCount}</span>
                        </>
                      )}
                    </div>

                    {characters.length > 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-2">
                          {characters.slice(0, 5).map((char) => (
                            <div
                              key={char.key}
                              className="w-8 h-8 rounded-full overflow-hidden border-2 border-white bg-slate-100 shrink-0"
                              title={char.displayName || char.key}
                            >
                              <SafeImage
                                src={char.avatarUrl}
                                alt={char.displayName || char.key}
                                fallbackLabel={char.displayName || char.key}
                                fallbackColor={char.color}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                          ))}
                          {characters.length > 5 && (
                            <span className="pl-3.5 text-xs text-slate-500 tabular-nums">
                              +{characters.length - 5}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 truncate max-w-[140px]">
                          {characters
                            .slice(0, 3)
                            .map((c) => c.displayName || c.key)
                            .join('、')}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">登録キャラクターなし</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
