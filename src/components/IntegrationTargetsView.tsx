/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { AssetSyncState } from '../types';
import {
  CustomPlayerTargetInput,
  parseAccountOrUrlInput,
  PlayerTargetConfig,
  PlayerTargetId,
} from '../services/githubScenarioSync';
import {
  Check,
  Download,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';

interface IntegrationTargetsViewProps {
  targets: PlayerTargetConfig[];
  activeTarget: PlayerTargetConfig;
  syncState: AssetSyncState;
  onSelectTarget: (targetId: PlayerTargetId) => void;
  onAddCustomTarget: (input: CustomPlayerTargetInput) => { ok: boolean; error?: string };
  onDeleteCustomTarget: (targetId: PlayerTargetId) => void;
  onExportTargetsJson: () => void;
  onImportJson: (file: File) => void;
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
  targets,
  activeTarget,
  syncState,
  onSelectTarget,
  onAddCustomTarget,
  onDeleteCustomTarget,
  onExportTargetsJson,
  onImportJson,
  onSyncNow,
}: IntegrationTargetsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [accountInput, setAccountInput] = useState<string>('');
  const [repoInput, setRepoInput] = useState<string>('VisuNov');
  const [repoTouched, setRepoTouched] = useState<boolean>(false);
  const [labelInput, setLabelInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sourceLabel =
    syncState.source === 'github'
      ? `GitHub 最新同期 (${syncState.branch || 'main'})`
      : syncState.source === 'cache'
        ? 'キャッシュ済みデータ'
        : '内蔵アセット';

  const customCount = useMemo(
    () => targets.filter((t) => t.isCustom).length,
    [targets]
  );

  const previewTarget = useMemo(() => {
    const parsed = parseAccountOrUrlInput(accountInput);
    const owner = parsed.githubOwner.trim();
    if (!owner) return null;
    const repo =
      (repoInput.trim() || parsed.githubRepo || 'VisuNov').replace(/^\/+|\/+$/g, '') ||
      'VisuNov';
    return {
      owner,
      repo,
      playerUrl: `https://${owner}.github.io/${repo}/`,
    };
  }, [accountInput, repoInput]);

  const handleAccountChange = (value: string) => {
    setAccountInput(value);
    setFormError(null);
    const parsed = parseAccountOrUrlInput(value);
    if (parsed.githubRepo && !repoTouched) {
      setRepoInput(parsed.githubRepo);
    }
  };

  const handleRepoChange = (value: string) => {
    setRepoInput(value);
    setRepoTouched(value.trim().length > 0);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = onAddCustomTarget({
      githubOwner: accountInput,
      githubRepo: repoInput.trim() || undefined,
      label: labelInput.trim() || undefined,
    });
    if (!result.ok) {
      setFormError(result.error || '連携先の登録に失敗しました。');
      return;
    }
    setAccountInput('');
    setRepoInput('VisuNov');
    setRepoTouched(false);
    setLabelInput('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
    }
    e.target.value = '';
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="連携先JSONまたはバックアップJSONを読み込み"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>インポート</span>
          </button>

          <button
            type="button"
            onClick={onExportTargetsJson}
            title="登録済みの連携先をJSONファイルとして書き出し"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>JSON書き出し</span>
          </button>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncState.status === 'syncing'}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-4 h-4 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`}
            />
            <span>{syncState.status === 'syncing' ? '同期中...' : 'アセットを再同期'}</span>
          </button>
        </div>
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

      {/* Manual Account Registration Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            連携先アカウントを手動登録
          </h3>
          <p className="text-xs text-slate-600">
            GitHubアカウント名（または <span className="font-mono">アカウント名/リポジトリ名</span>・GitHub URL）を入力して連携先を追加できます。登録した連携先はブラウザに保存され、JSONのエクスポート／インポートにも対応します。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 space-y-1.5">
              <label
                htmlFor="custom-target-account"
                className="block text-xs font-semibold text-slate-700"
              >
                GitHubアカウント名 <span className="text-rose-600">*</span>
              </label>
              <input
                id="custom-target-account"
                type="text"
                value={accountInput}
                onChange={(e) => handleAccountChange(e.target.value)}
                placeholder="例: my-account または owner/repo"
                autoComplete="off"
                spellCheck={false}
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label
                htmlFor="custom-target-repo"
                className="block text-xs font-semibold text-slate-700"
              >
                リポジトリ名
              </label>
              <input
                id="custom-target-repo"
                type="text"
                value={repoInput}
                onChange={(e) => handleRepoChange(e.target.value)}
                placeholder="VisuNov"
                autoComplete="off"
                spellCheck={false}
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label
                htmlFor="custom-target-label"
                className="block text-xs font-semibold text-slate-700"
              >
                表示名（任意）
              </label>
              <input
                id="custom-target-label"
                type="text"
                value={labelInput}
                onChange={(e) => {
                  setLabelInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="未入力時は自動設定"
                autoComplete="off"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
              />
            </div>
          </div>

          {previewTarget && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              <span>
                リポジトリ:{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {previewTarget.owner}/{previewTarget.repo}
                </span>
              </span>
              <span className="truncate">
                プレイヤーURL:{' '}
                <span className="font-mono text-slate-800">{previewTarget.playerUrl}</span>
              </span>
            </div>
          )}

          {formError && (
            <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={!accountInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>登録して連携</span>
            </button>
          </div>
        </form>
      </section>

      {/* Extensible Target Switcher List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">利用可能な連携先</h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {targets.length} 件登録済み
            {customCount > 0 ? `（手動登録 ${customCount} 件）` : ''}
          </span>
        </div>

        <div className="space-y-2.5" role="radiogroup" aria-label="プレイヤー連携先">
          {targets.map((target) => {
            const isSelected = target.id === activeTarget.id;
            const isConfirmingDelete = confirmDeleteId === target.id;
            return (
              <div
                key={target.id}
                className={`flex items-start gap-2 p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-teal-50/50 border-teal-700'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onSelectTarget(target.id);
                  }}
                  className="flex-1 min-w-0 text-left flex items-start gap-3.5 cursor-pointer"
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
                      <span className="text-sm font-bold text-slate-900">
                        {target.label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[11px] font-semibold rounded-md border ${
                          target.isCustom
                            ? 'bg-slate-100 text-slate-700 border-slate-200'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {target.isCustom ? '手動登録' : '標準'}
                      </span>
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

                {target.isCustom && (
                  <div className="shrink-0 flex items-center gap-1.5 pt-0.5">
                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteCustomTarget(target.id);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors cursor-pointer"
                        >
                          削除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          中止
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(target.id)}
                        title={`「${target.label}」を削除`}
                        aria-label={`「${target.label}」を削除`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 pt-1">
          ※ 手動登録した連携先は「JSON書き出し」だけでなく、シナリオ一覧の全体バックアップJSONにも自動的に含まれます。
        </p>
      </section>
    </main>
  );
}
