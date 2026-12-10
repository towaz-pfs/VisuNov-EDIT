/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { EditorDraft, PlayerPlaybackMode, SaveStatus, ScenarioConfig } from '../types';
import type { PlayerTargetConfig } from '../services/githubScenarioSync';
import {
  getStoredEditorSettings,
  setStoredEditorSettings,
} from '../services/draftRepository';
import { parseBlogContent } from '../utils/parser';
import { buildPlayFromHereScript } from '../utils/scriptLines';
import InsertionPalette, { InsertMode } from './InsertionPalette';
import ChatScriptComposer from './ChatScriptComposer';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileText,
  Film,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Upload,
} from 'lucide-react';

export type EditorInputMode = 'chat' | 'text';

export interface PreviewOverride {
  content: string;
  label?: string;
}

interface ScriptEditorWorkspaceProps {
  draft: EditorDraft;
  scenarios: Record<string, ScenarioConfig>;
  playerTarget: PlayerTargetConfig;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  saveError: string | null;
  onUpdateDraft: (patch: Partial<Pick<EditorDraft, 'title' | 'assetId' | 'content'>>) => void;
  onManualSave: () => void;
  onOpenPreview: (override?: PreviewOverride, mode?: PlayerPlaybackMode) => void;
  onExportText: () => void;
  onExportJson: () => void;
  onImportFile: (file: File) => void;
}

function formatTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('ja-JP', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ScriptEditorWorkspace({
  draft,
  scenarios,
  playerTarget,
  saveStatus,
  lastSavedAt,
  saveError,
  onUpdateDraft,
  onManualSave,
  onOpenPreview,
  onExportText,
  onExportJson,
  onImportFile,
}: ScriptEditorWorkspaceProps) {
  // Restore user's preferred editor mode from localStorage, falling back to viewport-appropriate default
  const [editorMode, setEditorMode] = useState<EditorInputMode>(() => {
    const stored = getStoredEditorSettings().editorMode;
    if (stored === 'chat' || stored === 'text') return stored;
    return typeof window !== 'undefined' && window.innerWidth < 1024 ? 'chat' : 'text';
  });

  const handleChangeEditorMode = (nextMode: EditorInputMode) => {
    setEditorMode(nextMode);
    setStoredEditorSettings({ editorMode: nextMode });
  };

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

  const parsedScenarios = useMemo(() => parseBlogContent(draft.content), [draft.content]);

  const stats = useMemo(() => {
    const lines = draft.content ? draft.content.split(/\r?\n/).length : 0;
    const dialogueCount = parsedScenarios.reduce(
      (sum, sc) => sum + sc.items.filter((i) => i.type === 'dialogue').length,
      0
    );
    return {
      scenarioCount: parsedScenarios.length,
      dialogueCount,
      lines,
      chars: draft.content.length,
    };
  }, [draft.content, parsedScenarios]);

  const handleInsert = (
    snippet: string,
    options?: { mode?: InsertMode; cursorOffsetFromEnd?: number }
  ) => {
    const textarea = textareaRef.current;
    const content = draft.content;
    const start = textarea ? textarea.selectionStart : content.length;
    const end = textarea ? textarea.selectionEnd : content.length;

    const before = content.slice(0, start);
    const after = content.slice(end);
    const mode = options?.mode ?? 'line';

    let insertion = snippet;
    if (mode === 'line') {
      const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
      const needsTrailingNewline = after.length > 0 && !after.startsWith('\n');
      insertion =
        (needsLeadingNewline ? '\n' : '') +
        snippet +
        (needsTrailingNewline && !snippet.endsWith(': ') ? '\n' : '');
    }

    const nextContent = before + insertion + after;
    const nextCursorPos =
      before.length + insertion.length - (options?.cursorOffsetFromEnd ?? 0);

    onUpdateDraft({ content: nextContent });

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursorPos, nextCursorPos);
      }
    });
  };

  const handlePrependRequiredTags = () => {
    const header = `【タイトル】\n${draft.title || `${draft.assetId} のシナリオ`}\n\n【${draft.assetId}】\n`;
    onUpdateDraft({ content: header + draft.content });
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(draft.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      if (textareaRef.current) {
        textareaRef.current.select();
      }
    }
  };

  const handlePlayFromBlock = (blockIndex: number) => {
    const sliced = buildPlayFromHereScript({
      content: draft.content,
      scenarios,
      defaultAssetId: draft.assetId,
      defaultTitle: draft.title,
      startBlockIndex: blockIndex,
    });
    onOpenPreview({ content: sliced.content, label: sliced.previewLabel });
  };

  const handlePlayFromCursor = () => {
    const el = textareaRef.current;
    const pos = el ? el.selectionStart ?? 0 : 0;
    const lineIndex = draft.content.slice(0, pos).split(/\r?\n/).length - 1;
    const sliced = buildPlayFromHereScript({
      content: draft.content,
      scenarios,
      defaultAssetId: draft.assetId,
      defaultTitle: draft.title,
      startLineIndex: lineIndex,
    });
    onOpenPreview({ content: sliced.content, label: sliced.previewLabel });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onOpenPreview();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onManualSave();
    }
  };

  const saveLabel = (() => {
    switch (saveStatus) {
      case 'unsaved':
        return '未保存（自動保存待機中）';
      case 'saving':
        return 'ブラウザに保存中...';
      case 'saved': {
        const timeStr = formatTime(lastSavedAt || draft.updatedAt);
        return timeStr ? `ブラウザに保存済み (${timeStr})` : 'ブラウザに保存済み';
      }
      case 'error':
        return saveError || '保存に失敗しました';
      default: {
        const timeStr = formatTime(draft.updatedAt);
        return timeStr ? `ブラウザ保存済み (${timeStr})` : '待機中';
      }
    }
  })();

  const modeSwitcher = (
    <div
      className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg shrink-0"
      role="tablist"
      aria-label="編集モード切替"
    >
      <button
        type="button"
        role="tab"
        aria-selected={editorMode === 'chat'}
        onClick={() => handleChangeEditorMode('chat')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
          editorMode === 'chat'
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>チャット</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={editorMode === 'text'}
        onClick={() => handleChangeEditorMode('text')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
          editorMode === 'text'
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>テキスト</span>
      </button>
    </div>
  );

  const hiddenImportInput = (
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
  );

  const renderExportMenu = (compact = false) => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsExportMenuOpen((prev) => !prev)}
        aria-expanded={isExportMenuOpen}
        aria-haspopup="menu"
        title="テキスト (.txt) または JSON (.json) でエクスポート"
        className={
          compact
            ? 'p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        <Download className={compact ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {!compact && (
          <>
            <span>エクスポート</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </>
        )}
      </button>

      {isExportMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setIsExportMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            aria-label="エクスポート形式を選択"
            className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-40"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsExportMenuOpen(false);
                onExportText();
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <FileText className="w-4 h-4 text-teal-700 shrink-0" />
              <span>ビジュノベ用テキスト (.txt)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsExportMenuOpen(false);
                onExportJson();
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
            >
              <FileCode2 className="w-4 h-4 text-slate-600 shrink-0" />
              <span>JSONデータ (.json)</span>
            </button>
          </div>
        </>
      )}
    </div>
  );

  // --- MODE 1: CHAT COMPOSER (LINE-Style, Thumb-Friendly) ---
  if (editorMode === 'chat') {
    return (
      <div className="flex flex-col h-[calc(100dvh-56px)] bg-slate-50">
        {/* Compact Top Sub-Bar */}
        <div className="px-3 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => onUpdateDraft({ title: e.target.value })}
              aria-label="ドキュメントのタイトル"
              placeholder="タイトルを入力..."
              className="w-full text-sm sm:text-base font-bold text-slate-900 bg-transparent border-none p-0 focus:outline-none focus:ring-0 truncate placeholder:text-slate-400"
            />
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums truncate">
              <span className="truncate">{draft.assetId}</span>
              <span aria-hidden="true">·</span>
              <span>セリフ {stats.dialogueCount}</span>
              <span aria-hidden="true">·</span>
              <span>{stats.chars} 文字</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hiddenImportInput}
            {modeSwitcher}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="ファイルからインポート"
              title="JSON / TXT ファイルを読み込む"
              className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
            </button>
            {renderExportMenu(true)}
            <button
              type="button"
              onClick={handleCopyAll}
              aria-label="本文をコピー"
              title="本文をコピー"
              className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-teal-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <ChatScriptComposer
          draft={draft}
          scenarios={scenarios}
          playerTarget={playerTarget}
          saveStatus={saveStatus}
          lastSavedAt={lastSavedAt}
          saveError={saveError}
          onUpdateDraft={onUpdateDraft}
          onManualSave={onManualSave}
          onPlayFromHere={handlePlayFromBlock}
        />
      </div>
    );
  }

  // --- MODE 2: 2-COLUMN TEXT EDITOR (Ready for future Option 2 bottom dock on mobile) ---
  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-57px)] min-h-[calc(100vh-57px)]">
      {/* Left Column: Insertion Palette */}
      <div className="w-full lg:w-[400px] xl:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 lg:h-full overflow-hidden">
        <InsertionPalette
          scenarios={scenarios}
          activeAssetId={draft.assetId}
          playerTarget={playerTarget}
          defaultTitle={draft.title}
          onChangeActiveAsset={(nextAssetId) => onUpdateDraft({ assetId: nextAssetId })}
          onInsert={handleInsert}
        />
      </div>

      {/* Right Column: Manuscript Writing Workspace */}
      <section className="flex-1 min-w-0 flex flex-col bg-slate-50/70 lg:h-full">
        {/* Manuscript Header Toolbar */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => onUpdateDraft({ title: e.target.value })}
              aria-label="ドキュメントのタイトル"
              placeholder="タイトルを入力..."
              className="w-full text-base font-bold text-slate-900 bg-transparent border-none p-0 focus:outline-none focus:ring-0 placeholder:text-slate-400"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
              <span>{stats.scenarioCount} シナリオ検出</span>
              <span aria-hidden="true">·</span>
              <span>セリフ {stats.dialogueCount}</span>
              <span aria-hidden="true">·</span>
              <span>{stats.lines} 行</span>
              <span aria-hidden="true">·</span>
              <span>{stats.chars} 文字</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hiddenImportInput}
            {modeSwitcher}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="JSON またはビジュノベ用テキスト (.txt) を読み込む"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>インポート</span>
            </button>

            {renderExportMenu(false)}

            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-700" />
                  <span>コピー完了</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>本文をコピー</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePlayFromCursor}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="現在のカーソル行から途中再生"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>カーソルから再生</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPreview(undefined, 'standard')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="本番VisuNovで最初からプレビュー (Ctrl/Cmd + Enter)"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>プレビュー</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPreview(undefined, 'cinema')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="シネマモードでプレビュー (?mode=cinema)"
            >
              <Film className="w-3.5 h-3.5" />
              <span>シネマ再生</span>
            </button>
          </div>
        </div>

        {/* Helpful Diagnostic Banner when scenario tags are missing */}
        {parsedScenarios.length === 0 && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 shrink-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                プレビュー対象が未検出です。本文に「【タイトル】」と「【{draft.assetId}】」を含めてください。
              </span>
            </div>
            <button
              type="button"
              onClick={handlePrependRequiredTags}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>先頭に補完する</span>
            </button>
          </div>
        )}

        {/* Main Script Textarea */}
        <div className="flex-1 min-h-[440px] lg:min-h-0 p-4 sm:p-6 flex flex-col">
          <div className="flex-1 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
            <textarea
              ref={textareaRef}
              value={draft.content}
              onChange={(e) => onUpdateDraft({ content: e.target.value })}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              translate="no"
              placeholder="左のパレットからタイトル・シーン・役名を挿入してシナリオを執筆してください..."
              className="flex-1 w-full h-full resize-none p-5 sm:p-6 font-mono text-sm leading-7 text-slate-900 placeholder:text-slate-400 focus:outline-none notranslate"
            />
            <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Ctrl / Cmd + Enter でプレビュー · Ctrl / Cmd + S で即時保存</span>
              <div className="flex items-center gap-2.5 tabular-nums">
                <span
                  className={
                    saveStatus === 'error'
                      ? 'text-red-700 font-medium'
                      : saveStatus === 'saved'
                        ? 'text-teal-700 font-medium'
                        : 'text-slate-500'
                  }
                >
                  {saveLabel}
                </span>
                {(saveStatus === 'error' || saveStatus === 'unsaved') && (
                  <button
                    type="button"
                    onClick={onManualSave}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{saveStatus === 'error' ? '再試行' : '今すぐ保存'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
