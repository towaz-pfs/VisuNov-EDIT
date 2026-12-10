/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorDraft, ScenarioConfig } from '../types';
import {
  loadCustomPlayerTargets,
  mergeCustomPlayerTargets,
  PlayerTargetConfig,
} from './githubScenarioSync';
import { parseBlogContent } from '../utils/parser';

export const DRAFTS_STORAGE_KEY = 'visunov_editor_drafts_v1';
export const SETTINGS_STORAGE_KEY = 'visunov_editor_settings_v1';

export type StoredEditorMode = 'chat' | 'text';

export interface EditorSettings {
  editorMode?: StoredEditorMode;
}

interface StoredDraftRecord {
  id: string;
  title: string;
  assetId?: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface BackupPayload {
  format: 'visunov-editor-backup';
  version: 1;
  exportedAt: string;
  playerTargetId?: string;
  customTargets?: PlayerTargetConfig[];
  settings?: EditorSettings;
  drafts: EditorDraft[];
}

export interface TargetsBackupPayload {
  format: 'visunov-editor-targets';
  version: 1;
  exportedAt: string;
  playerTargetId?: string;
  customTargets: PlayerTargetConfig[];
}

export interface ImportFileResult {
  drafts: EditorDraft[];
  importedDrafts: EditorDraft[];
  skippedCount: number;
  sourceFormat: 'json' | 'text';
  restoredTargetId?: string;
  restoredSettings?: EditorSettings;
  customTargets: PlayerTargetConfig[];
  importedTargetsCount: number;
  skippedTargetsCount: number;
}

export function getStoredEditorSettings(): EditorSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const next: EditorSettings = {};
    if (parsed.editorMode === 'chat' || parsed.editorMode === 'text') {
      next.editorMode = parsed.editorMode;
    }
    return next;
  } catch {
    return {};
  }
}

export function setStoredEditorSettings(patch: Partial<EditorSettings>): EditorSettings {
  const current = getStoredEditorSettings();
  const next: EditorSettings = { ...current, ...patch };
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

/**
 * Infer the most suitable asset ID from script text so loaded documents
 * automatically display the right character/scene insertion palette.
 */
export function detectAssetIdFromContent(
  content: string,
  scenarios: Record<string, ScenarioConfig>,
  fallbackAssetId?: string
): string {
  const scenarioKeys = Object.keys(scenarios);
  const defaultKey =
    fallbackAssetId && scenarios[fallbackAssetId]
      ? fallbackAssetId
      : scenarioKeys[0] || '汎用';

  if (!content) return defaultKey;

  const parsed = parseBlogContent(content);
  const parsedId = parsed[0]?.id?.trim();
  if (parsedId) {
    if (scenarios[parsedId]) return parsedId;
    const partial = scenarioKeys.find(
      (k) => parsedId.includes(k) || k.includes(parsedId)
    );
    if (partial) return partial;
  }

  for (const key of scenarioKeys) {
    if (content.includes(`【${key}】`)) {
      return key;
    }
  }

  return defaultKey;
}

/**
 * Extract a display title from VisuNov script text (`【タイトル】` block), falling back to filename.
 */
export function detectTitleFromContent(content: string, fallbackTitle: string): string {
  if (content) {
    const parsed = parseBlogContent(content);
    const parsedTitle = parsed[0]?.title?.trim();
    if (parsedTitle && parsedTitle !== '無題のシナリオ') {
      return parsedTitle;
    }

    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const inlineMatch = line.match(/^【タイトル】\s*(.+)$/);
      if (inlineMatch && inlineMatch[1].trim()) {
        return inlineMatch[1].trim();
      }
      if (line === '【タイトル】') {
        for (let j = i + 1; j < lines.length; j++) {
          const candidate = lines[j].trim();
          if (candidate && !candidate.startsWith('【')) {
            return candidate;
          }
          if (candidate.startsWith('【')) break;
        }
      }
    }
  }

  return fallbackTitle.trim() || 'インポートしたシナリオ';
}

/**
 * Generate a clean, immediately playable starter script for a chosen asset.
 */
export function buildStarterScript(asset: ScenarioConfig, title?: string): string {
  const charKeys = Object.keys(asset.characters);
  const sceneKeys = Object.keys(asset.scenes);

  const firstScene = sceneKeys.includes('標準') ? '標準' : sceneKeys[0] || '標準';
  const initialChars = charKeys.slice(0, 2);
  const scriptTitle = title?.trim() || `${asset.id} の新規エピソード`;

  const lines: string[] = [
    '【タイトル】',
    scriptTitle,
    '',
    `【${asset.id}】`,
    `【シーン】${firstScene}`,
  ];

  if (initialChars.length > 0) {
    lines.push(`【登場人物】${initialChars.join('、')}`);
    lines.push('');
    lines.push(`${initialChars[0]}: ここから会話シナリオを書き始められます。`);
    if (initialChars[1]) {
      lines.push(
        `${initialChars[1]}: 左側のパレットから役名やシーンをワンクリックで挿入できます。`
      );
    }
  } else {
    lines.push('');
    lines.push('ここにナレーションやセリフを入力してください。');
  }

  lines.push('');
  lines.push('【おわり】');

  return lines.join('\n');
}

function generateDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readStoredRecords(): StoredDraftRecord[] {
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredDraftRecord =>
        Boolean(item) && typeof item === 'object' && typeof item.id === 'string'
    );
  } catch {
    return [];
  }
}

function writeStoredRecords(records: StoredDraftRecord[]): void {
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    throw new Error(
      'ブラウザの保存容量が上限に達したか、ストレージへの書き込みが許可されていません。'
    );
  }
}

function mapRecordToDraft(
  record: StoredDraftRecord,
  scenarios: Record<string, ScenarioConfig>,
  preferredAssetId?: string
): EditorDraft {
  const content = typeof record.content === 'string' ? record.content : '';
  const fallbackAsset = preferredAssetId || record.assetId;
  const now = new Date().toISOString();
  return {
    id: record.id,
    title:
      typeof record.title === 'string' && record.title.trim()
        ? record.title
        : '無題のドキュメント',
    assetId: detectAssetIdFromContent(content, scenarios, fallbackAsset),
    content,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : now,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : now,
    archived: Boolean(record.archived),
  };
}

function formatFilenameTimestamp(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}-${hh}${min}`;
}

export function sanitizeFilename(name: string, fallback: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  return cleaned || fallback;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildBackupPayload(
  drafts: EditorDraft[],
  options?: {
    playerTargetId?: string;
    customTargets?: PlayerTargetConfig[];
    settings?: EditorSettings;
  }
): BackupPayload {
  return {
    format: 'visunov-editor-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    playerTargetId: options?.playerTargetId,
    customTargets: options?.customTargets ?? loadCustomPlayerTargets(),
    settings: options?.settings ?? getStoredEditorSettings(),
    drafts,
  };
}

export function exportAllDraftsAsJson(
  drafts: EditorDraft[],
  options?: {
    playerTargetId?: string;
    customTargets?: PlayerTargetConfig[];
    settings?: EditorSettings;
  }
): string {
  const filename = `visunov-scenarios-${formatFilenameTimestamp()}.json`;
  const payload = buildBackupPayload(drafts, options);
  downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  return filename;
}

export function exportTargetsAsJson(
  customTargets: PlayerTargetConfig[],
  playerTargetId?: string
): string {
  const filename = `visunov-targets-${formatFilenameTimestamp()}.json`;
  const payload: TargetsBackupPayload = {
    format: 'visunov-editor-targets',
    version: 1,
    exportedAt: new Date().toISOString(),
    playerTargetId,
    customTargets,
  };
  downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  return filename;
}

export function exportSingleDraftAsJson(
  draft: EditorDraft,
  options?: {
    playerTargetId?: string;
    customTargets?: PlayerTargetConfig[];
    settings?: EditorSettings;
  }
): string {
  const baseName = sanitizeFilename(draft.title, 'visunov-scenario');
  const filename = `${baseName}.json`;
  const payload = buildBackupPayload([draft], options);
  downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  return filename;
}

export function exportSingleDraftAsText(draft: EditorDraft): string {
  const baseName = sanitizeFilename(draft.title, 'visunov-scenario');
  const filename = `${baseName}.txt`;
  downloadTextFile(filename, draft.content, 'text/plain;charset=utf-8');
  return filename;
}

function normalizeCandidateDraft(
  raw: unknown,
  scenarios: Record<string, ScenarioConfig>
): StoredDraftRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.content !== 'string') return null;

  const now = new Date().toISOString();
  const content = obj.content;
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : detectTitleFromContent(content, 'インポートしたシナリオ');
  const preferredAsset = typeof obj.assetId === 'string' ? obj.assetId : undefined;
  const assetId = detectAssetIdFromContent(content, scenarios, preferredAsset);

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateDraftId(),
    title,
    assetId,
    content,
    createdAt:
      typeof obj.createdAt === 'string' && !Number.isNaN(new Date(obj.createdAt).getTime())
        ? obj.createdAt
        : now,
    updatedAt:
      typeof obj.updatedAt === 'string' && !Number.isNaN(new Date(obj.updatedAt).getTime())
        ? obj.updatedAt
        : now,
    archived: Boolean(obj.archived),
  };
}

class LocalStorageDraftRepository {
  list(scenarios: Record<string, ScenarioConfig>): EditorDraft[] {
    const records = readStoredRecords();
    return records
      .map((rec) => mapRecordToDraft(rec, scenarios))
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }

  create(
    input: { title: string; assetId: string; content: string },
    scenarios: Record<string, ScenarioConfig>
  ): EditorDraft {
    const now = new Date().toISOString();
    const record: StoredDraftRecord = {
      id: generateDraftId(),
      title: input.title.trim() || `${input.assetId} の新規シナリオ`,
      assetId: input.assetId,
      content: input.content,
      createdAt: now,
      updatedAt: now,
      archived: false,
    };

    const records = readStoredRecords();
    writeStoredRecords([record, ...records]);
    return mapRecordToDraft(record, scenarios, input.assetId);
  }

  update(
    id: string,
    payload: { title: string; content: string; assetId?: string },
    scenarios: Record<string, ScenarioConfig>,
    preferredAssetId?: string
  ): { updatedAt: string; draft?: EditorDraft } {
    const updatedAt = new Date().toISOString();
    const records = readStoredRecords();
    let updatedRecord: StoredDraftRecord | null = null;

    const nextRecords = records.map((rec) => {
      if (rec.id !== id) return rec;
      updatedRecord = {
        ...rec,
        title: payload.title,
        content: payload.content,
        assetId: payload.assetId ?? preferredAssetId ?? rec.assetId,
        updatedAt,
      };
      return updatedRecord;
    });

    if (!updatedRecord) {
      return { updatedAt };
    }

    writeStoredRecords(nextRecords);
    return {
      updatedAt,
      draft: mapRecordToDraft(updatedRecord, scenarios, payload.assetId ?? preferredAssetId),
    };
  }

  setArchived(id: string, archived: boolean): boolean {
    const records = readStoredRecords();
    const nextRecords = records.map((rec) =>
      rec.id === id ? { ...rec, archived } : rec
    );
    writeStoredRecords(nextRecords);
    return archived;
  }

  remove(id: string): void {
    const records = readStoredRecords();
    const nextRecords = records.filter((rec) => rec.id !== id);
    writeStoredRecords(nextRecords);
  }

  importFromFileText(
    rawText: string,
    fileName: string,
    scenarios: Record<string, ScenarioConfig>
  ): ImportFileResult {
    const cleanedText = rawText.replace(/^\uFEFF/, '');
    const trimmed = cleanedText.trim();
    if (!trimmed) {
      throw new Error('ファイルが空のため読み込めませんでした。');
    }

    const isJsonExtension = /\.json$/i.test(fileName);
    const looksLikeJson =
      isJsonExtension || trimmed.startsWith('{') || trimmed.startsWith('[');

    let candidates: StoredDraftRecord[] = [];
    let sourceFormat: 'json' | 'text' = 'text';
    let restoredTargetId: string | undefined;
    let restoredSettings: EditorSettings | undefined;
    let customTargets = loadCustomPlayerTargets();
    let importedTargetsCount = 0;
    let skippedTargetsCount = 0;

    if (looksLikeJson) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        if (isJsonExtension) {
          throw new Error('JSONファイルの形式が正しくありません。');
        }
        parsed = null;
      }

      if (parsed !== null) {
        sourceFormat = 'json';
        if (Array.isArray(parsed)) {
          candidates = parsed
            .map((item) => normalizeCandidateDraft(item, scenarios))
            .filter((item): item is StoredDraftRecord => item !== null);
          if (candidates.length === 0) {
            const targetMerge = mergeCustomPlayerTargets(parsed);
            customTargets = targetMerge.customTargets;
            importedTargetsCount = targetMerge.addedCount;
            skippedTargetsCount = targetMerge.skippedCount;
          }
        } else if (parsed && typeof parsed === 'object') {
          const obj = parsed as Record<string, unknown>;
          if (typeof obj.playerTargetId === 'string') {
            restoredTargetId = obj.playerTargetId;
          }
          if (obj.settings && typeof obj.settings === 'object') {
            const s = obj.settings as Record<string, unknown>;
            if (s.editorMode === 'chat' || s.editorMode === 'text') {
              restoredSettings = setStoredEditorSettings({ editorMode: s.editorMode });
            }
          }

          const rawTargetsArray = Array.isArray(obj.customTargets)
            ? obj.customTargets
            : Array.isArray(obj.targets)
              ? obj.targets
              : null;
          if (rawTargetsArray) {
            const targetMerge = mergeCustomPlayerTargets(rawTargetsArray);
            customTargets = targetMerge.customTargets;
            importedTargetsCount = targetMerge.addedCount;
            skippedTargetsCount = targetMerge.skippedCount;
          } else if (
            typeof obj.githubOwner === 'string' ||
            typeof obj.owner === 'string' ||
            typeof obj.account === 'string'
          ) {
            const targetMerge = mergeCustomPlayerTargets([obj]);
            customTargets = targetMerge.customTargets;
            importedTargetsCount = targetMerge.addedCount;
            skippedTargetsCount = targetMerge.skippedCount;
          }

          if (Array.isArray(obj.drafts)) {
            candidates = obj.drafts
              .map((item) => normalizeCandidateDraft(item, scenarios))
              .filter((item): item is StoredDraftRecord => item !== null);
          } else {
            const single = normalizeCandidateDraft(obj, scenarios);
            if (single) {
              candidates = [single];
            }
          }
        }

        const hasTargetsData = importedTargetsCount > 0 || skippedTargetsCount > 0;
        if (
          candidates.length === 0 &&
          !restoredSettings &&
          !restoredTargetId &&
          !hasTargetsData
        ) {
          throw new Error('読み込めるシナリオまたは連携先データが見つかりませんでした。');
        }
      }
    }

    if (sourceFormat === 'text') {
      const baseTitle = fileName.replace(/\.[^.]+$/, '') || 'インポートしたシナリオ';
      const title = detectTitleFromContent(cleanedText, baseTitle);
      const assetId = detectAssetIdFromContent(cleanedText, scenarios);
      const now = new Date().toISOString();
      candidates = [
        {
          id: generateDraftId(),
          title,
          assetId,
          content: cleanedText,
          createdAt: now,
          updatedAt: now,
          archived: false,
        },
      ];
    }

    const existing = readStoredRecords();
    const existingIds = new Set(existing.map((r) => r.id));
    const newRecords: StoredDraftRecord[] = [];
    let skippedCount = 0;

    for (const candidate of candidates) {
      const isExactDuplicate = existing.some(
        (r) => r.title === candidate.title && r.content === candidate.content
      );
      if (isExactDuplicate) {
        skippedCount += 1;
        continue;
      }

      const safeId = existingIds.has(candidate.id) ? generateDraftId() : candidate.id;
      existingIds.add(safeId);
      newRecords.push({
        ...candidate,
        id: safeId,
      });
    }

    const mergedRecords = [...newRecords, ...existing];
    if (newRecords.length > 0) {
      writeStoredRecords(mergedRecords);
    }

    const allDrafts = mergedRecords
      .map((rec) => mapRecordToDraft(rec, scenarios))
      .sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

    const importedDrafts = newRecords.map((rec) => mapRecordToDraft(rec, scenarios));

    return {
      drafts: allDrafts,
      importedDrafts,
      skippedCount,
      sourceFormat,
      restoredTargetId,
      restoredSettings,
      customTargets,
      importedTargetsCount,
      skippedTargetsCount,
    };
  }
}

export const draftRepository = new LocalStorageDraftRepository();
