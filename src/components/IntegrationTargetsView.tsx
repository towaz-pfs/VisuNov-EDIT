/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AssetSyncState } from '../types';
import {
  PLAYER_TARGET_LIST,
  PlayerTargetConfig,
  PlayerTargetId,
} from '../services/githubScenarioSync';
import {
  Check,
  ExternalLink,
  Globe,
  RefreshCw,
} from 'lucide-react';

interface IntegrationTargetsViewProps {
  activeTarget: PlayerTargetConfig;
  syncState: AssetSyncState;
  onSelectTarget: (targetId: PlayerTargetId) => void;
  onSyncNow: () => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '未同期';
  try {
    return new Date(iso).toLocaleString('ja-JP', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function IntegrationTargetsView({
  activeTarget,
  syncState,
  onSelectTarget,
  onSyncNow,
}: IntegrationTargetsViewProps) {
  const sourceLabel =
    syncState.source === 'github'
      ? `GitHub 最新同期 (${syncState.branch || 'main'})`
      : syncState.source === 'cache'
        ? 'キャッシュ済みデータ'
        : '内蔵アセット';

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            連携先
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            本番プレビューおよびアセット定義の取得先となるプレイヤー連携を管理します。
          </p>
        </div>

        <button
          type="button"
          onClick={onSyncNow}
          disabled={syncState.status === 'syncing'}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`}
          />
          <span>{syncState.status === 'syncing' ? '同期中...' : 'アセットを再同期'}</span>
        </button>
      </div>

      {/* Explicit Active Connection Banner */}
      <section className="bg-white border border-teal-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-teal-700 text-white rounded-md">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>現在連携中</span>
                </span>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {activeTarget.label}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                現在 <span className="font-semibold text-slate-900">{activeTarget.label}</span> と連携しています。プレビュー再生・起動リンク生成・アセット同期はすべてこの連携先を使用します。
              </p>
            </div>
          </div>

          <a
            href={activeTarget.playerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>プレイヤーを開く</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs">
          <div className="space-y-0.5">
            <dt className="text-slate-500">GitHub リポジトリ</dt>
            <dd className="font-mono font-semibold text-slate-800 truncate">
              {activeTarget.githubOwner}/{activeTarget.githubRepo}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-slate-500">プレイヤー URL</dt>
            <dd className="font-mono text-slate-700 truncate">{activeTarget.playerUrl}</dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-slate-500">アセット同期状態</dt>
            <dd className="text-slate-800 tabular-nums">
              {sourceLabel} · {syncState.scenarioCount}件
              {syncState.syncedAt ? ` (${formatDateTime(syncState.syncedAt)})` : ''}
            </dd>
          </div>
        </dl>

        {syncState.errorMessage && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {syncState.errorMessage}
          </p>
        )}
      </section>

      {/* Extensible Target Switcher List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">利用可能な連携先</h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {PLAYER_TARGET_LIST.length} 件登録済み
          </span>
        </div>

        <div className="space-y-2.5" role="radiogroup" aria-label="プレイヤー連携先">
          {PLAYER_TARGET_LIST.map((target) => {
            const isSelected = target.id === activeTarget.id;
            return (
              <button
                key={target.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectTarget(target.id)}
                className={`w-full text-left flex items-start gap-3.5 p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-teal-50/50 border-teal-700'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{target.label}</span>
                    {isSelected && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-100 text-teal-900 rounded-md">
                        連携中
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{target.description}</p>
                  <div className="text-xs font-mono text-slate-500 truncate">
                    {target.playerUrl}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 pt-1">
          ※ 将来的に他のプレイヤーやリポジトリを連携先として追加した場合、このタブから切り替えられる構成になっています。
        </p>
      </section>
    </main>
  );
}
