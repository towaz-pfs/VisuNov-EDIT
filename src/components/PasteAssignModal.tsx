/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CharacterConfig, ItemConfig } from '../types';
import SafeImage from './SafeImage';
import { SOLID_COLOR_SCENES } from './SharedInsertPanels';
import {
  ArrowLeftRight,
  Ban,
  Check,
  ClipboardPaste,
  ListChecks,
  Package,
  Plus,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';

export type LineAssignment =
  | { kind: 'unassigned' }
  | { kind: 'character'; speakerKey: string }
  | { kind: 'narration' }
  | { kind: 'raw' }
  | { kind: 'title' }
  | { kind: 'scene'; sceneKey: string }
  | { kind: 'spotlight'; speakerKey: string }
  | { kind: 'spotlight-end' }
  | { kind: 'item'; itemKey: string }
  | { kind: 'end' }
  | { kind: 'skip' };

interface PasteLineItem {
  id: number;
  text: string;
  assignment: LineAssignment;
}

type TwoPersonMode = 'alternate' | 'per-line';

interface PasteAssignModalProps {
  isOpen: boolean;
  initialText: string;
  activeCastCharacters: CharacterConfig[];
  assetScenes: [string, string][];
  assetItems: ItemConfig[];
  onClose: () => void;
  onOpenCastSheet: () => void;
  onConfirmInsert: (
    snippets: string[],
    nextSpeakerState?: { selectedSpeaker?: string; alternatePair?: [string, string] }
  ) => void;
}

function splitNonEmptyLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function formatLineOutput(text: string, assignment: LineAssignment): string | null {
  switch (assignment.kind) {
    case 'character':
      return `${assignment.speakerKey}: ${text}`;
    case 'narration':
      return text;
    case 'raw':
      return text;
    case 'title':
      return `【タイトル】\n${text}`;
    case 'scene':
      return `【シーン】${assignment.sceneKey}「${text}」`;
    case 'spotlight':
      return `【スポット】${assignment.speakerKey}`;
    case 'spotlight-end':
      return '【スポット終了】';
    case 'item':
      return `【アイテム】${assignment.itemKey}`;
    case 'end':
      return '【おわり】';
    case 'skip':
    case 'unassigned':
    default:
      return null;
  }
}

function buildAlternatingItems(
  rawLines: string[],
  firstSpeakerKey: string,
  secondSpeakerKey: string
): PasteLineItem[] {
  return rawLines.map((text, idx) => ({
    id: idx,
    text,
    assignment: {
      kind: 'character',
      speakerKey: idx % 2 === 0 ? firstSpeakerKey : secondSpeakerKey,
    },
  }));
}

export default function PasteAssignModal({
  isOpen,
  initialText,
  activeCastCharacters,
  assetScenes,
  assetItems,
  onClose,
  onOpenCastSheet,
  onConfirmInsert,
}: PasteAssignModalProps) {
  const castCount = activeCastCharacters.length;

  const [step, setStep] = useState<'input' | 'assign'>('input');
  const [rawInputText, setRawInputText] = useState('');
  const [clipboardError, setClipboardError] = useState<string | null>(null);

  const [twoPersonMode, setTwoPersonMode] = useState<TwoPersonMode>('alternate');
  const [firstSpeakerKey, setFirstSpeakerKey] = useState<string>('');
  const [items, setItems] = useState<PasteLineItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [showOtherTray, setShowOtherTray] = useState<boolean>(false);

  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const inputAreaRef = useRef<HTMLTextAreaElement | null>(null);

  const initializeFromText = (text: string) => {
    const lines = splitNonEmptyLines(text);
    setRawInputText(text);
    setClipboardError(null);
    setShowOtherTray(false);

    if (lines.length === 0) {
      setItems([]);
      setStep('input');
      setActiveIndex(0);
      return;
    }

    if (castCount === 1) {
      const soloKey = activeCastCharacters[0].key;
      setItems(
        lines.map((lineText, idx) => ({
          id: idx,
          text: lineText,
          assignment: { kind: 'character', speakerKey: soloKey },
        }))
      );
      setActiveIndex(0);
      setStep('assign');
      return;
    }

    if (castCount === 2) {
      const first = activeCastCharacters[0].key;
      const second = activeCastCharacters[1].key;
      setTwoPersonMode('alternate');
      setFirstSpeakerKey(first);
      setItems(buildAlternatingItems(lines, first, second));
      setActiveIndex(0);
      setStep('assign');
      return;
    }

    // 3+ characters (or 0 characters): automatically per-line one-click assignment
    setItems(
      lines.map((lineText, idx) => ({
        id: idx,
        text: lineText,
        assignment: { kind: 'unassigned' },
      }))
    );
    setActiveIndex(0);
    setStep('assign');
  };

  useEffect(() => {
    if (!isOpen) return;
    initializeFromText(initialText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialText, castCount]);

  useEffect(() => {
    if (isOpen && step === 'input') {
      requestAnimationFrame(() => {
        inputAreaRef.current?.focus();
      });
    }
  }, [isOpen, step]);

  // Smoothly scroll the currently active line into view during per-line assignment
  const isPerLineUI =
    castCount >= 3 || castCount === 0 || (castCount === 2 && twoPersonMode === 'per-line');

  useEffect(() => {
    if (!isOpen || step !== 'assign' || !isPerLineUI) return;
    const node = itemRefs.current[activeIndex];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeIndex, isOpen, step, isPerLineUI]);

  const charByKey = useMemo(() => {
    const map = new Map<string, CharacterConfig>();
    for (const c of activeCastCharacters) {
      map.set(c.key, c);
    }
    return map;
  }, [activeCastCharacters]);

  if (!isOpen) return null;

  const handleReadClipboardInModal = async () => {
    setClipboardError(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        setClipboardError('このブラウザでは自動取得できません。下の枠に長押し等で貼り付けてください。');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        setClipboardError('クリップボードにテキストが見つかりませんでした。');
        return;
      }
      initializeFromText(clipText);
    } catch {
      setClipboardError('クリップボードの読み取りが許可されませんでした。下の枠に直接貼り付けてください。');
    }
  };

  const handleSelectTwoPersonMode = (mode: TwoPersonMode) => {
    setTwoPersonMode(mode);
    setShowOtherTray(false);
    if (castCount !== 2) return;

    const lines = items.map((it) => it.text);
    if (mode === 'alternate') {
      const first =
        firstSpeakerKey && activeCastCharacters.some((c) => c.key === firstSpeakerKey)
          ? firstSpeakerKey
          : activeCastCharacters[0].key;
      const second =
        activeCastCharacters.find((c) => c.key !== first)?.key || activeCastCharacters[1].key;
      setFirstSpeakerKey(first);
      setItems(buildAlternatingItems(lines, first, second));
    } else {
      setItems(
        lines.map((lineText, idx) => ({
          id: idx,
          text: lineText,
          assignment: { kind: 'unassigned' },
        }))
      );
      setActiveIndex(0);
    }
  };

  const handleChooseFirstSpeaker = (starterKey: string) => {
    if (castCount !== 2) return;
    const secondKey =
      activeCastCharacters.find((c) => c.key !== starterKey)?.key || activeCastCharacters[0].key;
    setFirstSpeakerKey(starterKey);
    setItems((prev) => {
      let turn = 0;
      return prev.map((it) => {
        if (it.assignment.kind === 'skip') return it;
        const speakerKey = turn % 2 === 0 ? starterKey : secondKey;
        turn += 1;
        return {
          ...it,
          assignment: { kind: 'character', speakerKey },
        };
      });
    });
  };

  const assignAtIndexAndAdvance = (idx: number, assignment: LineAssignment) => {
    setItems((prev) => {
      const next = prev.map((it, i) => (i === idx ? { ...it, assignment } : it));

      // Advance focus to the next unassigned line after idx (or wrap to earliest unassigned)
      let nextIdx = -1;
      for (let i = idx + 1; i < next.length; i++) {
        if (next[i].assignment.kind === 'unassigned') {
          nextIdx = i;
          break;
        }
      }
      if (nextIdx === -1) {
        for (let i = 0; i < idx; i++) {
          if (next[i].assignment.kind === 'unassigned') {
            nextIdx = i;
            break;
          }
        }
      }
      if (nextIdx !== -1) {
        setActiveIndex(nextIdx);
      } else if (idx + 1 < next.length) {
        setActiveIndex(idx + 1);
      }

      return next;
    });
    setShowOtherTray(false);
  };

  const handleToggleSkipInAutoMode = (idx: number) => {
    if (castCount === 1) {
      const soloKey = activeCastCharacters[0].key;
      setItems((prev) =>
        prev.map((it, i) =>
          i === idx
            ? {
                ...it,
                assignment:
                  it.assignment.kind === 'skip'
                    ? { kind: 'character', speakerKey: soloKey }
                    : { kind: 'skip' },
              }
            : it
        )
      );
      return;
    }

    if (castCount === 2 && twoPersonMode === 'alternate') {
      const first = firstSpeakerKey || activeCastCharacters[0].key;
      const second =
        activeCastCharacters.find((c) => c.key !== first)?.key || activeCastCharacters[1].key;
      setItems((prev) => {
        const toggled = prev.map((it, i) =>
          i === idx
            ? {
                ...it,
                assignment:
                  it.assignment.kind === 'skip'
                    ? ({ kind: 'character', speakerKey: first } as LineAssignment)
                    : ({ kind: 'skip' } as LineAssignment),
              }
            : it
        );
        let turn = 0;
        return toggled.map((it) => {
          if (it.assignment.kind === 'skip') return it;
          const speakerKey = turn % 2 === 0 ? first : second;
          turn += 1;
          return { ...it, assignment: { kind: 'character', speakerKey } };
        });
      });
    }
  };

  const handleFillRemainingAsNarration = () => {
    setItems((prev) =>
      prev.map((it) =>
        it.assignment.kind === 'unassigned'
          ? { ...it, assignment: { kind: 'narration' } }
          : it
      )
    );
  };

  const assignedCount = items.filter((it) => it.assignment.kind !== 'unassigned').length;
  const unassignedCount = items.length - assignedCount;
  const insertableSnippets = items
    .map((it) => formatLineOutput(it.text, it.assignment))
    .filter((s): s is string => Boolean(s));

  const handleConfirm = () => {
    if (insertableSnippets.length === 0) return;

    let nextSpeakerState:
      | { selectedSpeaker?: string; alternatePair?: [string, string] }
      | undefined;

    if (castCount === 2 && twoPersonMode === 'alternate') {
      const first = firstSpeakerKey || activeCastCharacters[0].key;
      const second =
        activeCastCharacters.find((c) => c.key !== first)?.key || activeCastCharacters[1].key;
      const spokenCount = items.filter((it) => it.assignment.kind === 'character').length;
      const nextTurnSpeaker = spokenCount % 2 === 0 ? first : second;
      nextSpeakerState = {
        selectedSpeaker: nextTurnSpeaker,
        alternatePair: [first, second],
      };
    } else if (castCount === 1) {
      nextSpeakerState = {
        selectedSpeaker: activeCastCharacters[0].key,
      };
    }

    onConfirmInsert(insertableSnippets, nextSpeakerState);
    onClose();
  };

  const activeItem = items[activeIndex];
  const parsedInputCount = splitNonEmptyLines(rawInputText).length;

  const renderAssignmentLabel = (assignment: LineAssignment) => {
    switch (assignment.kind) {
      case 'character': {
        const cfg = charByKey.get(assignment.speakerKey);
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900">
            <span className="w-5 h-5 rounded-full overflow-hidden bg-slate-100 shrink-0 inline-block">
              <SafeImage
                src={cfg?.avatarUrl}
                alt={cfg?.displayName || assignment.speakerKey}
                fallbackLabel={cfg?.displayName || assignment.speakerKey}
                fallbackColor={cfg?.color}
                className="w-full h-full object-cover object-top"
              />
            </span>
            <span>{cfg?.displayName || assignment.speakerKey}</span>
          </span>
        );
      }
      case 'narration':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
            <Type className="w-3.5 h-3.5 text-slate-500" />
            <span>ナレーション</span>
          </span>
        );
      case 'raw':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>その他（そのまま）</span>
          </span>
        );
      case 'title':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>【タイトル】</span>
          </span>
        );
      case 'scene':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>【シーン】{assignment.sceneKey}</span>
          </span>
        );
      case 'spotlight':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>【スポット】{assignment.speakerKey}</span>
          </span>
        );
      case 'spotlight-end':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>【スポット終了】</span>
          </span>
        );
      case 'item':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Package className="w-3.5 h-3.5 text-amber-600" />
            <span>【アイテム】{assignment.itemKey}</span>
          </span>
        );
      case 'end':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Wand2 className="w-3.5 h-3.5 text-amber-600" />
            <span>【おわり】</span>
          </span>
        );
      case 'skip':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
            <Ban className="w-3.5 h-3.5" />
            <span>除外</span>
          </span>
        );
      default:
        return (
          <span className="text-xs font-medium text-slate-400">未割当</span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="コピー文章の貼り付け・割り振り"
    >
      <div
        className="w-full sm:max-w-xl h-[88dvh] sm:h-auto sm:max-h-[86dvh] bg-white rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 pt-3 pb-3 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClipboardPaste className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 truncate">
                文章を貼り付けて割り振り
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {step === 'assign' && (
                <button
                  type="button"
                  onClick={() => setStep('input')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  文章を貼り直す
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="閉じる"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Contextual Mode Header (Assign step only) */}
          {step === 'assign' && (
            <>
              {castCount === 0 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <span>登場人物が未登録です（ナレーション・その他のみ割当可）</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCastSheet();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-amber-300 rounded-lg font-semibold text-amber-900 hover:bg-amber-100 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>登録する</span>
                  </button>
                </div>
              )}

              {castCount === 1 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full overflow-hidden bg-white shrink-0">
                      <SafeImage
                        src={activeCastCharacters[0].avatarUrl}
                        alt={activeCastCharacters[0].displayName}
                        fallbackLabel={activeCastCharacters[0].displayName}
                        fallbackColor={activeCastCharacters[0].color}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <span className="truncate font-medium">
                      登場人物1人：「{activeCastCharacters[0].displayName || activeCastCharacters[0].key}」の独り言として処理
                    </span>
                  </div>
                  <span className="tabular-nums font-semibold shrink-0">
                    {insertableSnippets.length} 行
                  </span>
                </div>
              )}

              {castCount === 2 && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => handleSelectTwoPersonMode('alternate')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        twoPersonMode === 'alternate'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>交互に割り振る</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTwoPersonMode('per-line')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        twoPersonMode === 'per-line'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>改行ごとに割り振る</span>
                    </button>
                  </div>

                  {twoPersonMode === 'alternate' && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-600">
                        最初の発言者を指定
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {activeCastCharacters.map((char) => {
                          const isStarter = firstSpeakerKey === char.key;
                          return (
                            <button
                              key={char.key}
                              type="button"
                              onClick={() => handleChooseFirstSpeaker(char.key)}
                              className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                isStarter
                                  ? 'bg-teal-50 border-teal-700 text-teal-950'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 shrink-0">
                                <SafeImage
                                  src={char.avatarUrl}
                                  alt={char.displayName}
                                  fallbackLabel={char.displayName}
                                  fallbackColor={char.color}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold truncate">
                                  {char.displayName || char.key}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {isStarter ? '1行目から開始' : '2行目から開始'}
                                </div>
                              </div>
                              {isStarter && (
                                <Check className="w-4 h-4 text-teal-700 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isPerLineUI && (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {castCount >= 3
                      ? `登場人物${castCount}人：改行ごとにワンクリックで割り振り`
                      : '改行ごとにワンクリックで割り振り'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-teal-800">
                      {assignedCount} / {items.length}
                    </span>
                    {unassignedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleFillRemainingAsNarration}
                        className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                      >
                        残りをナレに
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Body */}
        {step === 'input' ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                コピーした文章を貼り付けると、改行ごとに自動で分割されます。
              </p>
              <button
                type="button"
                onClick={handleReadClipboardInModal}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg shrink-0 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>クリップボード読込</span>
              </button>
            </div>

            {clipboardError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {clipboardError}
              </p>
            )}

            <textarea
              ref={inputAreaRef}
              value={rawInputText}
              onChange={(e) => setRawInputText(e.target.value)}
              placeholder={'ここに文章を貼り付けてください...\n1行ごとに改行して区切られます。'}
              className="flex-1 min-h-[200px] w-full p-3.5 text-sm leading-relaxed border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:border-teal-700 resize-none"
            />

            <button
              type="button"
              disabled={parsedInputCount === 0}
              onClick={() => initializeFromText(rawInputText)}
              className="w-full py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-xl transition-colors cursor-pointer"
            >
              {parsedInputCount > 0
                ? `${parsedInputCount} 行を割り振り画面へ`
                : '文章を貼り付けてください'}
            </button>
          </div>
        ) : (
          <>
            {/* Scrollable Lines List */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 bg-slate-50/70">
              {items.map((item, idx) => {
                const isActive = isPerLineUI && activeIndex === idx;
                const isSkipped = item.assignment.kind === 'skip';
                const formattedPreview =
                  item.assignment.kind !== 'character' &&
                  item.assignment.kind !== 'narration' &&
                  item.assignment.kind !== 'unassigned' &&
                  item.assignment.kind !== 'skip'
                    ? formatLineOutput(item.text, item.assignment)
                    : null;

                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    onClick={() => {
                      if (isPerLineUI) {
                        setActiveIndex(idx);
                        setShowOtherTray(false);
                      }
                    }}
                    className={`rounded-xl border px-3 py-2.5 transition-colors ${
                      isPerLineUI ? 'cursor-pointer' : ''
                    } ${
                      isActive
                        ? 'bg-white border-teal-700 ring-2 ring-teal-700/20'
                        : isSkipped
                          ? 'bg-slate-100/80 border-slate-200 opacity-60'
                          : item.assignment.kind === 'unassigned'
                            ? 'bg-white border-dashed border-slate-300 hover:border-slate-400'
                            : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums w-5 shrink-0">
                          {idx + 1}.
                        </span>
                        {renderAssignmentLabel(item.assignment)}
                      </div>

                      {!isPerLineUI && (
                        <button
                          type="button"
                          onClick={() => handleToggleSkipInAutoMode(idx)}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 px-2 py-0.5 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                          {isSkipped ? '戻す' : '除外'}
                        </button>
                      )}
                    </div>

                    <p
                      className={`text-sm leading-relaxed pl-7 break-words ${
                        isSkipped ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {item.text}
                    </p>

                    {formattedPreview && (
                      <div className="mt-1 pl-7 text-[11px] font-mono text-amber-800 truncate">
                        → {formattedPreview.replace(/\n/g, ' / ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom Sticky Assignment Palette & Confirm Bar */}
            <div className="shrink-0 bg-white border-t border-slate-200 p-3 sm:p-4 space-y-2.5">
              {isPerLineUI && activeItem && (
                <div className="space-y-2">
                  {/* Active Line Indicator */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                    <span className="truncate">
                      <strong className="text-teal-800 tabular-nums">
                        #{activeIndex + 1}
                      </strong>{' '}
                      {activeItem.text}
                    </span>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      ワンクリックで割当
                    </span>
                  </div>

                  {/* Expandable "その他（効果など）" 1-Click Tray */}
                  {showOtherTray && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5 max-h-48 overflow-y-auto">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-900">
                          その他・効果として割り振る
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowOtherTray(false)}
                          className="text-xs text-amber-800 hover:underline cursor-pointer"
                        >
                          閉じる
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => assignAtIndexAndAdvance(activeIndex, { kind: 'raw' })}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-slate-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                        >
                          そのまま（タグ/テキスト）
                        </button>
                        <button
                          type="button"
                          onClick={() => assignAtIndexAndAdvance(activeIndex, { kind: 'title' })}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-slate-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                        >
                          【タイトル】にする
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            assignAtIndexAndAdvance(activeIndex, { kind: 'spotlight-end' })
                          }
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-slate-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                        >
                          【スポット終了】
                        </button>
                        <button
                          type="button"
                          onClick={() => assignAtIndexAndAdvance(activeIndex, { kind: 'end' })}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-slate-800 hover:bg-amber-100 rounded-lg cursor-pointer"
                        >
                          【おわり】
                        </button>
                        <button
                          type="button"
                          onClick={() => assignAtIndexAndAdvance(activeIndex, { kind: 'skip' })}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          この行を除外
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-amber-900">
                          シーン切替（この行をテロップに使用）
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {assetScenes.map(([sceneKey]) => (
                            <button
                              key={sceneKey}
                              type="button"
                              onClick={() =>
                                assignAtIndexAndAdvance(activeIndex, {
                                  kind: 'scene',
                                  sceneKey,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-amber-200 text-slate-800 hover:border-teal-600 rounded-lg cursor-pointer"
                            >
                              【シーン】{sceneKey}
                            </button>
                          ))}
                          {SOLID_COLOR_SCENES.map((bg) => (
                            <button
                              key={bg.key}
                              type="button"
                              onClick={() =>
                                assignAtIndexAndAdvance(activeIndex, {
                                  kind: 'scene',
                                  sceneKey: bg.key,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-amber-200 text-slate-800 hover:border-teal-600 rounded-lg cursor-pointer"
                            >
                              <span
                                className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                                style={{ backgroundColor: bg.swatch }}
                                aria-hidden="true"
                              />
                              <span>【シーン】{bg.key}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {activeCastCharacters.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold text-amber-900">
                            スポット演出に置換
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeCastCharacters.map((c) => (
                              <button
                                key={c.key}
                                type="button"
                                onClick={() =>
                                  assignAtIndexAndAdvance(activeIndex, {
                                    kind: 'spotlight',
                                    speakerKey: c.key,
                                  })
                                }
                                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-amber-200 text-slate-800 hover:border-teal-600 rounded-lg cursor-pointer"
                              >
                                【スポット】{c.displayName || c.key}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {assetItems.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold text-amber-900">
                            アイテム表示に置換
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {assetItems.map((it) => (
                              <button
                                key={it.key}
                                type="button"
                                onClick={() =>
                                  assignAtIndexAndAdvance(activeIndex, {
                                    kind: 'item',
                                    itemKey: it.key,
                                  })
                                }
                                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-amber-200 text-slate-800 hover:border-teal-600 rounded-lg cursor-pointer"
                              >
                                【アイテム】{it.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* One-Click Speaker / Narration / Other Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeCastCharacters.map((char) => (
                      <button
                        key={char.key}
                        type="button"
                        onClick={() =>
                          assignAtIndexAndAdvance(activeIndex, {
                            kind: 'character',
                            speakerKey: char.key,
                          })
                        }
                        className="flex items-center gap-1.5 pl-1 pr-3 py-1 min-h-[42px] rounded-full border border-slate-200 bg-slate-50 hover:bg-teal-700 hover:border-teal-700 hover:text-white text-slate-800 transition-colors cursor-pointer"
                      >
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-white shrink-0">
                          <SafeImage
                            src={char.avatarUrl}
                            alt={char.displayName}
                            fallbackLabel={char.displayName}
                            fallbackColor={char.color}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <span className="text-xs font-semibold whitespace-nowrap">
                          {char.displayName || char.key}
                        </span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        assignAtIndexAndAdvance(activeIndex, { kind: 'narration' })
                      }
                      className="flex items-center gap-1 px-3 py-1 min-h-[42px] rounded-full border border-slate-300 bg-white hover:bg-slate-900 hover:border-slate-900 hover:text-white text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span>ナレ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowOtherTray((prev) => !prev)}
                      className={`flex items-center gap-1 px-3 py-1 min-h-[42px] rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                        showOtherTray
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>その他・効果</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Insert CTA */}
              <button
                type="button"
                disabled={
                  insertableSnippets.length === 0 || (isPerLineUI && unassignedCount > 0)
                }
                onClick={handleConfirm}
                className="w-full py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-xl transition-colors cursor-pointer"
              >
                {isPerLineUI && unassignedCount > 0
                  ? `残り ${unassignedCount} 行を割り当ててください`
                  : castCount === 1
                    ? `${insertableSnippets.length} 行を独り言として挿入`
                    : castCount === 2 && twoPersonMode === 'alternate'
                      ? `${insertableSnippets.length} 行を交互に挿入`
                      : `${insertableSnippets.length} 行をチャットに挿入`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
