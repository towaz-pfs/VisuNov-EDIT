/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AssetSyncState,
  EditorDraft,
  PlayerPlaybackMode,
  SaveStatus,
  ScenarioConfig,
} from './types';
import { DEFAULT_SCENARIOS } from './data/scenarios';
import {
  addCustomPlayerTarget,
  CUSTOM_PLAYER_TARGETS_STORAGE_KEY,
  CustomPlayerTargetInput,
  DEFAULT_PLAYER_TARGET_ID,
  getAllPlayerTargets,
  getPlayerTargetConfig,
  getStoredPlayerTargetId,
  isValidPlayerTargetId,
  loadCachedScenarios,
  loadCustomPlayerTargets,
  PLAYER_TARGET_STORAGE_KEY,
  PlayerTargetConfig,
  PlayerTargetId,
  removeCustomPlayerTarget,
  setStoredPlayerTargetId,
  syncScenariosFromGitHub,
} from './services/githubScenarioSync';
import {
  buildStarterScript,
  draftRepository,
  DRAFTS_STORAGE_KEY,
  exportAllDraftsAsJson,
  exportSingleDraftAsJson,
  exportSingleDraftAsText,
  exportTargetsAsJson,
} from './services/draftRepository';
import AssetPicker from './components/AssetPicker';
import IntegrationTargetsView from './components/IntegrationTargetsView';
import ScenarioListView from './components/ScenarioListView';
import ScriptEditorWorkspace, { PreviewOverride } from './components/ScriptEditorWorkspace';
import ProductionPreviewModal from './components/ProductionPreviewModal';
import {
  Check,
  ChevronDown,
  FileText,
  Film,
  Globe,
  Layers,
  PenLine,
  Play,
  RefreshCw,
} from 'lucide-react';

type AppView = 'picker' | 'list' | 'editor' | 'targets';

interface PendingSavePayload {
  id: string;
  title: string;
  content: string;
  assetId: string;
}

interface PreviewSession {
  draftId: string;
  playbackMode: PlayerPlaybackMode;
  contentOverride?: string;
  previewLabel?: string;
}

const AUTO_SAVE_DELAY_MS = 500;

export default function App() {
  const [customTargets, setCustomTargets] = useState<PlayerTargetConfig[]>(() =>
    loadCustomPlayerTargets()
  );
  const customTargetsRef = useRef<PlayerTargetConfig[]>(customTargets);
  customTargetsRef.current = customTargets;

  const allPlayerTargets = useMemo(
    () => getAllPlayerTargets(customTargets),
    [customTargets]
  );

  const [playerTargetId, setPlayerTargetId] = useState<PlayerTargetId>(() =>
    getStoredPlayerTargetId(customTargets)
  );
  const playerTargetIdRef = useRef<PlayerTargetId>(playerTargetId);
  playerTargetIdRef.current = playerTargetId;

  const playerTarget = useMemo(
    () => getPlayerTargetConfig(playerTargetId, customTargets),
    [playerTargetId, customTargets]
  );

  const initialCached = useMemo(
    () => loadCachedScenarios(playerTargetId),
    // Only evaluate once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [scenarios, setScenarios] = useState<Record<string, ScenarioConfig>>(
    () => initialCached?.scenarios || DEFAULT_SCENARIOS
  );
  const scenariosRef = useRef(scenarios);
  scenariosRef.current = scenarios;

  const [syncState, setSyncState] = useState<AssetSyncState>(() => ({
    status: 'idle',
    source: initialCached ? 'cache' : 'bundled',
    branch: initialCached?.branch,
    syncedAt: initialCached?.syncedAt ?? null,
    errorMessage: null,
    scenarioCount: Object.keys(initialCached?.scenarios || DEFAULT_SCENARIOS).length,
  }));

  // Documents & editor state (stored in browser localStorage)
  const [drafts, setDrafts] = useState<EditorDraft[]>(() =>
    draftRepository.list(initialCached?.scenarios || DEFAULT_SCENARIOS)
  );
  const [isCreatingDraft, setIsCreatingDraft] = useState<boolean>(false);
  const [draftsError, setDraftsError] = useState<string | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [view, setView] = useState<AppView>('list');
  const [previewSession, setPreviewSession] = useState<PreviewSession | null>(null);
  const [isNavMenuOpen, setIsNavMenuOpen] = useState<boolean>(false);

  // Auto-save state
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const syncRequestIdRef = useRef<number>(0);
  const syncNoticeTimerRef = useRef<number | null>(null);

  const debounceTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<PendingSavePayload | null>(null);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? null,
    [drafts, activeDraftId]
  );

  const previewDraft = useMemo(
    () => (previewSession ? drafts.find((d) => d.id === previewSession.draftId) ?? null : null),
    [drafts, previewSession]
  );

  const showSyncNotice = useCallback((type: 'success' | 'error', message: string) => {
    if (syncNoticeTimerRef.current !== null) {
      window.clearTimeout(syncNoticeTimerRef.current);
      syncNoticeTimerRef.current = null;
    }
    setSyncNotice({ type, message });
    syncNoticeTimerRef.current = window.setTimeout(() => {
      setSyncNotice(null);
      syncNoticeTimerRef.current = null;
    }, 3500);
  }, []);

  const handleSyncGitHub = useCallback(
    async (options?: { targetId?: PlayerTargetId; showFeedback?: boolean }) => {
      const targetId = options?.targetId ?? playerTargetIdRef.current;
      const showFeedback = Boolean(options?.showFeedback);
      const reqId = ++syncRequestIdRef.current;

      setSyncState((prev) => ({
        ...prev,
        status: 'syncing',
        errorMessage: null,
      }));

      try {
        const result = await syncScenariosFromGitHub(targetId, customTargetsRef.current);
        if (syncRequestIdRef.current !== reqId || playerTargetIdRef.current !== targetId) {
          return;
        }

        const count = Object.keys(result.scenarios).length;
        setScenarios(result.scenarios);
        setSyncState({
          status: result.error ? 'error' : 'ready',
          source: result.source,
          branch: result.branch,
          syncedAt: result.syncedAt,
          errorMessage: result.error ?? null,
          scenarioCount: count,
        });

        if (showFeedback) {
          const targetConfig = getPlayerTargetConfig(targetId, customTargetsRef.current);
          if (result.error) {
            showSyncNotice('error', result.error);
          } else {
            showSyncNotice(
              'success',
              `アセットを同期しました（${targetConfig.label}・${count}件）`
            );
          }
        }
      } catch (err: unknown) {
        if (syncRequestIdRef.current !== reqId || playerTargetIdRef.current !== targetId) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'アセットの同期中にエラーが発生しました。';
        setSyncState((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: message,
        }));
        if (showFeedback) {
          showSyncNotice('error', message);
        }
      }
    },
    [showSyncNotice]
  );

  const handleSelectPlayerTarget = useCallback(
    (nextTargetId: PlayerTargetId) => {
      const targetChanged = nextTargetId !== playerTargetIdRef.current;
      setStoredPlayerTargetId(nextTargetId);
      setPlayerTargetId(nextTargetId);
      playerTargetIdRef.current = nextTargetId;

      if (targetChanged) {
        const cached = loadCachedScenarios(nextTargetId);
        if (cached) {
          setScenarios(cached.scenarios);
          setSyncState({
            status: 'idle',
            source: 'cache',
            branch: cached.branch,
            syncedAt: cached.syncedAt,
            errorMessage: null,
            scenarioCount: Object.keys(cached.scenarios).length,
          });
        }
        void handleSyncGitHub({ targetId: nextTargetId, showFeedback: true });
      }
    },
    [handleSyncGitHub]
  );

  const handleAddCustomTarget = useCallback(
    (input: CustomPlayerTargetInput): { ok: boolean; error?: string } => {
      try {
        const result = addCustomPlayerTarget(input);
        setCustomTargets(result.customTargets);
        customTargetsRef.current = result.customTargets;

        const targetChanged = result.target.id !== playerTargetIdRef.current;
        setStoredPlayerTargetId(result.target.id);
        setPlayerTargetId(result.target.id);
        playerTargetIdRef.current = result.target.id;

        if (targetChanged) {
          const cached = loadCachedScenarios(result.target.id);
          if (cached) {
            setScenarios(cached.scenarios);
            setSyncState({
              status: 'idle',
              source: 'cache',
              branch: cached.branch,
              syncedAt: cached.syncedAt,
              errorMessage: null,
              scenarioCount: Object.keys(cached.scenarios).length,
            });
          }
          void handleSyncGitHub({ targetId: result.target.id, showFeedback: false });
        }

        if (result.alreadyExists) {
          showSyncNotice(
            'success',
            `「${result.target.label}」は登録済みのため、連携先を切り替えました`
          );
        } else {
          showSyncNotice(
            'success',
            `連携先「${result.target.label}」を登録して切り替えました`
          );
        }

        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : '連携先の登録に失敗しました。',
        };
      }
    },
    [handleSyncGitHub, showSyncNotice]
  );

  const handleDeleteCustomTarget = useCallback(
    (targetId: PlayerTargetId) => {
      const removed = customTargetsRef.current.find((t) => t.id === targetId);
      try {
        const nextTargets = removeCustomPlayerTarget(targetId);
        setCustomTargets(nextTargets);
        customTargetsRef.current = nextTargets;

        if (playerTargetIdRef.current === targetId) {
          handleSelectPlayerTarget(DEFAULT_PLAYER_TARGET_ID);
        }

        showSyncNotice(
          'success',
          removed
            ? `連携先「${removed.label}」を削除しました`
            : '連携先を削除しました'
        );
      } catch (err: unknown) {
        showSyncNotice(
          'error',
          err instanceof Error ? err.message : '連携先の削除に失敗しました。'
        );
      }
    },
    [handleSelectPlayerTarget, showSyncNotice]
  );

  const executeSave = useCallback((payload: PendingSavePayload) => {
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const { updatedAt } = draftRepository.update(
        payload.id,
        { title: payload.title, content: payload.content, assetId: payload.assetId },
        scenariosRef.current,
        payload.assetId
      );

      if (
        pendingSaveRef.current &&
        pendingSaveRef.current.id === payload.id &&
        pendingSaveRef.current.title === payload.title &&
        pendingSaveRef.current.content === payload.content &&
        pendingSaveRef.current.assetId === payload.assetId
      ) {
        pendingSaveRef.current = null;
        setSaveStatus('saved');
        setLastSavedAt(updatedAt);
      }

      setDrafts((prev) =>
        prev
          .map((d) => (d.id === payload.id ? { ...d, updatedAt } : d))
          .sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ブラウザへの自動保存に失敗しました。';
      setSaveStatus('error');
      setSaveError(msg);
    }
  }, []);

  const flushPendingSave = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    executeSave(pending);
  }, [executeSave]);

  // Initial sync of GitHub assets from towaz-pfs/VisuNov
  useEffect(() => {
    handleSyncGitHub();
  }, [handleSyncGitHub]);

  // Keep drafts & custom integration targets synced across browser tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === DRAFTS_STORAGE_KEY) {
        setDrafts(draftRepository.list(scenariosRef.current));
      } else if (e.key === CUSTOM_PLAYER_TARGETS_STORAGE_KEY) {
        const latestTargets = loadCustomPlayerTargets();
        setCustomTargets(latestTargets);
        customTargetsRef.current = latestTargets;
        if (!isValidPlayerTargetId(playerTargetIdRef.current, latestTargets)) {
          handleSelectPlayerTarget(DEFAULT_PLAYER_TARGET_ID);
        }
      } else if (e.key === PLAYER_TARGET_STORAGE_KEY) {
        const nextId = getStoredPlayerTargetId(customTargetsRef.current);
        if (nextId !== playerTargetIdRef.current) {
          handleSelectPlayerTarget(nextId);
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [handleSelectPlayerTarget]);

  // Flush any pending save before closing tab
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (pendingSaveRef.current) {
        try {
          const pending = pendingSaveRef.current;
          draftRepository.update(
            pending.id,
            { title: pending.title, content: pending.content, assetId: pending.assetId },
            scenariosRef.current,
            pending.assetId
          );
          pendingSaveRef.current = null;
        } catch {
          // Ignore storage error during unload
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (syncNoticeTimerRef.current !== null) {
        window.clearTimeout(syncNoticeTimerRef.current);
      }
    };
  }, []);

  // Step 1 -> Step 2: Create a new document in browser localStorage and open the editor
  const handleSelectAssetForNewDraft = (assetId: string) => {
    const asset = scenarios[assetId];
    if (!asset || isCreatingDraft) return;

    flushPendingSave();
    setIsCreatingDraft(true);
    setDraftsError(null);

    try {
      const title = `${asset.id} の新規シナリオ`;
      const content = buildStarterScript(asset, title);
      const created = draftRepository.create(
        { title, assetId, content },
        scenariosRef.current
      );

      setDrafts((prev) => [created, ...prev]);
      setActiveDraftId(created.id);
      setSaveStatus('saved');
      setLastSavedAt(created.updatedAt);
      setSaveError(null);
      setView('editor');
    } catch (err: unknown) {
      setDraftsError(
        err instanceof Error ? err.message : '新規ドキュメントの作成に失敗しました。'
      );
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const handleOpenDraft = (draftId: string) => {
    if (draftId !== activeDraftId) {
      flushPendingSave();
    }
    setActiveDraftId(draftId);
    setSaveStatus('idle');
    setSaveError(null);
    setView('editor');
  };

  const handleDeleteDraft = (draftId: string) => {
    if (pendingSaveRef.current?.id === draftId) {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pendingSaveRef.current = null;
    }

    setDraftsError(null);
    try {
      draftRepository.remove(draftId);
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      if (activeDraftId === draftId) {
        setActiveDraftId(null);
        setView((prev) => (prev === 'editor' ? 'list' : prev));
      }
    } catch (err: unknown) {
      setDraftsError(
        err instanceof Error ? err.message : 'ドキュメントの削除に失敗しました。'
      );
    }
  };

  const handleToggleArchiveDraft = (draftId: string, archived: boolean): boolean => {
    setDraftsError(null);
    try {
      const confirmedArchived = draftRepository.setArchived(draftId, archived);
      setDrafts((prev) =>
        prev.map((d) => (d.id === draftId ? { ...d, archived: confirmedArchived } : d))
      );
      return true;
    } catch (err: unknown) {
      setDraftsError(
        err instanceof Error ? err.message : 'アーカイブ状態の更新に失敗しました。'
      );
      return false;
    }
  };

  const handleUpdateActiveDraft = (
    patch: Partial<Pick<EditorDraft, 'title' | 'assetId' | 'content'>>
  ) => {
    if (!activeDraftId || !activeDraft) return;

    const nextTitle = patch.title !== undefined ? patch.title : activeDraft.title;
    const nextContent = patch.content !== undefined ? patch.content : activeDraft.content;
    const nextAssetId = patch.assetId !== undefined ? patch.assetId : activeDraft.assetId;

    // Immediate local state update
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === activeDraftId
          ? { ...d, title: nextTitle, content: nextContent, assetId: nextAssetId }
          : d
      )
    );

    pendingSaveRef.current = {
      id: activeDraftId,
      title: nextTitle,
      content: nextContent,
      assetId: nextAssetId,
    };
    setSaveStatus('unsaved');
    setSaveError(null);

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (pendingSaveRef.current) {
        executeSave(pendingSaveRef.current);
      }
    }, AUTO_SAVE_DELAY_MS);
  };

  const handleSwitchToPicker = () => {
    flushPendingSave();
    setView('picker');
  };

  const handleSwitchToList = () => {
    flushPendingSave();
    setView('list');
  };

  const handleSwitchToTargets = () => {
    flushPendingSave();
    setView('targets');
  };

  const handleExportAllJson = () => {
    flushPendingSave();
    try {
      const latestDrafts = draftRepository.list(scenariosRef.current);
      const latestCustomTargets = customTargetsRef.current;
      const filename = exportAllDraftsAsJson(latestDrafts, {
        playerTargetId: playerTargetIdRef.current,
        customTargets: latestCustomTargets,
      });
      const targetNote =
        latestCustomTargets.length > 0
          ? `・手動連携先${latestCustomTargets.length}件`
          : '';
      showSyncNotice(
        'success',
        `${filename} をダウンロードしました（シナリオ${latestDrafts.length}件${targetNote}）`
      );
    } catch (err: unknown) {
      showSyncNotice(
        'error',
        err instanceof Error ? err.message : 'JSONのエクスポートに失敗しました。'
      );
    }
  };

  const handleExportTargetsJson = () => {
    try {
      const latestCustomTargets = customTargetsRef.current;
      const filename = exportTargetsAsJson(
        latestCustomTargets,
        playerTargetIdRef.current
      );
      showSyncNotice(
        'success',
        `${filename} をダウンロードしました（手動登録 ${latestCustomTargets.length}件）`
      );
    } catch (err: unknown) {
      showSyncNotice(
        'error',
        err instanceof Error ? err.message : '連携先JSONのエクスポートに失敗しました。'
      );
    }
  };

  const handleExportDraftText = (draft: EditorDraft) => {
    flushPendingSave();
    try {
      const filename = exportSingleDraftAsText(draft);
      showSyncNotice('success', `${filename} をダウンロードしました`);
    } catch (err: unknown) {
      showSyncNotice(
        'error',
        err instanceof Error ? err.message : 'テキストのエクスポートに失敗しました。'
      );
    }
  };

  const handleExportDraftJson = (draft: EditorDraft) => {
    flushPendingSave();
    try {
      const filename = exportSingleDraftAsJson(draft, {
        playerTargetId: playerTargetIdRef.current,
        customTargets: customTargetsRef.current,
      });
      showSyncNotice('success', `${filename} をダウンロードしました`);
    } catch (err: unknown) {
      showSyncNotice(
        'error',
        err instanceof Error ? err.message : 'JSONのエクスポートに失敗しました。'
      );
    }
  };

  const handleImportFile = async (
    file: File,
    options?: { openFirstImported?: boolean }
  ) => {
    flushPendingSave();
    setDraftsError(null);
    try {
      const rawText = await file.text();
      const result = draftRepository.importFromFileText(
        rawText,
        file.name,
        scenariosRef.current
      );

      setDrafts(result.drafts);
      setCustomTargets(result.customTargets);
      customTargetsRef.current = result.customTargets;

      if (
        result.restoredTargetId &&
        isValidPlayerTargetId(result.restoredTargetId, result.customTargets)
      ) {
        handleSelectPlayerTarget(result.restoredTargetId);
      }

      if (options?.openFirstImported && result.importedDrafts.length > 0) {
        setActiveDraftId(result.importedDrafts[0].id);
        setSaveStatus('saved');
        setLastSavedAt(result.importedDrafts[0].updatedAt);
        setSaveError(null);
        setView('editor');
      }

      const formatLabel = result.sourceFormat === 'json' ? 'JSON' : 'テキスト';
      const importedParts: string[] = [];
      if (result.importedDrafts.length > 0) {
        importedParts.push(`シナリオ${result.importedDrafts.length}件`);
      }
      if (result.importedTargetsCount > 0) {
        importedParts.push(`連携先${result.importedTargetsCount}件`);
      }

      const skippedParts: string[] = [];
      if (result.skippedCount > 0) {
        skippedParts.push(`シナリオ重複${result.skippedCount}件`);
      }
      if (result.skippedTargetsCount > 0) {
        skippedParts.push(`連携先重複${result.skippedTargetsCount}件`);
      }

      if (importedParts.length > 0) {
        const skippedNote =
          skippedParts.length > 0 ? `・${skippedParts.join('／')}スキップ` : '';
        showSyncNotice(
          'success',
          `${importedParts.join('・')}を読み込みました（${formatLabel}${skippedNote}）`
        );
      } else if (skippedParts.length > 0) {
        showSyncNotice(
          'success',
          `既に登録済みのためスキップしました（${skippedParts.join('・')}）`
        );
      } else {
        showSyncNotice('success', '設定データを読み込みました');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'ファイルのインポートに失敗しました。';
      setDraftsError(msg);
      showSyncNotice('error', msg);
    }
  };

  const handleOpenPreview = (
    override?: PreviewOverride,
    playbackMode: PlayerPlaybackMode = 'standard'
  ) => {
    if (!activeDraft) return;
    setPreviewSession({
      draftId: activeDraft.id,
      playbackMode,
      contentOverride: override?.content,
      previewLabel: override?.label,
    });
  };

  const handlePlayDraft = (
    draftId: string,
    playbackMode: PlayerPlaybackMode = 'standard'
  ) => {
    setPreviewSession({ draftId, playbackMode });
  };

  useEffect(() => {
    if (!isNavMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNavMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNavMenuOpen]);

  const currentViewLabel =
    view === 'picker'
      ? 'アセット選択'
      : view === 'targets'
        ? '連携先'
        : view === 'editor' && activeDraft
          ? 'エディター'
          : 'シナリオ一覧';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: Single row, dropdown menu on mobile/tablet (< lg), 3-zone bar on desktop (lg+) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-5 h-14 flex items-center justify-between gap-2 lg:gap-4 shrink-0">
        {/* Zone 1: Brand wordmark (sm+) & Mobile/Tablet Dropdown Trigger (< lg) */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleSwitchToList}
            className="hidden sm:inline-block text-sm xl:text-base font-bold tracking-tight text-slate-900 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            VisuNovエディター
          </button>

          {/* Mobile & Tablet Navigation Dropdown (< lg) */}
          <div className="relative lg:hidden">
            <button
              type="button"
              onClick={() => setIsNavMenuOpen((prev) => !prev)}
              aria-expanded={isNavMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 text-sm font-bold text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{currentViewLabel}</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-600 transition-transform duration-150 ${
                  isNavMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isNavMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsNavMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  aria-label="メインメニュー"
                  className="absolute left-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handleSwitchToList();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      view === 'list' || (view === 'editor' && !activeDraft)
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>シナリオ一覧</span>
                    </span>
                    {(view === 'list' || (view === 'editor' && !activeDraft)) && (
                      <Check className="w-4 h-4 text-teal-700 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handleSwitchToPicker();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      view === 'picker'
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Layers className="w-4 h-4 shrink-0" />
                      <span>アセット選択</span>
                    </span>
                    {view === 'picker' && (
                      <Check className="w-4 h-4 text-teal-700 shrink-0" />
                    )}
                  </button>

                  {activeDraft && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsNavMenuOpen(false);
                        setView('editor');
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        view === 'editor'
                          ? 'bg-teal-50 text-teal-900 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <PenLine className="w-4 h-4 shrink-0" />
                        <span className="truncate">エディター</span>
                      </span>
                      {view === 'editor' && (
                        <Check className="w-4 h-4 text-teal-700 shrink-0" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handleSwitchToTargets();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      view === 'targets'
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Globe className="w-4 h-4 shrink-0 text-teal-700" />
                      <span className="min-w-0 text-left">
                        <span className="block leading-tight">連携先</span>
                        <span className="block text-[11px] font-mono text-teal-800 truncate mt-0.5">
                          {playerTarget.label}
                        </span>
                      </span>
                    </span>
                    {view === 'targets' && (
                      <Check className="w-4 h-4 text-teal-700 shrink-0" />
                    )}
                  </button>

                  <div className="my-1.5 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    disabled={syncState.status === 'syncing'}
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handleSyncGitHub({ showFeedback: true });
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 shrink-0 ${
                        syncState.status === 'syncing' ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {syncState.status === 'syncing' ? 'アセット同期中...' : 'アセット同期'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Tablet Explicit Active Target Badge (md to lg) */}
          <button
            type="button"
            onClick={handleSwitchToTargets}
            title={`現在 ${playerTarget.label} と連携中（クリックして連携先を確認）`}
            className="hidden md:inline-flex lg:hidden items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>連携中: {playerTarget.label}</span>
          </button>
        </div>

        {/* Zone 2: Clean single-line text navigation links (Desktop lg+) */}
        <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-xs xl:text-sm font-medium text-slate-600 min-w-0">
          <button
            type="button"
            onClick={handleSwitchToList}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'list'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-teal-700'
                : 'hover:text-slate-900'
            }`}
          >
            シナリオ一覧
          </button>

          <button
            type="button"
            onClick={handleSwitchToPicker}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'picker'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-teal-700'
                : 'hover:text-slate-900'
            }`}
          >
            アセット選択
          </button>

          {activeDraft && (
            <button
              type="button"
              onClick={() => setView('editor')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'editor'
                  ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-teal-700'
                  : 'hover:text-slate-900'
              }`}
            >
              エディター
            </button>
          )}

          <button
            type="button"
            onClick={handleSwitchToTargets}
            title={`現在 ${playerTarget.label} と連携しています`}
            className={`inline-flex items-center gap-1.5 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'targets'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-teal-700'
                : 'hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>連携先</span>
            <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-md no-underline">
              {playerTarget.label}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSyncGitHub({ showFeedback: true })}
            disabled={syncState.status === 'syncing'}
            className="inline-flex items-center gap-1.5 py-1 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${
                syncState.status === 'syncing' ? 'animate-spin' : ''
              }`}
            />
            <span>{syncState.status === 'syncing' ? '同期中...' : 'アセット同期'}</span>
          </button>
        </nav>

        {/* Zone 3: Preview CTA buttons (Standard + Cinema Mode) */}
        <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => handleOpenPreview(undefined, 'standard')}
            disabled={!activeDraft}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="sm:hidden">プレビュー</span>
            <span className="hidden sm:inline">本番プレビュー</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenPreview(undefined, 'cinema')}
            disabled={!activeDraft}
            title="シネマモードで本番プレビュー (?mode=cinema)"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" />
            <span className="sm:hidden">シネマ</span>
            <span className="hidden sm:inline">シネマ再生</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0">
        {view === 'picker' ? (
          <AssetPicker
            scenarios={scenarios}
            syncState={syncState}
            playerTarget={playerTarget}
            isCreatingDraft={isCreatingDraft}
            draftsError={draftsError}
            onSelectAssetForNewDraft={handleSelectAssetForNewDraft}
            onSyncNow={() => handleSyncGitHub({ showFeedback: true })}
            onOpenTargets={handleSwitchToTargets}
          />
        ) : view === 'targets' ? (
          <IntegrationTargetsView
            targets={allPlayerTargets}
            activeTarget={playerTarget}
            syncState={syncState}
            onSelectTarget={handleSelectPlayerTarget}
            onAddCustomTarget={handleAddCustomTarget}
            onDeleteCustomTarget={handleDeleteCustomTarget}
            onExportTargetsJson={handleExportTargetsJson}
            onImportJson={(file) => handleImportFile(file)}
            onSyncNow={() => handleSyncGitHub({ showFeedback: true })}
          />
        ) : view === 'editor' && activeDraft ? (
          <ScriptEditorWorkspace
            draft={activeDraft}
            scenarios={scenarios}
            playerTarget={playerTarget}
            saveStatus={saveStatus}
            lastSavedAt={lastSavedAt}
            saveError={saveError}
            onUpdateDraft={handleUpdateActiveDraft}
            onManualSave={flushPendingSave}
            onOpenPreview={handleOpenPreview}
            onExportText={() => handleExportDraftText(activeDraft)}
            onExportJson={() => handleExportDraftJson(activeDraft)}
            onImportFile={(file) => handleImportFile(file, { openFirstImported: true })}
          />
        ) : (
          <ScenarioListView
            drafts={drafts}
            activeDraftId={activeDraftId}
            playerTarget={playerTarget}
            draftsError={draftsError}
            onPlayDraft={handlePlayDraft}
            onOpenDraft={handleOpenDraft}
            onToggleArchive={handleToggleArchiveDraft}
            onDeleteDraft={handleDeleteDraft}
            onCreateNew={handleSwitchToPicker}
            onOpenTargets={handleSwitchToTargets}
            onExportAllJson={handleExportAllJson}
            onExportDraftText={handleExportDraftText}
            onImportFile={(file) => handleImportFile(file)}
          />
        )}
      </div>

      {/* Production Environment Preview Modal */}
      {previewDraft && previewSession && (
        <ProductionPreviewModal
          isOpen={Boolean(previewDraft)}
          title={previewDraft.title}
          content={previewSession.contentOverride ?? previewDraft.content}
          playerTarget={playerTarget}
          playbackMode={previewSession.playbackMode}
          onChangePlaybackMode={(nextMode) =>
            setPreviewSession((prev) => (prev ? { ...prev, playbackMode: nextMode } : prev))
          }
          previewLabel={previewSession.previewLabel}
          onPlayFromBeginning={
            previewSession.contentOverride
              ? () =>
                  setPreviewSession({
                    draftId: previewDraft.id,
                    playbackMode: previewSession.playbackMode,
                  })
              : undefined
          }
          onClose={() => setPreviewSession(null)}
        />
      )}

      {/* Manual Asset Sync Feedback Toast */}
      {syncNotice && (
        <button
          type="button"
          onClick={() => setSyncNotice(null)}
          role="status"
          aria-live="polite"
          className={`fixed top-16 right-4 z-40 max-w-sm px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-semibold flex items-center gap-2 text-left cursor-pointer transition-opacity ${
            syncNotice.type === 'success'
              ? 'bg-teal-900 text-white border-teal-800'
              : 'bg-amber-50 text-amber-900 border-amber-300'
          }`}
        >
          {syncNotice.type === 'success' ? (
            <Check className="w-4 h-4 shrink-0 text-teal-300" />
          ) : (
            <RefreshCw className="w-4 h-4 shrink-0 text-amber-700" />
          )}
          <span>{syncNotice.message}</span>
        </button>
      )}
    </div>
  );
}
