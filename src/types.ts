/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CharacterConfig {
  key: string;
  displayName: string;
  avatarUrl: string;
  color: string;
  position: 'left' | 'right' | 'center';
}

export interface ItemConfig {
  key: string;
  name: string;
  imageUrl: string;
}

export interface ScenarioConfig {
  id: string;
  name?: string;
  themeColor: string;
  characters: Record<string, CharacterConfig>;
  scenes: Record<string, string>;
  items?: Record<string, ItemConfig>;
}

export type DialogueType =
  | 'dialogue'
  | 'click-wait'
  | 'scene-change'
  | 'characters-change'
  | 'spotlight'
  | 'spotlight-end'
  | 'show-item';

export interface DialogueItem {
  id: string;
  type: DialogueType;
  speaker?: string;
  text?: string;
  sceneName?: string;
  assetId?: string;
  sceneTitle?: string;
  characters?: string[];
  itemName?: string;
  index: number;
}

export interface ParsedScenario {
  id: string;
  title: string;
  items: DialogueItem[];
  initialCharacters?: string[];
  nextScenarioUrl?: string;
}

/**
 * Editor draft view model stored in browser localStorage.
 */
export interface EditorDraft {
  id: string;
  title: string;
  assetId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

export type AssetSyncSource = 'github' | 'cache' | 'bundled';

export type PlayerPlaybackMode = 'standard' | 'cinema';

export interface AssetSyncState {
  status: 'idle' | 'syncing' | 'ready' | 'error';
  source: AssetSyncSource;
  branch?: string;
  syncedAt: string | null;
  errorMessage: string | null;
  scenarioCount: number;
}
