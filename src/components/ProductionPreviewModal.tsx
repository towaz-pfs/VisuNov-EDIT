/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerTargetConfig } from '../services/githubScenarioSync';
import type { PlayerPlaybackMode } from '../types';
import { ExternalLink, Film, Monitor, Play, RotateCcw, SkipBack, Smartphone, X } from 'lucide-react';

interface ProductionPreviewModalProps {
  isOpen: boolean;
  title: string;
  content: string;
  playerTarget: PlayerTargetConfig;
  playbackMode?: PlayerPlaybackMode;
  onChangePlaybackMode?: (mode: PlayerPlaybackMode) => void;
  previewLabel?: string;
  onPlayFromBeginning?: () => void;
  onClose: () => void;
}

export default function ProductionPreviewModal({
  isOpen,
  title,
  content,
  playerTarget,
  playbackMode = 'standard',
  onChangePlaybackMode,
  previewLabel,
  onPlayFromBeginning,
  onClose,
}: ProductionPreviewModalProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadSeed, setReloadSeed] = useState(0);
  const [isReady, setIsReady] = useState(false);

  const sendScenarioToPlayer = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      {
        action: 'play-scenario',
        content,
      },
      playerTarget.playerOrigin
    );
  }, [content, playerTarget.playerOrigin]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setIsReady(false);
    }
  }, [isOpen, reloadSeed, playerTarget.id, playbackMode, previewLabel]);

  if (!isOpen) return null;

  // Empty ?content= puts production Adv_Player straight into clean player-only mode
  // without triggering URL scraping, then accepts unlimited-length scripts via postMessage.
  // When cinema mode is selected, pass ?mode=cinema at the front of the query string.
  const isPartial = Boolean(previewLabel);
  const isCinema = playbackMode === 'cinema';
  const scopeParam = isPartial ? 'partial' : 'full';
  const iframeKey = `${playerTarget.id}-${playbackMode}-${scopeParam}-${reloadSeed}`;
  const iframeSrc = isCinema
    ? `${playerTarget.playerUrl}?mode=cinema&content=&preview_ts=${reloadSeed}&scope=${scopeParam}`
    : `${playerTarget.playerUrl}?content=&preview_ts=${reloadSeed}&scope=${scopeParam}`;
  const externalPlayerHref = isCinema
    ? `${playerTarget.playerUrl}?mode=cinema`
    : playerTarget.playerUrl;

  const handleIframeLoad = () => {
    // Dispatch immediately and once more after React listener hydration inside iframe
    sendScenarioToPlayer();
    window.setTimeout(() => {
      sendScenarioToPlayer();
      setIsReady(true);
    }, 280);
  };

  const handleReload = () => {
    setIsReady(false);
    setReloadSeed((prev) => prev + 1);
  };

  const handleSwitchToFull = () => {
    if (!onPlayFromBeginning) return;
    setIsReady(false);
    setReloadSeed((prev) => prev + 1);
    onPlayFromBeginning();
  };

  const handleSwitchPlaybackMode = (nextMode: PlayerPlaybackMode) => {
    if (nextMode === playbackMode || !onChangePlaybackMode) return;
    setIsReady(false);
    setReloadSeed((prev) => prev + 1);
    onChangePlaybackMode(nextMode);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={isCinema ? '本番プレイヤー シネマモードプレビュー' : '本番プレイヤープレビュー'}
    >
      {/* Modal Header Bar */}
      <div className="px-3 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 sm:gap-3 text-white shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          <span className="text-sm font-semibold truncate">{title || 'プレビュー'}</span>
          {isCinema && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/40 rounded-md whitespace-nowrap shrink-0">
              <Film className="w-3 h-3" />
              <span>シネマ</span>
            </span>
          )}
          {previewLabel ? (
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-600/25 text-teal-200 border border-teal-500/40 rounded-md truncate max-w-[160px] sm:max-w-xs">
              {previewLabel}
            </span>
          ) : (
            <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
              本番環境連携 · {playerTarget.displayHost}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Playback Mode Switcher (Standard / Cinema) */}
          {onChangePlaybackMode && (
            <div
              className="flex items-center gap-0.5 p-1 bg-slate-800 rounded-lg"
              role="group"
              aria-label="再生モード切替"
            >
              <button
                type="button"
                onClick={() => handleSwitchPlaybackMode('standard')}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !isCinema
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="通常モードで再生"
              >
                <Play className="w-3 h-3 fill-current" />
                <span className="hidden sm:inline">通常</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPlaybackMode('cinema')}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  isCinema
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="シネマモードで再生 (?mode=cinema)"
              >
                <Film className="w-3 h-3" />
                <span className="hidden sm:inline">シネマ</span>
              </button>
            </div>
          )}

          {/* Viewport Switcher */}
          <div className="hidden lg:flex items-center gap-1 p-1 bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewportMode('desktop')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewportMode === 'desktop'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>PC</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode('mobile')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewportMode === 'mobile'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>スマホ</span>
            </button>
          </div>

          {isPartial && onPlayFromBeginning && (
            <button
              type="button"
              onClick={handleSwitchToFull}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-teal-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="シナリオの先頭から再生する"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">先頭から再生</span>
              <span className="sm:hidden">先頭</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isPartial ? '再再生' : '最初から再生'}</span>
          </button>

          <a
            href={externalPlayerHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="本番プレイヤーを新しいタブで開く"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title={isCinema ? '本番VisuNov（シネマモード）を開く' : '本番VisuNovサイトを開く'}
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">閉じる</span>
          </button>
        </div>
      </div>

      {/* Production Iframe Stage */}
      <div className="flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden relative">
        <div
          className={`relative bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-2xl transition-all duration-200 ${
            viewportMode === 'mobile'
              ? 'w-[390px] max-w-full h-[780px] max-h-full'
              : 'w-full h-full max-w-6xl'
          }`}
        >
          <iframe
            key={iframeKey}
            ref={iframeRef}
            src={iframeSrc}
            title={isCinema ? 'VisuNov シネマモードプレビュー' : 'VisuNov 本番プレビュー'}
            onLoad={handleIframeLoad}
            allow="autoplay"
            className="w-full h-full border-0 bg-slate-950"
          />

          {!isReady && (
            <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center gap-3 text-slate-200">
              <div className="w-8 h-8 border-2 border-slate-700 border-t-teal-500 rounded-full animate-spin" />
              <p className="text-xs text-slate-300">
                {isCinema
                  ? '本番 VisuNov（シネマモード）にシナリオを送信中...'
                  : '本番 VisuNov にシナリオを送信中...'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
