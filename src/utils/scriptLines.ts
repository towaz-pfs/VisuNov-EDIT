/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CharacterConfig, ScenarioConfig } from '../types';

export type ScriptBlockKind =
  | 'title'
  | 'asset'
  | 'scene'
  | 'cast'
  | 'spotlight'
  | 'spotlight-end'
  | 'item'
  | 'end'
  | 'continue'
  | 'dialogue'
  | 'narration';

export interface ScriptBlock {
  id: string;
  kind: ScriptBlockKind;
  /** Inclusive 0-based line range in the raw script */
  startLine: number;
  endLine: number;
  rawText: string;
  speaker?: string;
  text?: string;
  assetId?: string;
  sceneName?: string;
  sceneTitle?: string;
  characters?: string[];
  itemName?: string;
  url?: string;
  /** Active asset ID in scope at this block */
  contextAssetId: string;
}

const TITLE_TAG_RE = /^\s*(?:\*\*\*|【|［|\[)\s*(?:タイトル|Title|title|TITLE)\s*(?:\*\*\*|】|］|\])\s*$/;
const BRACKET_LINE_RE = /^\s*(?:\*\*\*|【|［|\[)\s*([^\*\n【】［］\[\]]+?)\s*(?:\*\*\*|】|］|\])\s*(.*)$/;

/**
 * Parse raw script text into lossless editable blocks mapped to exact line indices.
 */
export function parseScriptBlocks(
  content: string,
  scenarios: Record<string, ScenarioConfig>,
  defaultAssetId: string
): ScriptBlock[] {
  const lines = content.split(/\r?\n/);
  const blocks: ScriptBlock[] = [];
  const scenarioKeys = Object.keys(scenarios);
  let currentAssetId = defaultAssetId;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    if (!trimmed) continue;

    // 1. 【タイトル】 + next non-empty line
    if (TITLE_TAG_RE.test(trimmed)) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) {
        j++;
      }
      if (j < lines.length && !BRACKET_LINE_RE.test(lines[j].trim())) {
        const titleText = lines[j].trim();
        blocks.push({
          id: `blk-${i}`,
          kind: 'title',
          startLine: i,
          endLine: j,
          rawText: lines.slice(i, j + 1).join('\n'),
          text: titleText,
          contextAssetId: currentAssetId,
        });
        i = j;
        continue;
      }
      blocks.push({
        id: `blk-${i}`,
        kind: 'title',
        startLine: i,
        endLine: i,
        rawText: raw,
        text: '',
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 2. 【登場人物】...
    const castMatch = trimmed.match(/^(?:【|\[|［)登場人物(?:】|\]|］)[：:\s]*(.*)$/);
    if (castMatch) {
      const names = castMatch[1]
        .split(/[、,，・\s\u3000]+/g)
        .map((n) => n.trim())
        .filter(Boolean);
      blocks.push({
        id: `blk-${i}`,
        kind: 'cast',
        startLine: i,
        endLine: i,
        rawText: raw,
        characters: names,
        text: castMatch[1].trim(),
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 3. 【スポット終了】
    if (/^(?:【|\[|［)\s*スポット終了\s*(?:】|\]|］)$/.test(trimmed)) {
      blocks.push({
        id: `blk-${i}`,
        kind: 'spotlight-end',
        startLine: i,
        endLine: i,
        rawText: raw,
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 4. 【スポット】...
    const spotMatch = trimmed.match(/^(?:【|\[|［)\s*スポット\s*(?:】|\]|］)[：:\s]*(.*)$/);
    if (spotMatch && spotMatch[1].trim()) {
      blocks.push({
        id: `blk-${i}`,
        kind: 'spotlight',
        startLine: i,
        endLine: i,
        rawText: raw,
        speaker: spotMatch[1].trim(),
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 5. 【アイテム】...
    const itemMatch = trimmed.match(/^(?:【|\[|［)\s*アイテム\s*(?:】|\]|］)[：:\s]*(.*)$/);
    if (itemMatch && itemMatch[1].trim()) {
      blocks.push({
        id: `blk-${i}`,
        kind: 'item',
        startLine: i,
        endLine: i,
        rawText: raw,
        itemName: itemMatch[1].trim(),
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 6. 【シーン】...
    const sceneMatch = trimmed.match(/^(?:【|\[|［)\s*シーン\s*(?:】|\]|］)[：:\s]*(.*)$/);
    if (sceneMatch && sceneMatch[1].trim()) {
      let sceneName = sceneMatch[1].trim();
      let sceneTitle: string | undefined;
      const titleMatch = sceneName.match(/^(.*?)「(.*?)」\s*$/);
      if (titleMatch) {
        sceneName = titleMatch[1].trim();
        sceneTitle = titleMatch[2].trim();
      }
      blocks.push({
        id: `blk-${i}`,
        kind: 'scene',
        startLine: i,
        endLine: i,
        rawText: raw,
        sceneName,
        sceneTitle,
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 7. Bracket tags: 【おわり】, 【続く】, 【アセット名】
    const bracketMatch = trimmed.match(BRACKET_LINE_RE);
    if (bracketMatch && !trimmed.includes('：') && !trimmed.includes(':')) {
      const tag = bracketMatch[1].trim();
      const lowerTag = tag.toLowerCase();

      const isEnd =
        lowerTag.startsWith('end') ||
        tag === 'おわり' ||
        tag === '終了' ||
        tag === '終了タグ';
      if (isEnd) {
        blocks.push({
          id: `blk-${i}`,
          kind: 'end',
          startLine: i,
          endLine: i,
          rawText: raw,
          text: tag,
          contextAssetId: currentAssetId,
        });
        continue;
      }

      if (tag === '続く' || tag.includes('続く')) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) {
          j++;
        }
        if (j < lines.length && /^https?:\/\//i.test(lines[j].trim())) {
          blocks.push({
            id: `blk-${i}`,
            kind: 'continue',
            startLine: i,
            endLine: j,
            rawText: lines.slice(i, j + 1).join('\n'),
            url: lines[j].trim(),
            contextAssetId: currentAssetId,
          });
          i = j;
          continue;
        }
        blocks.push({
          id: `blk-${i}`,
          kind: 'continue',
          startLine: i,
          endLine: i,
          rawText: raw,
          contextAssetId: currentAssetId,
        });
        continue;
      }

      // Check if it's an asset block tag
      const baseTag = tag.replace(/「.*」$/, '').trim();
      const matchedScenario =
        scenarios[baseTag]?.id ||
        scenarioKeys.find((k) => baseTag.includes(k) || k.includes(baseTag));

      if (matchedScenario) {
        currentAssetId = matchedScenario;
      }

      blocks.push({
        id: `blk-${i}`,
        kind: 'asset',
        startLine: i,
        endLine: i,
        rawText: raw,
        assetId: matchedScenario || baseTag,
        text: tag,
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 8. Dialogue line: `役名: セリフ`
    const speakerMatch = raw.match(/^([^：:\s]{1,25})\s*[：:]\s*(.*)$/);
    if (speakerMatch) {
      blocks.push({
        id: `blk-${i}`,
        kind: 'dialogue',
        startLine: i,
        endLine: i,
        rawText: raw,
        speaker: speakerMatch[1].trim(),
        text: speakerMatch[2].trim(),
        contextAssetId: currentAssetId,
      });
      continue;
    }

    // 9. Narration line
    blocks.push({
      id: `blk-${i}`,
      kind: 'narration',
      startLine: i,
      endLine: i,
      rawText: raw,
      text: trimmed,
      contextAssetId: currentAssetId,
    });
  }

  return blocks;
}

export interface ParsedCrossAssetToken {
  assetId: string | null;
  name: string;
}

/**
 * Parse a cross-asset guest reference such as `（ファンタジー）姫` or `(ファンタジー)標準`.
 */
export function parseCrossAssetToken(raw: string): ParsedCrossAssetToken {
  const trimmed = raw.trim();
  const match = trimmed.match(/^[（\(]([^）\)]+)[）\)]\s*(.+)$/);
  if (match) {
    return {
      assetId: match[1].trim() || null,
      name: match[2].trim(),
    };
  }
  return {
    assetId: null,
    name: trimmed,
  };
}

/**
 * Format a cast or scene token with `（アセット名）` only when referencing a different asset.
 */
export function formatCrossAssetToken(
  sourceAssetId: string,
  name: string,
  activeAssetId: string
): string {
  const cleanName = name.trim();
  if (!sourceAssetId || sourceAssetId === activeAssetId) {
    return cleanName;
  }
  return `（${sourceAssetId}）${cleanName}`;
}

/**
 * Resolve a scene thumbnail URL, supporting cross-asset guest notation like `（ファンタジー）標準`.
 */
export function resolveSceneImageUrl(
  sceneName: string | undefined,
  contextAssetId: string,
  scenarios: Record<string, ScenarioConfig>
): string | undefined {
  if (!sceneName) return undefined;
  const { assetId, name } = parseCrossAssetToken(sceneName);
  if (assetId) {
    return scenarios[assetId]?.scenes?.[name];
  }
  return scenarios[contextAssetId]?.scenes?.[name];
}

export interface ResolvedCastMember {
  char: CharacterConfig;
  sourceAssetId: string;
  isGuest: boolean;
  /** Token written into 【登場人物】 (e.g. `姫` or `（ファンタジー）姫`) */
  castToken: string;
}

/**
 * Resolve a cast member token (regular or guest `（アセット名）役名`) along with its source asset.
 */
export function resolveCharacterWithSource(
  rawToken: string | undefined,
  contextAssetId: string,
  scenarios: Record<string, ScenarioConfig>
): ResolvedCastMember | null {
  if (!rawToken) return null;
  const { assetId, name } = parseCrossAssetToken(rawToken);
  if (!name) return null;

  const findInScenario = (sc: ScenarioConfig | undefined): CharacterConfig | null => {
    if (!sc) return null;
    return (
      sc.characters[name] ||
      Object.values(sc.characters).find((c) => c.displayName === name) ||
      null
    );
  };

  if (assetId) {
    const targetScenario = scenarios[assetId];
    const found = findInScenario(targetScenario);
    if (found && targetScenario) {
      return {
        char: found,
        sourceAssetId: targetScenario.id,
        isGuest: targetScenario.id !== contextAssetId,
        castToken: formatCrossAssetToken(targetScenario.id, found.key, contextAssetId),
      };
    }
  }

  const ctxScenario = scenarios[contextAssetId];
  const inContext = findInScenario(ctxScenario);
  if (inContext && ctxScenario) {
    return {
      char: inContext,
      sourceAssetId: ctxScenario.id,
      isGuest: false,
      castToken: inContext.key,
    };
  }

  for (const sc of Object.values(scenarios)) {
    const found = findInScenario(sc);
    if (found) {
      return {
        char: found,
        sourceAssetId: sc.id,
        isGuest: sc.id !== contextAssetId,
        castToken: formatCrossAssetToken(sc.id, found.key, contextAssetId),
      };
    }
  }

  return null;
}

/**
 * Resolve character config for avatar/color display across active asset and all scenarios.
 */
export function resolveCharacterForDisplay(
  speakerRaw: string | undefined,
  contextAssetId: string,
  scenarios: Record<string, ScenarioConfig>
): CharacterConfig | null {
  if (!speakerRaw) return null;
  // Take first speaker when simultaneous speakers like "由香里、佐賀里"
  const firstSpeaker = speakerRaw.split(/[、,，・]/)[0].trim();
  return resolveCharacterWithSource(firstSpeaker, contextAssetId, scenarios)?.char ?? null;
}

/**
 * Insert a new snippet at a target block position, or automatically before the trailing 【おわり】/【続く】 tag.
 */
export function insertSnippetIntoScript(
  content: string,
  snippet: string,
  blocks: ScriptBlock[],
  afterBlockIndex: number | null
): string {
  const lines = content ? content.split(/\r?\n/) : [];
  const snippetLines = snippet.split(/\r?\n/);

  // Explicit mid-script insertion after a chosen block
  if (afterBlockIndex !== null && afterBlockIndex >= 0 && afterBlockIndex < blocks.length) {
    const target = blocks[afterBlockIndex];
    const insertAt = target.endLine + 1;
    lines.splice(insertAt, 0, ...snippetLines);
    return lines.join('\n');
  }

  // Default: insert right before trailing 【おわり】 or 【続く】 if present
  const lastBlock = blocks[blocks.length - 1];
  if (lastBlock && (lastBlock.kind === 'end' || lastBlock.kind === 'continue')) {
    let insertAt = lastBlock.startLine;
    // Place before any blank lines right above 【おわり】 to keep spacing tidy
    while (insertAt > 0 && lines[insertAt - 1].trim() === '') {
      insertAt--;
    }
    lines.splice(insertAt, 0, ...snippetLines);
    return lines.join('\n');
  }

  // Otherwise append at end
  if (lines.length === 0 || (lines.length === 1 && lines[0] === '')) {
    return snippet;
  }
  return [...lines, ...snippetLines].join('\n');
}

/**
 * Insert a new snippet at an explicit slot index (0..blocks.length),
 * where slot k inserts immediately before blocks[k] (and after blocks[k - 1]).
 */
export function insertSnippetAtSlot(
  content: string,
  snippet: string,
  blocks: ScriptBlock[],
  slotIndex: number
): string {
  const lines = content ? content.split(/\r?\n/) : [];
  const snippetLines = snippet.split(/\r?\n/);

  if (blocks.length === 0 || (lines.length === 1 && lines[0].trim() === '')) {
    return snippet;
  }

  const clamped = Math.max(0, Math.min(slotIndex, blocks.length));

  if (clamped === 0) {
    lines.splice(blocks[0].startLine, 0, ...snippetLines);
    return lines.join('\n');
  }

  if (clamped === blocks.length) {
    const last = blocks[blocks.length - 1];
    lines.splice(last.endLine + 1, 0, ...snippetLines);
    return lines.join('\n');
  }

  const nextBlock = blocks[clamped];
  if (nextBlock && (nextBlock.kind === 'end' || nextBlock.kind === 'continue')) {
    let insertAt = nextBlock.startLine;
    while (insertAt > 0 && lines[insertAt - 1].trim() === '') {
      insertAt--;
    }
    lines.splice(insertAt, 0, ...snippetLines);
    return lines.join('\n');
  }

  const prevBlock = blocks[clamped - 1];
  lines.splice(prevBlock.endLine + 1, 0, ...snippetLines);
  return lines.join('\n');
}

/**
 * Replace an existing block's raw lines with updated text.
 */
export function replaceScriptBlock(
  content: string,
  block: ScriptBlock,
  newRawText: string
): string {
  const lines = content.split(/\r?\n/);
  const replacementLines = newRawText.split(/\r?\n/);
  lines.splice(block.startLine, block.endLine - block.startLine + 1, ...replacementLines);
  return lines.join('\n');
}

/**
 * Delete an existing block from the script.
 */
export function deleteScriptBlock(content: string, block: ScriptBlock): string {
  const lines = content.split(/\r?\n/);
  lines.splice(block.startLine, block.endLine - block.startLine + 1);
  // Collapse triple+ consecutive blank lines cleanly
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Swap two adjacent blocks in the script.
 */
export function swapAdjacentBlocks(
  content: string,
  first: ScriptBlock,
  second: ScriptBlock
): string {
  const lines = content.split(/\r?\n/);
  const firstSlice = lines.slice(first.startLine, first.endLine + 1);
  const middleBlank = lines.slice(first.endLine + 1, second.startLine);
  const secondSlice = lines.slice(second.startLine, second.endLine + 1);

  const combined = [...secondSlice, ...middleBlank, ...firstSlice];
  lines.splice(first.startLine, second.endLine - first.startLine + 1, ...combined);
  return lines.join('\n');
}

export interface PlayFromSliceResult {
  content: string;
  startLineNumber: number;
  previewLabel: string;
}

/**
 * Build a temporary playable script starting from a specific block or line index
 * by scanning preceding blocks and injecting the active Title, Asset, Cast,
 * Scene (without telop so Adv_Player auto-advances without pausing), Spotlight,
 * and Item state as a synthetic header.
 */
export function buildPlayFromHereScript(params: {
  content: string;
  scenarios: Record<string, ScenarioConfig>;
  defaultAssetId: string;
  defaultTitle: string;
  startBlockIndex?: number;
  startLineIndex?: number;
}): PlayFromSliceResult {
  const {
    content,
    scenarios,
    defaultAssetId,
    defaultTitle,
    startBlockIndex,
    startLineIndex,
  } = params;

  const lines = content.split(/\r?\n/);
  const blocks = parseScriptBlocks(content, scenarios, defaultAssetId);

  if (blocks.length === 0) {
    return {
      content,
      startLineNumber: 1,
      previewLabel: '1行目から再生',
    };
  }

  let targetIdx = 0;
  if (typeof startBlockIndex === 'number') {
    targetIdx = Math.max(0, Math.min(startBlockIndex, blocks.length - 1));
  } else if (typeof startLineIndex === 'number') {
    const foundIdx = blocks.findIndex((b) => b.endLine >= startLineIndex);
    targetIdx = foundIdx !== -1 ? foundIdx : blocks.length - 1;
  }

  // If the chosen block is a trailing 【おわり】/【続く】, step back to the nearest playable block
  while (
    targetIdx > 0 &&
    (blocks[targetIdx].kind === 'end' || blocks[targetIdx].kind === 'continue')
  ) {
    targetIdx--;
  }

  const targetBlock = blocks[targetIdx];
  const startLineNumber = targetBlock.startLine + 1;

  // If starting from the very first block (or at a 【タイトル】 block), play raw slice cleanly
  if (targetIdx === 0) {
    return {
      content,
      startLineNumber,
      previewLabel: `${startLineNumber}行目から再生`,
    };
  }

  // Scan all blocks strictly before targetIdx to reconstruct the exact Adv_Player state
  let latestTitle = defaultTitle.trim() || 'プレビュー';
  let activeAssetId = defaultAssetId;
  let latestCastRaw: string[] | null = null;
  let implicitSpeakers: string[] = [];
  let latestSceneName: string | undefined;
  let activeSpotlight: string | undefined;
  let activeItem: string | undefined;

  for (let i = 0; i < targetIdx; i++) {
    const b = blocks[i];

    if (b.kind === 'title') {
      if (b.text && b.text.trim()) {
        latestTitle = b.text.trim();
      }
      continue;
    }

    if (b.kind === 'asset') {
      activeAssetId = b.assetId || defaultAssetId;
      latestCastRaw = null;
      implicitSpeakers = [];
      latestSceneName = undefined;
      activeSpotlight = undefined;
      activeItem = undefined;
      continue;
    }

    if (b.kind === 'end' || b.kind === 'continue') {
      latestCastRaw = null;
      implicitSpeakers = [];
      latestSceneName = undefined;
      activeSpotlight = undefined;
      activeItem = undefined;
      continue;
    }

    if (b.kind === 'cast') {
      latestCastRaw = b.characters ? [...b.characters] : [];
      implicitSpeakers = [];
      continue;
    }

    if (b.kind === 'scene') {
      if (b.sceneName) {
        // Intentionally strip sceneTitle (telop) so Adv_Player transitions immediately without pausing
        latestSceneName = b.sceneName;
      }
      activeItem = undefined;
      continue;
    }

    if (b.kind === 'spotlight') {
      if (b.speaker) {
        activeSpotlight = b.speaker;
      }
      continue;
    }

    if (b.kind === 'spotlight-end') {
      activeSpotlight = undefined;
      continue;
    }

    if (b.kind === 'item') {
      if (b.itemName) {
        activeItem = b.itemName;
      }
      continue;
    }

    if (b.kind === 'dialogue' && b.speaker) {
      const speakingNames = b.speaker
        .split(/[、,，・\.．\s\u3000]+/g)
        .map((n) => n.trim())
        .filter(Boolean);

      if (latestCastRaw === null) {
        for (const name of speakingNames) {
          if (!implicitSpeakers.includes(name) && implicitSpeakers.length < 4) {
            implicitSpeakers.push(name);
          }
        }
      }

      if (activeSpotlight) {
        const isSame = speakingNames.some(
          (n) => n.includes(activeSpotlight!) || activeSpotlight!.includes(n)
        );
        if (!isSame) {
          activeSpotlight = undefined;
        }
      }

      activeItem = undefined;
    }
  }

  const headerLines: string[] = [];

  if (targetBlock.kind !== 'title') {
    headerLines.push('【タイトル】', latestTitle);
  }

  if (targetBlock.kind !== 'title' && targetBlock.kind !== 'asset') {
    headerLines.push(`【${activeAssetId}】`);

    // Place 【登場人物】 first after 【asset】 so Adv_Player populates initialCharacters with zero delay
    const effectiveCast =
      latestCastRaw !== null ? latestCastRaw : implicitSpeakers.slice(0, 4);
    if (effectiveCast.length > 0 && targetBlock.kind !== 'cast') {
      headerLines.push(`【登場人物】${effectiveCast.join('、')}`);
    }

    if (latestSceneName && targetBlock.kind !== 'scene') {
      headerLines.push(`【シーン】${latestSceneName}`);
    }

    if (activeSpotlight && targetBlock.kind !== 'spotlight') {
      headerLines.push(`【スポット】${activeSpotlight}`);
    }

    // Active item only remains visible if the target line continues narration without speech/scene change
    if (activeItem && targetBlock.kind === 'narration') {
      headerLines.push(`【アイテム】${activeItem}`);
    }
  }

  const tailLines = lines.slice(targetBlock.startLine);
  const assembled =
    headerLines.length > 0
      ? `${headerLines.join('\n')}\n${tailLines.join('\n')}`
      : tailLines.join('\n');

  const snippetPreview =
    targetBlock.kind === 'dialogue' && targetBlock.speaker
      ? `${targetBlock.speaker}: ${(targetBlock.text || '').slice(0, 14)}`
      : targetBlock.kind === 'narration' && targetBlock.text
        ? targetBlock.text.slice(0, 16)
        : targetBlock.kind === 'scene' && targetBlock.sceneName
          ? `シーン「${targetBlock.sceneName}」`
          : '';

  const previewLabel = snippetPreview
    ? `${startLineNumber}行目から再生（${snippetPreview}${
        (targetBlock.text?.length || 0) > 16 ? '…' : ''
      }）`
    : `${startLineNumber}行目から再生`;

  return {
    content: assembled,
    startLineNumber,
    previewLabel,
  };
}

