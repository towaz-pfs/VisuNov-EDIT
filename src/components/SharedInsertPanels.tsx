/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { CharacterConfig, ScenarioConfig } from '../types';
import {
  buildPlayerLaunchLinkTag,
  PlayerTargetConfig,
} from '../services/githubScenarioSync';
import {
  formatCrossAssetToken,
  parseCrossAssetToken,
  resolveCharacterWithSource,
  ResolvedCastMember,
} from '../utils/scriptLines';
import SafeImage from './SafeImage';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Link as LinkIcon,
  Package,
  Plus,
  Sparkles,
  Type,
  Users,
  X,
} from 'lucide-react';

export interface SolidColorSceneOption {
  key: '黒' | '白';
  label: string;
  swatch: string;
  text: string;
}

export const SOLID_COLOR_SCENES: readonly SolidColorSceneOption[] = [
  { key: '黒', label: '黒背景（暗転）', swatch: '#0f172a', text: '#ffffff' },
  { key: '白', label: '白背景（フラッシュ）', swatch: '#ffffff', text: '#0f172a' },
];

interface SharedSceneInsertPanelProps {
  scenarios: Record<string, ScenarioConfig>;
  activeAsset: ScenarioConfig;
  onInsertScene: (snippet: string) => void;
}

/**
 * Unified Scene & Backdrop insertion panel shared identically by Text Mode and Chat Mode.
 * Supports cross-asset guest backgrounds via `【シーン】（アセット名）シーン名`.
 */
export function SharedSceneInsertPanel({
  scenarios,
  activeAsset,
  onInsertScene,
}: SharedSceneInsertPanelProps) {
  const [sceneTelop, setSceneTelop] = useState('');
  const [browseAssetId, setBrowseAssetId] = useState<string>(activeAsset.id);

  useEffect(() => {
    setBrowseAssetId(activeAsset.id);
  }, [activeAsset.id]);

  const assetIds = useMemo(() => Object.keys(scenarios), [scenarios]);
  const browseAsset = scenarios[browseAssetId] || activeAsset;
  const isGuestAsset = browseAsset.id !== activeAsset.id;

  const scenes = useMemo(
    () => Object.entries(browseAsset.scenes || {}),
    [browseAsset]
  );

  const handleSelectScene = (sceneKey: string, isSolidColor = false) => {
    const cleanTelop = sceneTelop.trim();
    const sceneToken = isSolidColor
      ? sceneKey
      : formatCrossAssetToken(browseAsset.id, sceneKey, activeAsset.id);
    const snippet = cleanTelop
      ? `【シーン】${sceneToken}「${cleanTelop}」`
      : `【シーン】${sceneToken}`;
    onInsertScene(snippet);
    if (cleanTelop) {
      setSceneTelop('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Reference Asset Selector (Default = active asset; choose another for guest backgrounds) */}
      {assetIds.length > 1 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="shared-scene-asset-select"
              className="text-xs font-semibold text-slate-700"
            >
              参照アセット
            </label>
            {isGuestAsset && (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                ゲスト背景（自動付与）
              </span>
            )}
          </div>
          <select
            id="shared-scene-asset-select"
            value={browseAsset.id}
            onChange={(e) => setBrowseAssetId(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:border-teal-700 cursor-pointer"
          >
            <option value={activeAsset.id}>
              {activeAsset.id}（現在のアセット · {Object.keys(activeAsset.scenes || {}).length}件）
            </option>
            {assetIds
              .filter((id) => id !== activeAsset.id)
              .map((id) => (
                <option key={id} value={id}>
                  {id}（ゲスト · {Object.keys(scenarios[id].scenes || {}).length}件）
                </option>
              ))}
          </select>
        </div>
      )}

      {/* Optional Central Telop */}
      <div className="space-y-1.5">
        <label
          htmlFor="shared-scene-telop-input"
          className="block text-xs font-semibold text-slate-700"
        >
          中央テロップ（任意）
        </label>
        <input
          id="shared-scene-telop-input"
          type="text"
          value={sceneTelop}
          onChange={(e) => setSceneTelop(e.target.value)}
          placeholder="例: 第1話 はじまり（空欄なら背景のみ）"
          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
        />
      </div>

      {/* Browsed Asset Registered Scenes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5 min-w-0">
            <ImageIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">
              {browseAsset.id} のシーン背景{isGuestAsset ? '（ゲスト）' : ''}
            </span>
          </span>
          <span className="text-slate-500 tabular-nums shrink-0">{scenes.length} 件</span>
        </div>

        {scenes.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
            このアセットに登録されたシーンはありません。
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {scenes.map(([sceneKey, sceneUrl]) => {
              const token = formatCrossAssetToken(browseAsset.id, sceneKey, activeAsset.id);
              return (
                <button
                  key={`${browseAsset.id}-${sceneKey}`}
                  type="button"
                  onClick={() => handleSelectScene(sceneKey, false)}
                  className="group text-left rounded-lg border border-slate-200 overflow-hidden bg-white hover:border-teal-700 transition-colors cursor-pointer"
                >
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    <SafeImage
                      src={sceneUrl}
                      alt={sceneKey}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {sceneKey}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      【シーン】{token}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Built-in Solid Color Backdrops (黒 / 白) */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <div className="text-xs font-semibold text-slate-700">単色背景（共通演出）</div>
        <div className="grid grid-cols-2 gap-2.5">
          {SOLID_COLOR_SCENES.map((bg) => (
            <button
              key={bg.key}
              type="button"
              onClick={() => handleSelectScene(bg.key, true)}
              className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white hover:border-teal-700 transition-colors cursor-pointer text-left"
            >
              <span
                className="w-7 h-7 rounded border border-slate-300 shrink-0"
                style={{ backgroundColor: bg.swatch }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {bg.key}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{bg.label}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface SharedCastSelectorProps {
  scenarios: Record<string, ScenarioConfig>;
  activeAsset: ScenarioConfig;
  selectedCast: string[];
  maxCount?: number;
  compact?: boolean;
  onToggleMember: (castToken: string) => void;
}

/**
 * Shared cast picker supporting mixed selection across the active asset and guest assets
 * (`（アセット名）キャラ名`) with a live removable chip tray.
 */
export function SharedCastSelector({
  scenarios,
  activeAsset,
  selectedCast,
  maxCount = 4,
  compact = false,
  onToggleMember,
}: SharedCastSelectorProps) {
  const [browseAssetId, setBrowseAssetId] = useState<string>(activeAsset.id);

  useEffect(() => {
    setBrowseAssetId(activeAsset.id);
  }, [activeAsset.id]);

  const assetIds = useMemo(() => Object.keys(scenarios), [scenarios]);
  const browseAsset = scenarios[browseAssetId] || activeAsset;
  const isGuestAsset = browseAsset.id !== activeAsset.id;

  const characters = useMemo(
    () => Object.values(browseAsset.characters || {}),
    [browseAsset]
  );

  return (
    <div className="space-y-3">
      {/* Selected Cast Chip Tray (supports removing members across assets) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span className="font-semibold text-slate-700">
            登録人物から選択（複数可・上限{maxCount}人）
          </span>
          <span className="tabular-nums font-semibold text-teal-800">
            {selectedCast.length} / {maxCount}
            {selectedCast.length >= maxCount ? '（上限）' : ''}
          </span>
        </div>

        {selectedCast.length > 0 && (
          <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200">
            {selectedCast.map((token) => {
              const resolved = resolveCharacterWithSource(token, activeAsset.id, scenarios);
              const parsed = parseCrossAssetToken(token);
              const displayLabel = resolved?.char.displayName || parsed.name;
              const guestLabel =
                resolved?.isGuest ? resolved.sourceAssetId : parsed.assetId;
              return (
                <button
                  key={token}
                  type="button"
                  onClick={() => onToggleMember(token)}
                  title={`${token} を選択解除`}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 text-xs font-medium bg-white border border-teal-300 text-slate-800 rounded-full hover:border-red-300 hover:bg-red-50/50 transition-colors cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-full overflow-hidden bg-slate-100 shrink-0">
                    <SafeImage
                      src={resolved?.char.avatarUrl}
                      alt={displayLabel}
                      fallbackLabel={displayLabel}
                      fallbackColor={resolved?.char.color}
                      className="w-full h-full object-cover object-top"
                    />
                  </span>
                  <span className="truncate max-w-[140px]">
                    {guestLabel ? `（${guestLabel}）${displayLabel}` : displayLabel}
                  </span>
                  <X className="w-3 h-3 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Reference Asset Switcher */}
      {assetIds.length > 1 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-slate-600">
              表示するアセット
            </label>
            {isGuestAsset && (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                ゲスト出演（（{browseAsset.id}）付きで登録）
              </span>
            )}
          </div>
          <select
            value={browseAsset.id}
            onChange={(e) => setBrowseAssetId(e.target.value)}
            aria-label="登場人物の参照アセット"
            className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:border-teal-700 cursor-pointer"
          >
            <option value={activeAsset.id}>
              {activeAsset.id}（現在のアセット · {Object.keys(activeAsset.characters || {}).length}人）
            </option>
            {assetIds
              .filter((id) => id !== activeAsset.id)
              .map((id) => (
                <option key={id} value={id}>
                  {id}（ゲスト · {Object.keys(scenarios[id].characters || {}).length}人）
                </option>
              ))}
          </select>
        </div>
      )}

      {/* Character Grid */}
      {characters.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
          このアセットに登録されたキャラクターはありません。
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {characters.map((char) => {
            const castToken = formatCrossAssetToken(browseAsset.id, char.key, activeAsset.id);
            const isChecked = selectedCast.includes(castToken);
            const isAtLimit = !isChecked && selectedCast.length >= maxCount;
            return (
              <button
                key={`${browseAsset.id}-${char.key}`}
                type="button"
                disabled={isAtLimit}
                onClick={() => onToggleMember(castToken)}
                className={`flex items-center gap-2 ${
                  compact ? 'p-2 rounded-lg' : 'p-2 rounded-xl'
                } border text-left transition-colors ${
                  isChecked
                    ? 'bg-teal-50 border-teal-700 cursor-pointer'
                    : isAtLimit
                      ? 'bg-slate-50 border-slate-200 opacity-45 cursor-not-allowed'
                      : 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div
                  className={`${
                    compact ? 'w-7 h-7' : 'w-9 h-9'
                  } rounded-full overflow-hidden bg-slate-100 shrink-0`}
                >
                  <SafeImage
                    src={char.avatarUrl}
                    alt={char.displayName}
                    fallbackLabel={char.displayName}
                    fallbackColor={char.color}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {char.displayName || char.key}
                  </div>
                  {isGuestAsset && (
                    <div className="text-[10px] text-amber-700 truncate">
                      {browseAsset.id}
                    </div>
                  )}
                </div>
                {isChecked && <Check className="w-4 h-4 text-teal-700 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SharedStructureEffectsPanelProps {
  scenarios: Record<string, ScenarioConfig>;
  activeAsset: ScenarioConfig;
  playerTarget: PlayerTargetConfig;
  defaultTitle?: string;
  /** Optional list of character keys/tokens currently registered in 【登場人物】 to highlight & sort first */
  highlightedCharacterKeys?: string[];
  /** Whether asset switching tags can be inserted (true in Text Mode, false in fixed-asset Chat Mode) */
  allowAssetSwitch?: boolean;
  onInsertSnippet: (snippet: string) => void;
}

/**
 * Unified Structure & Effects panel shared identically by Text Mode and Chat Mode.
 * Includes the 2-step Spotlight picker (スポット開始 -> 登場人物を選択, including guests).
 */
export function SharedStructureEffectsPanel({
  scenarios,
  activeAsset,
  playerTarget,
  defaultTitle,
  highlightedCharacterKeys = [],
  allowAssetSwitch = false,
  onInsertSnippet,
}: SharedStructureEffectsPanelProps) {
  const [isSpotlightPickerOpen, setIsSpotlightPickerOpen] = useState(false);
  const [spotlightAssetId, setSpotlightAssetId] = useState<string>(activeAsset.id);
  const [titleInput, setTitleInput] = useState('');
  const [continueUrl, setContinueUrl] = useState('');
  const [copiedLaunchTag, setCopiedLaunchTag] = useState(false);

  useEffect(() => {
    setSpotlightAssetId(activeAsset.id);
  }, [activeAsset.id]);

  const playerLaunchLinkTag = useMemo(
    () => buildPlayerLaunchLinkTag(playerTarget),
    [playerTarget]
  );

  const handleCopyLaunchTag = async () => {
    try {
      await navigator.clipboard.writeText(playerLaunchLinkTag);
      setCopiedLaunchTag(true);
      window.setTimeout(() => setCopiedLaunchTag(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const assetIds = useMemo(() => Object.keys(scenarios), [scenarios]);

  const highlightedMembers = useMemo<ResolvedCastMember[]>(() => {
    const result: ResolvedCastMember[] = [];
    const seen = new Set<string>();
    for (const raw of highlightedCharacterKeys) {
      const resolved = resolveCharacterWithSource(raw, activeAsset.id, scenarios);
      if (!resolved) continue;
      const uid = `${resolved.sourceAssetId}::${resolved.char.key}`;
      if (!seen.has(uid)) {
        seen.add(uid);
        result.push(resolved);
      }
    }
    return result;
  }, [highlightedCharacterKeys, activeAsset.id, scenarios]);

  const highlightedUidSet = useMemo(
    () => new Set(highlightedMembers.map((m) => `${m.sourceAssetId}::${m.char.key}`)),
    [highlightedMembers]
  );

  const spotlightBrowseAsset = scenarios[spotlightAssetId] || activeAsset;

  // Characters available for Spotlight:
  // When viewing active asset, include on-stage guests from 【登場人物】 first + active asset characters;
  // when switched to another asset, show that asset's characters.
  const spotlightCharacters = useMemo<ResolvedCastMember[]>(() => {
    const list: ResolvedCastMember[] = [];
    const seen = new Set<string>();

    if (spotlightBrowseAsset.id === activeAsset.id) {
      for (const m of highlightedMembers) {
        const uid = `${m.sourceAssetId}::${m.char.key}`;
        if (!seen.has(uid)) {
          seen.add(uid);
          list.push(m);
        }
      }
    }

    for (const char of Object.values(spotlightBrowseAsset.characters || {})) {
      const uid = `${spotlightBrowseAsset.id}::${char.key}`;
      if (!seen.has(uid)) {
        seen.add(uid);
        list.push({
          char,
          sourceAssetId: spotlightBrowseAsset.id,
          isGuest: spotlightBrowseAsset.id !== activeAsset.id,
          castToken: formatCrossAssetToken(spotlightBrowseAsset.id, char.key, activeAsset.id),
        });
      }
    }

    return list;
  }, [spotlightBrowseAsset, activeAsset.id, highlightedMembers]);

  // Items available for display (current asset first; in Text Mode also include other assets' items)
  const displayItems = useMemo(() => {
    const result: {
      assetId: string;
      key: string;
      name: string;
      imageUrl: string;
      isCurrent: boolean;
    }[] = [];

    const sourceScenarios = allowAssetSwitch
      ? Object.values(scenarios)
      : [activeAsset];

    for (const scenario of sourceScenarios) {
      if (!scenario?.items) continue;
      for (const item of Object.values(scenario.items)) {
        result.push({
          assetId: scenario.id,
          key: item.key,
          name: item.name,
          imageUrl: item.imageUrl,
          isCurrent: scenario.id === activeAsset.id,
        });
      }
    }
    return result.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
  }, [scenarios, activeAsset, allowAssetSwitch]);

  const handleSelectSpotlightCharacter = (charKey: string) => {
    onInsertSnippet(`【スポット】${charKey}`);
    setIsSpotlightPickerOpen(false);
  };

  const handleInsertTitle = () => {
    const text = titleInput.trim() || defaultTitle?.trim() || '新しいタイトル';
    onInsertSnippet(`【タイトル】\n${text}`);
    setTitleInput('');
  };

  const handleInsertContinue = () => {
    const url = continueUrl.trim();
    const snippet = url ? `【続く】\n${url}` : '【続く】\nhttps://';
    onInsertSnippet(snippet);
    if (url) setContinueUrl('');
  };

  return (
    <div className="space-y-5">
      {/* 1. Spotlight Effect (Step 1: スポット開始 -> Step 2: 登場人物を選択) */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>スポット演出</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-expanded={isSpotlightPickerOpen}
            onClick={() => setIsSpotlightPickerOpen((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              isSpotlightPickerOpen
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'bg-teal-50/70 border-teal-300 text-teal-900 hover:bg-teal-50 hover:border-teal-600'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>スポット開始</span>
            {isSpotlightPickerOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSpotlightPickerOpen(false);
              onInsertSnippet('【スポット終了】');
            }}
            className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            【スポット終了】
          </button>
        </div>

        {/* Step 2: Choose Character to Spotlight */}
        {isSpotlightPickerOpen && (
          <div className="p-3 rounded-xl bg-slate-50 border border-teal-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-teal-900 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>スポットで登場させる人物を選択</span>
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {spotlightCharacters.length} 人
              </span>
            </div>

            {assetIds.length > 1 && (
              <select
                value={spotlightBrowseAsset.id}
                onChange={(e) => setSpotlightAssetId(e.target.value)}
                aria-label="スポット人物の参照アセット"
                className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:border-teal-700 cursor-pointer"
              >
                <option value={activeAsset.id}>
                  {activeAsset.id}（現在のアセット＋登場中ゲスト）
                </option>
                {assetIds
                  .filter((id) => id !== activeAsset.id)
                  .map((id) => (
                    <option key={id} value={id}>
                      {id}（ゲスト）
                    </option>
                  ))}
              </select>
            )}

            {spotlightCharacters.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                このアセットに登録された登場人物がありません。
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {spotlightCharacters.map((member) => {
                  const uid = `${member.sourceAssetId}::${member.char.key}`;
                  const isOnStage = highlightedUidSet.has(uid);
                  return (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => handleSelectSpotlightCharacter(member.char.key)}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:border-teal-700 hover:bg-teal-50/40 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                        <SafeImage
                          src={member.char.avatarUrl}
                          alt={member.char.displayName || member.char.key}
                          fallbackLabel={member.char.displayName || member.char.key}
                          fallbackColor={member.char.color}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {member.char.displayName || member.char.key}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {isOnStage ? '登場中 · ' : ''}
                          {member.isGuest ? `${member.sourceAssetId} · ` : ''}
                          {member.char.key}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Title Tag */}
      <div className="space-y-2 pt-4 border-t border-slate-200">
        <label
          htmlFor="shared-title-tag-input"
          className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
        >
          <Type className="w-3.5 h-3.5 text-slate-500" />
          <span>タイトルの挿入</span>
        </label>
        <div className="flex gap-2">
          <input
            id="shared-title-tag-input"
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder={defaultTitle ? `空欄なら「${defaultTitle}」` : 'エピソードタイトルを入力'}
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
          <button
            type="button"
            onClick={handleInsertTitle}
            className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            【タイトル】
          </button>
        </div>
      </div>

      {/* 3. Items */}
      {displayItems.length > 0 && (
        <div className="space-y-2 pt-4 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-slate-500" />
            <span>アイテム表示</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {displayItems.map((item) => (
              <button
                key={`${item.assetId}-${item.key}`}
                type="button"
                onClick={() => onInsertSnippet(`【アイテム】${item.key}`)}
                className="flex items-center gap-3 p-2 rounded-lg border border-slate-200 bg-white hover:border-teal-700 transition-colors cursor-pointer text-left"
              >
                <div className="w-10 h-10 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    fallbackLabel={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    【アイテム】{item.key}
                    {allowAssetSwitch ? ` · ${item.assetId}` : ''}
                  </div>
                </div>
                <Plus className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. End & Continue Tags */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <LinkIcon className="w-3.5 h-3.5 text-slate-500" />
          <span>終了・次回へ続く</span>
        </div>

        <button
          type="button"
          onClick={() => onInsertSnippet('【おわり】')}
          className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          【おわり】を挿入
        </button>

        <div className="flex gap-2">
          <input
            id="shared-continue-url-input"
            type="url"
            value={continueUrl}
            onChange={(e) => setContinueUrl(e.target.value)}
            placeholder="次話の記事URL (https://...)"
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
          <button
            type="button"
            onClick={handleInsertContinue}
            className="px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            【続く】挿入
          </button>
        </div>
      </div>

      {/* 4.5. Player Auto-Launch HTML Link Tag (Matches Selected Player Target) */}
      <div className="space-y-2.5 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 text-teal-700" />
            <span>プレイヤー起動リンク（HTML）</span>
          </span>
          <span className="text-[11px] font-mono text-slate-500 truncate">
            {playerTarget.label}
          </span>
        </div>

        <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600 break-all leading-relaxed select-all">
          {playerLaunchLinkTag}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onInsertSnippet(playerLaunchLinkTag)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>起動リンクタグを挿入</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLaunchTag}
            title="起動リンクタグをコピー"
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedLaunchTag ? (
              <>
                <Check className="w-3.5 h-3.5 text-teal-700" />
                <span className="text-teal-700">コピー済</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>コピー</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 5. Asset Tag / Active Asset Status */}
      <div className="space-y-2 pt-4 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span>{allowAssetSwitch ? 'アセット切替タグ' : '使用中のアセット'}</span>
        </div>

        {allowAssetSwitch ? (
          <div className="flex flex-wrap gap-1.5">
            {assetIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onInsertSnippet(`【${id}】`)}
                className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  id === activeAsset.id
                    ? 'border-teal-700 bg-teal-50 text-teal-900 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                【{id}】
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-600">現在のシナリオアセット</span>
            <span className="font-semibold text-slate-900 truncate max-w-[60%]">
              {activeAsset.id}（固定）
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
