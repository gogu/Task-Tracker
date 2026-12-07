import { useEffect, useRef, useState } from 'react';
import type { NpcExpression } from './presets';
import {
  BlinkPhase,
  BlinkStep,
  getBlinkSteps,
  getDoubleBlinkGapMs,
  getNextBlinkDelayMs,
  getNextMicroSchedule,
  getTransitionBlinkSteps,
  NpcSpriteMotionSpec,
  shouldDoubleBlink,
} from './motionTimeline';

export interface UseNpcMotionOptions {
  spec: NpcSpriteMotionSpec | null;
  expression: NpcExpression;
  enabled: boolean;
  interactionTick: number;
  hasReadyBlinkClosed: boolean;
  hasReadyBlinkHalf: boolean;
  hasReadyMicro: boolean;
}

export interface UseNpcMotionResult {
  blinkPhase: BlinkPhase;
  microActive: boolean;
  motionActive: boolean;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

function usePageVisible(): boolean {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.visibilityState !== 'hidden';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  return visible;
}

export function useNpcMotion({
  spec,
  expression,
  enabled,
  interactionTick,
  hasReadyBlinkClosed,
  hasReadyBlinkHalf,
  hasReadyMicro,
}: UseNpcMotionOptions): UseNpcMotionResult {
  const prefersReducedMotion = usePrefersReducedMotion();
  const isPageVisible = usePageVisible();
  const motionActive = enabled && !prefersReducedMotion && isPageVisible;

  const [blinkPhase, setBlinkPhase] = useState<BlinkPhase>('open');
  const [microActive, setMicroActive] = useState<boolean>(false);

  const blinkInProgressRef = useRef(false);
  const prevExpressionRef = useRef<NpcExpression>(expression);
  const prevInteractionTickRef = useRef<number>(interactionTick);
  const interactMicroTimerRef = useRef<number | null>(null);

  // Trigger natural transition blink when switching expressions
  const transitionBlinkFlagRef = useRef(false);
  useEffect(() => {
    if (prevExpressionRef.current !== expression) {
      prevExpressionRef.current = expression;
      if (motionActive) {
        transitionBlinkFlagRef.current = true;
      }
    }
  }, [expression, motionActive]);

  // Trigger brief micro-expression when user clicks character
  useEffect(() => {
    if (interactionTick === prevInteractionTickRef.current) return;
    prevInteractionTickRef.current = interactionTick;
    if (!motionActive) return;

    if (spec?.micro && hasReadyMicro && spec.micro.triggerOnInteract !== false) {
      setMicroActive(true);
      if (interactMicroTimerRef.current) window.clearTimeout(interactMicroTimerRef.current);
      interactMicroTimerRef.current = window.setTimeout(() => {
        setMicroActive(false);
        interactMicroTimerRef.current = null;
      }, 1900);
    }
  }, [interactionTick, motionActive, spec, hasReadyMicro]);

  // Cleanup interaction micro timer on unmount or disable
  useEffect(() => {
    return () => {
      if (interactMicroTimerRef.current) {
        window.clearTimeout(interactMicroTimerRef.current);
        interactMicroTimerRef.current = null;
      }
    };
  }, [motionActive]);

  // Blink state machine loop
  useEffect(() => {
    const canBlink =
      motionActive &&
      Boolean(spec) &&
      spec!.blinkProfile !== 'none' &&
      Boolean(spec!.blinkClosed) &&
      hasReadyBlinkClosed;

    if (!canBlink || !spec) {
      blinkInProgressRef.current = false;
      setBlinkPhase('open');
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    const profile = spec.blinkProfile;
    const useHalf = Boolean(spec.blinkHalf) && hasReadyBlinkHalf;

    const scheduleTimer = (fn: () => void, ms: number) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!cancelled) fn();
      }, ms);
    };

    const runSteps = (steps: BlinkStep[], onDone: () => void) => {
      if (steps.length === 0) {
        blinkInProgressRef.current = false;
        setBlinkPhase('open');
        onDone();
        return;
      }
      blinkInProgressRef.current = true;
      let idx = 0;

      const advance = () => {
        if (cancelled) return;
        if (idx >= steps.length) {
          blinkInProgressRef.current = false;
          setBlinkPhase('open');
          onDone();
          return;
        }
        const current = steps[idx++];
        setBlinkPhase(current.phase);
        scheduleTimer(advance, current.durationMs);
      };

      advance();
    };

    const scheduleNextBlink = () => {
      const delay = getNextBlinkDelayMs(profile);
      if (delay === null) return;
      scheduleTimer(() => {
        const steps = getBlinkSteps(profile, useHalf);
        runSteps(steps, () => {
          if (shouldDoubleBlink(profile)) {
            scheduleTimer(() => {
              const secondSteps = getBlinkSteps(profile, useHalf);
              runSteps(secondSteps, scheduleNextBlink);
            }, getDoubleBlinkGapMs());
          } else {
            scheduleNextBlink();
          }
        });
      }, delay);
    };

    if (transitionBlinkFlagRef.current) {
      transitionBlinkFlagRef.current = false;
      scheduleTimer(() => {
        runSteps(getTransitionBlinkSteps(useHalf), scheduleNextBlink);
      }, 130);
    } else {
      scheduleNextBlink();
    }

    return () => {
      cancelled = true;
      blinkInProgressRef.current = false;
      if (timerId !== null) window.clearTimeout(timerId);
      setBlinkPhase('open');
    };
  }, [motionActive, spec, expression, hasReadyBlinkClosed, hasReadyBlinkHalf]);

  // Micro-expression periodic loop
  useEffect(() => {
    const canMicro = motionActive && Boolean(spec?.micro) && hasReadyMicro;
    if (!canMicro || !spec?.micro) {
      setMicroActive(false);
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    const microSpec = spec.micro;

    const scheduleTimer = (fn: () => void, ms: number) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!cancelled) fn();
      }, ms);
    };

    const scheduleNextMicro = () => {
      const { delayMs, holdMs } = getNextMicroSchedule(microSpec);
      scheduleTimer(() => {
        // Defer slightly if a blink is mid-flight so overlays never collide
        const activate = () => {
          if (cancelled) return;
          if (blinkInProgressRef.current) {
            scheduleTimer(activate, 160);
            return;
          }
          setMicroActive(true);
          scheduleTimer(() => {
            setMicroActive(false);
            scheduleNextMicro();
          }, holdMs);
        };
        activate();
      }, delayMs);
    };

    scheduleNextMicro();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      setMicroActive(false);
    };
  }, [motionActive, spec, expression, hasReadyMicro]);

  return {
    blinkPhase,
    microActive,
    motionActive,
  };
}
