import React, { useCallback, useMemo, useState } from 'react';
import {
  EXPRESSION_META,
  getSpriteMotionSpec,
  isNpcImageReady,
  NormalizedPatchRect,
  NpcConfig,
  NpcExpression,
  resolveCachedNpcImageUrl,
} from '../../utils/guildNpc';
import { useNpcMotion } from '../npc/useNpcMotion';

interface NpcSpriteStageProps {
  npcConfig: NpcConfig;
  expression: NpcExpression;
  uniqueExpressionRawUrls: string[];
  resolvedExpressionSrcMap: Map<string, string>;
  displayRawSrc: string;
  interactionTick: number;
  isSplitStage: boolean;
  isPortraitOrCompact: boolean;
  isShortLandscape: boolean;
  onImgLoad: (rawSrc: string) => void;
  onImgError: (rawSrc: string) => void;
}

function toPercentRectStyle(rect: NormalizedPatchRect): React.CSSProperties {
  return {
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.w * 100}%`,
    height: `${rect.h * 100}%`,
  };
}

export const NpcSpriteStage: React.FC<NpcSpriteStageProps> = React.memo(
  ({
    npcConfig,
    expression,
    uniqueExpressionRawUrls,
    resolvedExpressionSrcMap,
    displayRawSrc,
    interactionTick,
    isSplitStage,
    isPortraitOrCompact,
    isShortLandscape,
    onImgLoad,
    onImgError,
  }) => {
    const [loadedPatches, setLoadedPatches] = useState<Record<string, boolean>>({});
    const [failedPatches, setFailedPatches] = useState<Record<string, boolean>>({});

    const handlePatchLoad = useCallback((rawPatchUrl: string) => {
      setLoadedPatches((prev) => (prev[rawPatchUrl] ? prev : { ...prev, [rawPatchUrl]: true }));
      setFailedPatches((prev) => (prev[rawPatchUrl] ? { ...prev, [rawPatchUrl]: false } : prev));
    }, []);

    const handlePatchError = useCallback((rawPatchUrl: string) => {
      setFailedPatches((prev) => (prev[rawPatchUrl] ? prev : { ...prev, [rawPatchUrl]: true }));
    }, []);

    const isPatchReady = useCallback(
      (rawPatchUrl: string | undefined): boolean => {
        if (!rawPatchUrl || failedPatches[rawPatchUrl]) return false;
        return Boolean(loadedPatches[rawPatchUrl] || isNpcImageReady(rawPatchUrl));
      },
      [loadedPatches, failedPatches]
    );

    const activeSpec = useMemo(() => getSpriteMotionSpec(displayRawSrc), [displayRawSrc]);
    const motionEnabled = npcConfig.enableMotion !== false;

    const { blinkPhase, microActive, motionActive } = useNpcMotion({
      spec: activeSpec,
      expression,
      enabled: motionEnabled,
      interactionTick,
      hasReadyBlinkClosed: isPatchReady(activeSpec?.blinkClosed?.src),
      hasReadyBlinkHalf: isPatchReady(activeSpec?.blinkHalf?.src),
      hasReadyMicro: isPatchReady(activeSpec?.micro?.src),
    });

    return (
      <div
        className={`w-full h-full ${
          isSplitStage && isPortraitOrCompact
            ? 'pt-3 sm:pt-3'
            : isShortLandscape
              ? 'pt-2'
              : 'pt-6 sm:pt-4'
        }`}
      >
        <div className="relative w-full h-full">
          {uniqueExpressionRawUrls.map((rawSrc) => {
            const resolvedSrc = resolvedExpressionSrcMap.get(rawSrc) || rawSrc;
            const isActive = rawSrc === displayRawSrc;
            const slotSpec = getSpriteMotionSpec(rawSrc);
            const useAspectBox = Boolean(slotSpec);

            const showMicro =
              isActive &&
              motionActive &&
              microActive &&
              Boolean(slotSpec?.micro) &&
              isPatchReady(slotSpec?.micro?.src);

            const showBlinkHalf =
              isActive &&
              motionActive &&
              (blinkPhase === 'closing' || blinkPhase === 'opening') &&
              Boolean(slotSpec?.blinkHalf) &&
              isPatchReady(slotSpec?.blinkHalf?.src);

            const showBlinkClosed =
              isActive &&
              motionActive &&
              blinkPhase === 'closed' &&
              Boolean(slotSpec?.blinkClosed) &&
              isPatchReady(slotSpec?.blinkClosed?.src);

            return (
              <div
                key={`sprite-${rawSrc}`}
                className={`absolute inset-0 flex items-end justify-center pointer-events-none transition-opacity duration-150 ${
                  isActive ? 'opacity-100 z-[2]' : 'opacity-0 z-[1]'
                }`}
              >
                {/* Exact base aspect-ratio box ensures sub-pixel patch alignment across all viewports */}
                <div
                  style={
                    useAspectBox && slotSpec
                      ? { aspectRatio: `${slotSpec.canvasWidth} / ${slotSpec.canvasHeight}` }
                      : undefined
                  }
                  className="relative h-full w-auto max-w-none shrink-0 leading-none select-none"
                >
                  <img
                    src={resolvedSrc}
                    alt={`${npcConfig.name} - ${EXPRESSION_META[expression].label}`}
                    decoding="sync"
                    loading="eager"
                    onLoad={() => onImgLoad(rawSrc)}
                    onError={() => onImgError(rawSrc)}
                    className={
                      useAspectBox
                        ? 'block w-full h-full object-fill drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
                        : 'block h-full w-auto max-w-none shrink-0 object-contain object-bottom drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
                    }
                    draggable={false}
                  />

                  {/* Differential Micro-Expression Patch (soft crossfade) */}
                  {motionEnabled && slotSpec?.micro && (
                    <img
                      src={resolveCachedNpcImageUrl(slotSpec.micro.src)}
                      alt=""
                      aria-hidden="true"
                      decoding="sync"
                      loading="eager"
                      onLoad={() => handlePatchLoad(slotSpec.micro!.src)}
                      onError={() => handlePatchError(slotSpec.micro!.src)}
                      style={{
                        ...toPercentRectStyle(slotSpec.micro.rect),
                        transitionDuration: `${slotSpec.micro.fadeMs ?? 280}ms`,
                      }}
                      className={`absolute pointer-events-none z-[3] transition-opacity ease-in-out ${
                        showMicro ? 'opacity-100' : 'opacity-0'
                      }`}
                      draggable={false}
                    />
                  )}

                  {/* Differential Blink Half-Closed Patch (crisp instant frame swap) */}
                  {motionEnabled && slotSpec?.blinkHalf && (
                    <img
                      src={resolveCachedNpcImageUrl(slotSpec.blinkHalf.src)}
                      alt=""
                      aria-hidden="true"
                      decoding="sync"
                      loading="eager"
                      onLoad={() => handlePatchLoad(slotSpec.blinkHalf!.src)}
                      onError={() => handlePatchError(slotSpec.blinkHalf!.src)}
                      style={toPercentRectStyle(slotSpec.blinkHalf.rect)}
                      className={`absolute pointer-events-none z-[4] ${
                        showBlinkHalf ? 'opacity-100' : 'opacity-0'
                      }`}
                      draggable={false}
                    />
                  )}

                  {/* Differential Blink Closed Patch (topmost eye layer) */}
                  {motionEnabled && slotSpec?.blinkClosed && (
                    <img
                      src={resolveCachedNpcImageUrl(slotSpec.blinkClosed.src)}
                      alt=""
                      aria-hidden="true"
                      decoding="sync"
                      loading="eager"
                      onLoad={() => handlePatchLoad(slotSpec.blinkClosed!.src)}
                      onError={() => handlePatchError(slotSpec.blinkClosed!.src)}
                      style={toPercentRectStyle(slotSpec.blinkClosed.rect)}
                      className={`absolute pointer-events-none z-[5] ${
                        showBlinkClosed ? 'opacity-100' : 'opacity-0'
                      }`}
                      draggable={false}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

NpcSpriteStage.displayName = 'NpcSpriteStage';
