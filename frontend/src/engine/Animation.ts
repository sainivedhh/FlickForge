import type { AnimationSpec, EasingType, LayerSpec } from "../types/spec";

export interface LayerRenderState {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  scale: number;
}

export interface ActiveAnimation {
  spec: AnimationSpec;
  startTimeMs: number;
}

export function applyEasing(t: number, easing: EasingType = "linear"): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case "easeIn":
      return clamped * clamped;
    case "easeOut":
      return 1 - (1 - clamped) * (1 - clamped);
    case "easeInOut":
      return clamped < 0.5
        ? 2 * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    case "linear":
    default:
      return clamped;
  }
}

export function computeAnimationProgress(
  anim: ActiveAnimation,
  nowMs: number
): number {
  const delay = anim.spec.delayMs ?? 0;
  const elapsed = nowMs - anim.startTimeMs - delay;
  if (elapsed <= 0) return 0;
  if (elapsed >= anim.spec.durationMs) return 1;
  return applyEasing(elapsed / anim.spec.durationMs, anim.spec.easing ?? "linear");
}

export function computeLayerState(
  layer: LayerSpec,
  activeAnimations: ActiveAnimation[],
  nowMs: number
): LayerRenderState {
  const state: LayerRenderState = {
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height: layer.height,
    opacity: layer.opacity ?? 1,
    scale: layer.scale ?? 1,
  };

  for (const anim of activeAnimations) {
    if (anim.spec.targetLayerId !== layer.id) continue;
    const progress = computeAnimationProgress(anim, nowMs);

    if (anim.spec.type === "fade") {
      const from = typeof anim.spec.from === "number" ? anim.spec.from : 0;
      const to = typeof anim.spec.to === "number" ? anim.spec.to : 1;
      state.opacity = from + (to - from) * progress;
    } else if (anim.spec.type === "scale") {
      const from = typeof anim.spec.from === "number" ? anim.spec.from : 1;
      const to = typeof anim.spec.to === "number" ? anim.spec.to : 1;
      state.scale = from + (to - from) * progress;
    } else if (anim.spec.type === "slide") {
      const from =
        typeof anim.spec.from === "object" ? anim.spec.from : { x: layer.x, y: layer.y };
      const to =
        typeof anim.spec.to === "object" ? anim.spec.to : { x: layer.x, y: layer.y };
      state.x = from.x + (to.x - from.x) * progress;
      state.y = from.y + (to.y - from.y) * progress;
    }
  }

  return state;
}
