/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorDraft, ScenarioConfig } from '../types';
import { parseBlogContent } from '../utils/parser';

export const DRAFTS_STORAGE_KEY = 'visunov_editor_drafts_v1';

interface StoredDraftRecord {
  id: string;
  title: string;
  assetId?: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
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
}

export const draftRepository = new LocalStorageDraftRepository();
