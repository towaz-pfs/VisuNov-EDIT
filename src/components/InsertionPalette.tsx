/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ScenarioConfig } from '../types';
import type { PlayerTargetConfig } from '../services/githubScenarioSync';
import {
  formatCrossAssetToken,
  parseCrossAssetToken,
  resolveCharacterWithSource,
} from '../utils/scriptLines';
import SafeImage from './SafeImage';
import {
  SharedSceneInsertPanel,
  SharedStructureEffectsPanel,
} from './SharedInsertPanels';
import { Check, Users, X } from 'lucide-react';

export type InsertMode = 'line' | 'inline' | 'title-block';

interface InsertionPaletteProps {
  scenarios: Record<string, ScenarioConfig>;
  activeAssetId: string;
  playerTarget: PlayerTargetConfig;
  defaultTitle?: string;
  onChangeActiveAsset: (assetId: string) => void;
  onInsert: (snippet: string, options?: { mode?: InsertMode; cursorOffsetFromEnd?: number }) => void;
}

type PaletteTab = 'characters' | 'scenes' | 'structure';

export default function InsertionPalette({
  scenarios,
  activeAssetId,
  playerTarget,
  defaultTitle,
  onChangeActiveAsset,
  onInsert,
}: InsertionPaletteProps) {
  const [activeTab, setActiveTab] = useState<PaletteTab>('characters');
  const [selectedCast, setSelectedCast] = useState<string[]>([]);
  const [browseCharAssetId, setBrowseCharAssetId] = useState<string>(activeAssetId);

  const assetIds = useMemo(() => Object.keys(scenarios), [scenarios]);
  const activeAsset = scenarios[activeAssetId] || scenarios[assetIds[0]];

  useEffect(() => {
    if (activeAsset) {
      setBrowseCharAssetId(activeAsset.id);
    }
  }, [activeAsset?.id]);

  const browseCharAsset = scenarios[browseCharAssetId] || activeAsset;
  const isBrowsingGuestChars = Boolean(
    activeAsset && browseCharAsset && browseCharAsset.id !== activeAsset.id
  );

  const displayedCharacters = useMemo(
    () => (browseCharAsset ? Object.values(browseCharAsset.characters) : []),
    [browseCharAsset]
  );

  const toggleCastMember = (memberToken: string) => {
    setSelectedCast((prev) => {
      if (prev.includes(memberToken)) {
        return prev.filter((item) => item !== memberToken);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), memberToken];
      }
      return [...prev, memberToken];
    });
  };

  const handleInsertCast = () => {
    if (selectedCast.length === 0) return;
    onInsert(`【登場人物】${selectedCast.join('、')}`, { mode: 'line' });
  };

  const handleInsertSimultaneousDialogue = () => {
    if (selectedCast.length === 0) return;
    // Dialogue speaker lines do not need cross-asset parentheses
    const bareNames = selectedCast.map((token) => parseCrossAssetToken(token).name);
    onInsert(`${bareNames.join('、')}: `, { mode: 'line' });
  };

  if (!activeAsset) {
    return (
      <div className="p-6 text-sm text-slate-500">
        利用可能なアセットがありません。上部から同期を行ってください。
      </div>
    );
  }

  return (
    <aside className="flex flex-col h-full bg-white">
      {/* Asset Selector Bar */}
      <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="palette-asset-select" className="text-xs font-semibold text-slate-600">
            現在のアセット
          </label>
          <button
            type="button"
            onClick={() => onInsert(`【${activeAsset.id}】`, { mode: 'line' })}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline cursor-pointer whitespace-nowrap"
          >
            【{activeAsset.id}】を本文に挿入
          </button>
        </div>

        <select
          id="palette-asset-select"
          value={activeAsset.id}
          onChange={(e) => {
            onChangeActiveAsset(e.target.value);
            setSelectedCast([]);
          }}
          className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:border-teal-700 cursor-pointer"
        >
          {assetIds.map((id) => (
            <option key={id} value={id}>
              {id}（役名 {Object.keys(scenarios[id].characters).length} / シーン{' '}
              {Object.keys(scenarios[id].scenes).length}）
            </option>
          ))}
        </select>

        {/* Segmented Category Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'characters'}
            onClick={() => setActiveTab('characters')}
            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'characters'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            役名・セリフ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scenes'}
            onClick={() => setActiveTab('scenes')}
            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'scenes'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            シーン・背景
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'structure'}
            onClick={() => setActiveTab('structure')}
            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'structure'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            構造・演出
          </button>
        </div>
      </div>

      {/* Scrollable Palette Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* TAB 1: CHARACTERS */}
        {activeTab === 'characters' && (
          <>
            {/* Multi-select Cast & Simultaneous Dialogue Bar */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  登場人物の選択（最大4名）
                </span>
                <span className="text-slate-500 tabular-nums">{selectedCast.length} / 4</span>
              </div>

              {selectedCast.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCast.map((token) => {
                    const resolved = resolveCharacterWithSource(token, activeAsset.id, scenarios);
                    const parsed = parseCrossAssetToken(token);
                    const label = resolved?.char.displayName || parsed.name;
                    const guestAsset = resolved?.isGuest ? resolved.sourceAssetId : parsed.assetId;
                    return (
                      <button
                        key={token}
                        type="button"
                        onClick={() => toggleCastMember(token)}
                        title={`${token} を選択解除`}
                        className="inline-flex items-center gap-1 pl-1 pr-1.5 py-0.5 text-[11px] font-medium bg-white border border-teal-300 text-slate-800 rounded-full hover:border-red-300 hover:bg-red-50/50 transition-colors cursor-pointer"
                      >
                        <span className="w-4 h-4 rounded-full overflow-hidden bg-slate-100 shrink-0">
                          <SafeImage
                            src={resolved?.char.avatarUrl}
                            alt={label}
                            fallbackLabel={label}
                            fallbackColor={resolved?.char.color}
                            className="w-full h-full object-cover object-top"
                          />
                        </span>
                        <span className="truncate max-w-[140px]">
                          {guestAsset ? `（${guestAsset}）${label}` : label}
                        </span>
                        <X className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  下のチェックで選ぶと【登場人物】（ゲスト混在可）や同時発話をまとめて挿入できます
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedCast.length === 0}
                  onClick={handleInsertCast}
                  className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  【登場人物】を挿入
                </button>
                <button
                  type="button"
                  disabled={selectedCast.length < 2}
                  onClick={handleInsertSimultaneousDialogue}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  同時発話
                </button>
                {selectedCast.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCast([])}
                    className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    解除
                  </button>
                )}
              </div>
            </div>

            {/* Reference Asset Switcher (Current Asset or Guest Asset) */}
            {assetIds.length > 1 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="palette-char-browse-asset"
                    className="text-xs font-semibold text-slate-700"
                  >
                    表示するアセット
                  </label>
                  {isBrowsingGuestChars && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                      ゲスト出演（（{browseCharAsset.id}）自動付与）
                    </span>
                  )}
                </div>
                <select
                  id="palette-char-browse-asset"
                  value={browseCharAsset.id}
                  onChange={(e) => setBrowseCharAssetId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:border-teal-700 cursor-pointer"
                >
                  <option value={activeAsset.id}>
                    {activeAsset.id}（現在のアセット · {Object.keys(activeAsset.characters).length}人）
                  </option>
                  {assetIds
                    .filter((id) => id !== activeAsset.id)
                    .map((id) => (
                      <option key={id} value={id}>
                        {id}（ゲスト · {Object.keys(scenarios[id].characters).length}人）
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Character List (Active or Guest Asset) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {isBrowsingGuestChars
                    ? 'チェックでゲスト登場人物に追加 / クリックで「役名: 」挿入'
                    : 'クリックで「役名: 」をカーソル位置へ挿入'}
                </span>
                <button
                  type="button"
                  onClick={() => onInsert('', { mode: 'line' })}
                  className="text-slate-600 hover:text-slate-900 hover:underline cursor-pointer whitespace-nowrap ml-2 shrink-0"
                >
                  ナレーション改行
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {displayedCharacters.map((char) => {
                  const castToken = formatCrossAssetToken(
                    browseCharAsset.id,
                    char.key,
                    activeAsset.id
                  );
                  const isChecked = selectedCast.includes(castToken);
                  return (
                    <div
                      key={`${browseCharAsset.id}-${char.key}`}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border transition-colors ${
                        isChecked
                          ? 'border-teal-700 bg-teal-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {/* Cast Toggle Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleCastMember(castToken)}
                        aria-label={`${castToken} を登場人物に選択`}
                        title={`【登場人物】に「${castToken}」を追加`}
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'border-slate-300 bg-white hover:border-slate-400'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </button>

                      {/* Main Character Insert Button (always bare `役名: ` without parentheses) */}
                      <button
                        type="button"
                        onClick={() => onInsert(`${char.key}: `, { mode: 'line' })}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                          <SafeImage
                            src={char.avatarUrl}
                            alt={char.displayName || char.key}
                            fallbackLabel={char.displayName || char.key}
                            fallbackColor={char.color}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: char.color }}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {char.displayName || char.key}
                            </span>
                            {isBrowsingGuestChars && (
                              <span className="px-1.5 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded shrink-0">
                                {browseCharAsset.id}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-mono truncate">
                            {isBrowsingGuestChars
                              ? `登場人物: ${castToken} / セリフ: ${char.key}:`
                              : `${char.key}:`}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB 2: SCENES (Shared with Chat Mode, supports guest backgrounds) */}
        {activeTab === 'scenes' && (
          <SharedSceneInsertPanel
            scenarios={scenarios}
            activeAsset={activeAsset}
            onInsertScene={(snippet) => onInsert(snippet, { mode: 'line' })}
          />
        )}

        {/* TAB 3: STRUCTURE & EFFECTS (Shared with Chat Mode, supports guest spotlight) */}
        {activeTab === 'structure' && (
          <SharedStructureEffectsPanel
            scenarios={scenarios}
            activeAsset={activeAsset}
            playerTarget={playerTarget}
            defaultTitle={defaultTitle}
            highlightedCharacterKeys={selectedCast}
            allowAssetSwitch
            onInsertSnippet={(snippet) => onInsert(snippet, { mode: 'line' })}
          />
        )}
      </div>
    </aside>
  );
}
