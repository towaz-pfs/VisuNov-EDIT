/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CharacterConfig, ItemConfig, ScenarioConfig } from '../types';
import { DEFAULT_SCENARIOS } from '../data/scenarios';

export type PlayerTargetId = string;

export interface PlayerTargetConfig {
  id: PlayerTargetId;
  label: string;
  description: string;
  githubOwner: string;
  githubRepo: string;
  playerUrl: string;
  playerOrigin: string;
  displayHost: string;
  isCustom?: boolean;
}

export interface CustomPlayerTargetInput {
  githubOwner: string;
  githubRepo?: string;
  label?: string;
  description?: string;
}

export const VISUNOV_PLAYER_TARGET: PlayerTargetConfig = {
  id: 'towaz-pfs-visunov',
  label: 'towaz-pfs (VisuNov)',
  description: 'VisuNov 本番プレイヤーおよび公式アセット定義と連携します。',
  githubOwner: 'towaz-pfs',
  githubRepo: 'VisuNov',
  playerUrl: 'https://towaz-pfs.github.io/VisuNov/',
  playerOrigin: 'https://towaz-pfs.github.io',
  displayHost: 'towaz-pfs.github.io/VisuNov',
  isCustom: false,
};

/**
 * Built-in player integration targets.
 */
export const BUILTIN_PLAYER_TARGETS: PlayerTargetConfig[] = [VISUNOV_PLAYER_TARGET];

export const DEFAULT_PLAYER_TARGET_ID: PlayerTargetId = VISUNOV_PLAYER_TARGET.id;
export const PLAYER_TARGET_STORAGE_KEY = 'adv_editor_player_target';
export const CUSTOM_PLAYER_TARGETS_STORAGE_KEY = 'visunov_editor_custom_targets_v1';

const GITHUB_OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GITHUB_REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * Parse a GitHub account name, `owner/repo`, GitHub URL, or GitHub Pages URL
 * into `{ githubOwner, githubRepo? }`.
 */
export function parseAccountOrUrlInput(rawInput: string): {
  githubOwner: string;
  githubRepo?: string;
} {
  const trimmed = rawInput.trim().replace(/^@+/, '');
  if (!trimmed) {
    return { githubOwner: '' };
  }

  // Match GitHub Pages URL: https://<owner>.github.io/<repo>/
  const pagesMatch = trimmed.match(
    /^https?:\/\/([A-Za-z0-9-]+)\.github\.io(?:\/([A-Za-z0-9._-]+))?/i
  );
  if (pagesMatch) {
    return {
      githubOwner: pagesMatch[1],
      githubRepo: pagesMatch[2] || undefined,
    };
  }

  // Match GitHub repo/profile URL: https://github.com/<owner>/<repo>
  const ghMatch = trimmed.match(
    /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9-]+)(?:\/([A-Za-z0-9._-]+))?/i
  );
  if (ghMatch) {
    const repo = ghMatch[2]?.replace(/\.git$/i, '');
    return {
      githubOwner: ghMatch[1],
      githubRepo: repo || undefined,
    };
  }

  // Match shorthand: owner/repo
  const slashMatch = trimmed.match(/^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/);
  if (slashMatch) {
    return {
      githubOwner: slashMatch[1],
      githubRepo: slashMatch[2].replace(/\.git$/i, ''),
    };
  }

  return { githubOwner: trimmed };
}

export function buildCustomTargetId(githubOwner: string, githubRepo: string): string {
  const ownerLower = githubOwner.trim().toLowerCase();
  const repoLower = githubRepo.trim().toLowerCase();
  if (
    ownerLower === VISUNOV_PLAYER_TARGET.githubOwner.toLowerCase() &&
    repoLower === VISUNOV_PLAYER_TARGET.githubRepo.toLowerCase()
  ) {
    return VISUNOV_PLAYER_TARGET.id;
  }
  return `custom-${ownerLower}-${repoLower}`;
}

export function createCustomPlayerTarget(
  input: CustomPlayerTargetInput
): PlayerTargetConfig {
  const parsed = parseAccountOrUrlInput(input.githubOwner);
  const githubOwner = parsed.githubOwner.trim();
  const rawRepo = (input.githubRepo?.trim() || parsed.githubRepo || 'VisuNov').replace(
    /^\/+|\/+$/g,
    ''
  );
  const githubRepo = rawRepo || 'VisuNov';

  if (!githubOwner) {
    throw new Error('GitHubアカウント名を入力してください。');
  }
  if (!GITHUB_OWNER_REGEX.test(githubOwner)) {
    throw new Error(
      'GitHubアカウント名は半角英数字とハイフンのみで入力してください（先頭・末尾ハイフン不可）。'
    );
  }
  if (!GITHUB_REPO_REGEX.test(githubRepo)) {
    throw new Error(
      'リポジトリ名は半角英数字・ハイフン・アンダースコア・ドットのみで入力してください。'
    );
  }

  const id = buildCustomTargetId(githubOwner, githubRepo);
  const label = input.label?.trim() || `${githubOwner} (${githubRepo})`;
  const description =
    input.description?.trim() ||
    `手動登録された連携先（${githubOwner}/${githubRepo}）`;
  const playerOrigin = `https://${githubOwner}.github.io`;
  const playerUrl = `${playerOrigin}/${githubRepo}/`;
  const displayHost = `${githubOwner}.github.io/${githubRepo}`;

  return {
    id,
    label,
    description,
    githubOwner,
    githubRepo,
    playerUrl,
    playerOrigin,
    displayHost,
    isCustom: id !== VISUNOV_PLAYER_TARGET.id,
  };
}

export function normalizeCustomPlayerTarget(raw: unknown): PlayerTargetConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const rawOwner =
    typeof obj.githubOwner === 'string'
      ? obj.githubOwner
      : typeof obj.owner === 'string'
        ? obj.owner
        : typeof obj.account === 'string'
          ? obj.account
          : '';
  const rawRepo =
    typeof obj.githubRepo === 'string'
      ? obj.githubRepo
      : typeof obj.repo === 'string'
        ? obj.repo
        : '';

  if (!rawOwner.trim()) return null;

  try {
    const built = createCustomPlayerTarget({
      githubOwner: rawOwner,
      githubRepo: rawRepo || undefined,
      label: typeof obj.label === 'string' ? obj.label : undefined,
      description: typeof obj.description === 'string' ? obj.description : undefined,
    });
    // Never duplicate the built-in target in custom list
    if (!built.isCustom) return null;
    return built;
  } catch {
    return null;
  }
}

export function loadCustomPlayerTargets(): PlayerTargetConfig[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLAYER_TARGETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>([VISUNOV_PLAYER_TARGET.id]);
    const list: PlayerTargetConfig[] = [];
    for (const item of parsed) {
      const normalized = normalizeCustomPlayerTarget(item);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        list.push(normalized);
      }
    }
    return list;
  } catch {
    return [];
  }
}

export function saveCustomPlayerTargets(targets: PlayerTargetConfig[]): void {
  const clean = targets.filter((t) => t.isCustom && t.id !== VISUNOV_PLAYER_TARGET.id);
  try {
    window.localStorage.setItem(CUSTOM_PLAYER_TARGETS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    throw new Error('連携先設定をブラウザに保存できませんでした。');
  }
}

export function addCustomPlayerTarget(input: CustomPlayerTargetInput): {
  target: PlayerTargetConfig;
  customTargets: PlayerTargetConfig[];
  alreadyExists: boolean;
} {
  const candidate = createCustomPlayerTarget(input);
  const existing = loadCustomPlayerTargets();

  if (candidate.id === VISUNOV_PLAYER_TARGET.id) {
    return {
      target: VISUNOV_PLAYER_TARGET,
      customTargets: existing,
      alreadyExists: true,
    };
  }

  const found = existing.find((t) => t.id === candidate.id);
  if (found) {
    return {
      target: found,
      customTargets: existing,
      alreadyExists: true,
    };
  }

  const next = [...existing, candidate];
  saveCustomPlayerTargets(next);
  return {
    target: candidate,
    customTargets: next,
    alreadyExists: false,
  };
}

export function removeCustomPlayerTarget(targetId: PlayerTargetId): PlayerTargetConfig[] {
  const existing = loadCustomPlayerTargets();
  const next = existing.filter((t) => t.id !== targetId);
  saveCustomPlayerTargets(next);
  return next;
}

export function mergeCustomPlayerTargets(rawItems: unknown[]): {
  customTargets: PlayerTargetConfig[];
  addedCount: number;
  skippedCount: number;
} {
  const existing = loadCustomPlayerTargets();
  const existingIds = new Set<string>([
    VISUNOV_PLAYER_TARGET.id,
    ...existing.map((t) => t.id),
  ]);

  const added: PlayerTargetConfig[] = [];
  let skippedCount = 0;

  for (const raw of rawItems) {
    const normalized = normalizeCustomPlayerTarget(raw);
    if (!normalized) continue;
    if (existingIds.has(normalized.id)) {
      skippedCount += 1;
      continue;
    }
    existingIds.add(normalized.id);
    added.push(normalized);
  }

  const merged = [...existing, ...added];
  if (added.length > 0) {
    saveCustomPlayerTargets(merged);
  }

  return {
    customTargets: merged,
    addedCount: added.length,
    skippedCount,
  };
}

export function getAllPlayerTargets(
  customTargets: PlayerTargetConfig[] = loadCustomPlayerTargets()
): PlayerTargetConfig[] {
  return [...BUILTIN_PLAYER_TARGETS, ...customTargets];
}

export function isValidPlayerTargetId(
  value: string | null | undefined,
  customTargets: PlayerTargetConfig[] = loadCustomPlayerTargets()
): value is PlayerTargetId {
  if (!value) return false;
  return getAllPlayerTargets(customTargets).some((t) => t.id === value);
}

export function getStoredPlayerTargetId(
  customTargets: PlayerTargetConfig[] = loadCustomPlayerTargets()
): PlayerTargetId {
  try {
    const stored = window.localStorage.getItem(PLAYER_TARGET_STORAGE_KEY);
    if (isValidPlayerTargetId(stored, customTargets)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_PLAYER_TARGET_ID;
}

export function setStoredPlayerTargetId(targetId: PlayerTargetId): void {
  try {
    window.localStorage.setItem(PLAYER_TARGET_STORAGE_KEY, targetId);
  } catch {
    // Ignore storage quota errors
  }
}

export function getPlayerTargetConfig(
  targetId: PlayerTargetId = DEFAULT_PLAYER_TARGET_ID,
  customTargets: PlayerTargetConfig[] = loadCustomPlayerTargets()
): PlayerTargetConfig {
  return (
    getAllPlayerTargets(customTargets).find((t) => t.id === targetId) ??
    VISUNOV_PLAYER_TARGET
  );
}

export function getCacheKeyForTarget(targetId: PlayerTargetId): string {
  return `adv-editor-github-scenarios-cache-${targetId}-v2`;
}

/**
 * Generate the blog HTML anchor tag that launches the selected player with `?auto=1`.
 */
export function buildPlayerLaunchLinkTag(
  target: PlayerTargetConfig = VISUNOV_PLAYER_TARGET
): string {
  const baseUrl = target.playerUrl.endsWith('/') ? target.playerUrl : `${target.playerUrl}/`;
  return `<p><a href="${baseUrl}?auto=1" referrerpolicy="unsafe-url" target="_blank">プレイヤーを起動</a></p>`;
}

interface CachedScenariosPayload {
  scenarios: Record<string, ScenarioConfig>;
  branch: string;
  syncedAt: string;
}

export interface SyncScenariosResult {
  scenarios: Record<string, ScenarioConfig>;
  source: 'github' | 'cache' | 'bundled';
  branch?: string;
  syncedAt: string | null;
  error?: string;
}

/**
 * Resolve a relative import path inside `src/data/scenarios.ts` to a raw GitHub URL.
 */
function resolveRepoAssetUrl(
  importPath: string,
  branch: string,
  target: PlayerTargetConfig
): string {
  const trimmed = importPath.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }

  // scenarios.ts lives under `src/data/`
  const baseParts = ['src', 'data'];
  const relParts = trimmed.split('/');

  for (const part of relParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }

  const normalizedPath = baseParts.join('/');
  return `https://raw.githubusercontent.com/${target.githubOwner}/${target.githubRepo}/${branch}/${normalizedPath}`;
}

/**
 * Resolve a direct string URL inside `scenarios.ts` (e.g. `./assets/images/...` in public/)
 * against the selected player's deployed base URL (`target.playerUrl`).
 */
function resolveScenarioAssetUrl(rawUrl: string, target: PlayerTargetConfig): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:|blob:|#)/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  const baseUrl = target.playerUrl.endsWith('/')
    ? target.playerUrl
    : `${target.playerUrl}/`;
  const relativePath = trimmed.replace(/^(\.\/|\/)+/, '');
  try {
    return new URL(relativePath, baseUrl).toString();
  } catch {
    return `${baseUrl}${relativePath}`;
  }
}

/**
 * Extract `import VarName from '...';` declarations and resolve them to GitHub raw URLs.
 */
function extractImportMap(
  sourceCode: string,
  branch: string,
  target: PlayerTargetConfig
): Map<string, string> {
  const map = new Map<string, string>();
  const importRegex = /^\s*import\s+([A-Za-z_$][\w$]*)\s+from\s+['"]([^'"]+)['"]\s*;?/gm;

  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(sourceCode)) !== null) {
    const [, identifier, relativePath] = match;
    map.set(identifier, resolveRepoAssetUrl(relativePath, branch, target));
  }

  return map;
}

/**
 * Safe, zero-eval recursive-descent parser for JS/TS object literals.
 * Supports comments, single/double/template strings, trailing commas, unquoted keys,
 * and identifier resolution against the extracted import map.
 */
class ObjectLiteralParser {
  private pos: number;
  private readonly src: string;
  private readonly importMap: Map<string, string>;

  constructor(src: string, startIndex: number, importMap: Map<string, string>) {
    this.src = src;
    this.pos = startIndex;
    this.importMap = importMap;
  }

  private skipTrivia(): void {
    const len = this.src.length;
    while (this.pos < len) {
      const ch = this.src[this.pos];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        this.pos++;
        continue;
      }
      // Line comment
      if (ch === '/' && this.src[this.pos + 1] === '/') {
        this.pos += 2;
        while (this.pos < len && this.src[this.pos] !== '\n') {
          this.pos++;
        }
        continue;
      }
      // Block comment
      if (ch === '/' && this.src[this.pos + 1] === '*') {
        this.pos += 2;
        while (this.pos < len && !(this.src[this.pos] === '*' && this.src[this.pos + 1] === '/')) {
          this.pos++;
        }
        this.pos += 2;
        continue;
      }
      break;
    }
  }

  private parseString(): string {
    const quote = this.src[this.pos];
    this.pos++;
    let result = '';
    const len = this.src.length;

    while (this.pos < len) {
      const ch = this.src[this.pos];
      if (ch === '\\') {
        this.pos++;
        if (this.pos >= len) break;
        const next = this.src[this.pos];
        switch (next) {
          case 'n':
            result += '\n';
            break;
          case 'r':
            result += '\r';
            break;
          case 't':
            result += '\t';
            break;
          case '\\':
            result += '\\';
            break;
          case "'":
            result += "'";
            break;
          case '"':
            result += '"';
            break;
          case '`':
            result += '`';
            break;
          case 'u': {
            const hex = this.src.slice(this.pos + 1, this.pos + 5);
            if (/^[0-9a-fA-F]{4}$/.test(hex)) {
              result += String.fromCharCode(parseInt(hex, 16));
              this.pos += 4;
            } else {
              result += 'u';
            }
            break;
          }
          default:
            result += next;
            break;
        }
        this.pos++;
        continue;
      }
      if (ch === quote) {
        this.pos++;
        return result;
      }
      result += ch;
      this.pos++;
    }

    throw new Error('Unterminated string literal in scenarios.ts');
  }

  private parseIdentifier(): string {
    const start = this.pos;
    while (this.pos < this.src.length && /[A-Za-z0-9_$]/.test(this.src[this.pos])) {
      this.pos++;
    }
    if (this.pos === start) {
      throw new Error(`Unexpected token '${this.src[this.pos]}' at index ${this.pos}`);
    }
    return this.src.slice(start, this.pos);
  }

  private parseNumber(): number {
    const start = this.pos;
    if (this.src[this.pos] === '-') this.pos++;
    while (this.pos < this.src.length && /[0-9.]/.test(this.src[this.pos])) {
      this.pos++;
    }
    return Number(this.src.slice(start, this.pos));
  }

  public parseValue(): unknown {
    this.skipTrivia();
    const ch = this.src[this.pos];

    if (ch === '{') return this.parseObject();
    if (ch === '[') return this.parseArray();
    if (ch === '"' || ch === "'" || ch === '`') return this.parseString();
    if (ch === '-' || (ch >= '0' && ch <= '9')) return this.parseNumber();

    const ident = this.parseIdentifier();
    if (ident === 'true') return true;
    if (ident === 'false') return false;
    if (ident === 'null') return null;
    if (ident === 'undefined') return undefined;

    if (this.importMap.has(ident)) {
      return this.importMap.get(ident);
    }

    return ident;
  }

  private parseArray(): unknown[] {
    this.pos++; // skip '['
    const arr: unknown[] = [];

    while (this.pos < this.src.length) {
      this.skipTrivia();
      if (this.src[this.pos] === ']') {
        this.pos++;
        return arr;
      }
      arr.push(this.parseValue());
      this.skipTrivia();
      if (this.src[this.pos] === ',') {
        this.pos++;
      } else if (this.src[this.pos] === ']') {
        this.pos++;
        return arr;
      } else {
        throw new Error(`Expected ',' or ']' at index ${this.pos}`);
      }
    }

    throw new Error('Unterminated array literal');
  }

  public parseObject(): Record<string, unknown> {
    this.skipTrivia();
    if (this.src[this.pos] !== '{') {
      throw new Error(`Expected '{' at index ${this.pos}`);
    }
    this.pos++; // skip '{'

    const obj: Record<string, unknown> = {};

    while (this.pos < this.src.length) {
      this.skipTrivia();
      if (this.src[this.pos] === '}') {
        this.pos++;
        return obj;
      }

      const ch = this.src[this.pos];
      let key: string;
      if (ch === '"' || ch === "'" || ch === '`') {
        key = this.parseString();
      } else {
        key = this.parseIdentifier();
      }

      this.skipTrivia();
      if (this.src[this.pos] !== ':') {
        throw new Error(`Expected ':' after key '${key}' at index ${this.pos}`);
      }
      this.pos++; // skip ':'

      const value = this.parseValue();
      obj[key] = value;

      this.skipTrivia();
      if (this.src[this.pos] === ',') {
        this.pos++;
      } else if (this.src[this.pos] === '}') {
        this.pos++;
        return obj;
      } else {
        throw new Error(`Expected ',' or '}' after property '${key}' at index ${this.pos}`);
      }
    }

    throw new Error('Unterminated object literal');
  }
}

/**
 * Parse raw TypeScript source of `src/data/scenarios.ts` into ScenarioConfig map.
 */
export function parseScenariosTypeScript(
  sourceCode: string,
  branch: string,
  target: PlayerTargetConfig = VISUNOV_PLAYER_TARGET
): Record<string, ScenarioConfig> {
  const importMap = extractImportMap(sourceCode, branch, target);
  const declMatch = sourceCode.match(
    /export\s+const\s+DEFAULT_SCENARIOS(?:\s*:\s*[^=]+)?\s*=\s*\{/
  );

  if (!declMatch || declMatch.index === undefined) {
    throw new Error('DEFAULT_SCENARIOS の定義が見つかりませんでした。');
  }

  const braceStart = declMatch.index + declMatch[0].length - 1;
  const parser = new ObjectLiteralParser(sourceCode, braceStart, importMap);
  const rawObj = parser.parseObject();

  const scenarios: Record<string, ScenarioConfig> = {};

  for (const [scenarioKey, rawVal] of Object.entries(rawObj)) {
    if (!rawVal || typeof rawVal !== 'object') continue;
    const entry = rawVal as Record<string, unknown>;

    const characters: Record<string, CharacterConfig> = {};
    if (entry.characters && typeof entry.characters === 'object') {
      for (const [charKey, rawChar] of Object.entries(
        entry.characters as Record<string, unknown>
      )) {
        if (!rawChar || typeof rawChar !== 'object') continue;
        const c = rawChar as Record<string, unknown>;
        const pos = c.position === 'left' || c.position === 'right' || c.position === 'center'
          ? c.position
          : 'left';

        characters[charKey] = {
          key: typeof c.key === 'string' ? c.key : charKey,
          displayName: typeof c.displayName === 'string' ? c.displayName : charKey,
          avatarUrl:
            typeof c.avatarUrl === 'string'
              ? resolveScenarioAssetUrl(c.avatarUrl, target)
              : '',
          color: typeof c.color === 'string' ? c.color : '#475569',
          position: pos,
        };
      }
    }

    const scenes: Record<string, string> = {};
    if (entry.scenes && typeof entry.scenes === 'object') {
      for (const [sceneKey, sceneVal] of Object.entries(
        entry.scenes as Record<string, unknown>
      )) {
        if (typeof sceneVal === 'string') {
          scenes[sceneKey] = resolveScenarioAssetUrl(sceneVal, target);
        }
      }
    }

    let items: Record<string, ItemConfig> | undefined;
    if (entry.items && typeof entry.items === 'object') {
      const parsedItems: Record<string, ItemConfig> = {};
      for (const [itemKey, rawItem] of Object.entries(entry.items as Record<string, unknown>)) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const it = rawItem as Record<string, unknown>;
        parsedItems[itemKey] = {
          key: typeof it.key === 'string' ? it.key : itemKey,
          name: typeof it.name === 'string' ? it.name : itemKey,
          imageUrl:
            typeof it.imageUrl === 'string'
              ? resolveScenarioAssetUrl(it.imageUrl, target)
              : '',
        };
      }
      if (Object.keys(parsedItems).length > 0) {
        items = parsedItems;
      }
    }

    scenarios[scenarioKey] = {
      id: typeof entry.id === 'string' ? entry.id : scenarioKey,
      name: typeof entry.name === 'string' ? entry.name : undefined,
      themeColor: typeof entry.themeColor === 'string' ? entry.themeColor : 'slate',
      characters,
      scenes,
      ...(items ? { items } : {}),
    };
  }

  if (Object.keys(scenarios).length === 0) {
    throw new Error('有効なアセット定義が抽出できませんでした。');
  }

  return scenarios;
}

export function loadCachedScenarios(
  targetId: PlayerTargetId = getStoredPlayerTargetId()
): CachedScenariosPayload | null {
  try {
    const raw = window.localStorage.getItem(getCacheKeyForTarget(targetId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedScenariosPayload;
    if (parsed && parsed.scenarios && Object.keys(parsed.scenarios).length > 0) {
      return parsed;
    }
  } catch {
    // Ignore invalid cache
  }
  return null;
}

function saveCachedScenarios(
  payload: CachedScenariosPayload,
  targetId: PlayerTargetId
): void {
  try {
    window.localStorage.setItem(getCacheKeyForTarget(targetId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

const SYNC_FETCH_TIMEOUT_MS = 10000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = SYNC_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timerId);
  }
}

/**
 * Fetch and parse the latest scenarios.ts directly from the selected target's public GitHub repo
 * (with local cache and bundled fallback).
 */
export async function syncScenariosFromGitHub(
  targetId: PlayerTargetId = getStoredPlayerTargetId(),
  customTargets: PlayerTargetConfig[] = loadCustomPlayerTargets()
): Promise<SyncScenariosResult> {
  const target = getPlayerTargetConfig(targetId, customTargets);
  const branches = ['main', 'master'];
  const cacheBuster = Date.now();
  let lastError = '';

  // 1. Direct browser fetch from raw.githubusercontent.com (CORS-enabled)
  for (const branch of branches) {
    const url = `https://raw.githubusercontent.com/${target.githubOwner}/${target.githubRepo}/${branch}/src/data/scenarios.ts?t=${cacheBuster}`;
    try {
      const res = await fetchWithTimeout(url, { cache: 'no-store' });
      if (!res.ok) {
        lastError = `GitHub (${target.githubOwner}/${branch}) HTTP ${res.status}`;
        continue;
      }
      const sourceCode = await res.text();
      const scenarios = parseScenariosTypeScript(sourceCode, branch, target);
      const syncedAt = new Date().toISOString();
      saveCachedScenarios({ scenarios, branch, syncedAt }, target.id);
      return { scenarios, source: 'github', branch, syncedAt };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  // 2. Fallback to cached GitHub data
  const cached = loadCachedScenarios(target.id);
  if (cached) {
    return {
      scenarios: cached.scenarios,
      source: 'cache',
      branch: cached.branch,
      syncedAt: cached.syncedAt,
      error: lastError || 'GitHubから最新データを取得できませんでした（キャッシュを使用中）',
    };
  }

  // 4. Final fallback to bundled DEFAULT_SCENARIOS
  return {
    scenarios: DEFAULT_SCENARIOS,
    source: 'bundled',
    syncedAt: null,
    error: lastError || 'GitHubに接続できないため内蔵アセットを使用しています',
  };
}
