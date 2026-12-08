import { describe, expect, it } from "vitest";
import {
  applyEasing,
  computeAnimationProgress,
  computeLayerState,
} from "../src/engine/Animation";
import type { LayerSpec } from "../src/types/spec";

describe("Animation timing & easing", () => {
  it("clamps and applies easing curves", () => {
    expect(applyEasing(-0.5, "linear")).toBe(0);
    expect(applyEasing(1.5, "linear")).toBe(1);
    expect(applyEasing(0.5, "linear")).toBe(0.5);
    expect(applyEasing(0.5, "easeIn")).toBe(0.25);
    expect(applyEasing(0.5, "easeOut")).toBe(0.75);
    expect(applyEasing(0.5, "easeInOut")).toBe(0.5);
  });

  it("respects delayMs and durationMs", () => {
    const anim = {
      spec: {
        id: "a1",
        targetLayerId: "l1",
        type: "fade" as const,
        durationMs: 400,
        delayMs: 100,
        from: 0,
        to: 1,
      },
      startTimeMs: 1000,
    };

    expect(computeAnimationProgress(anim, 1050)).toBe(0);
    expect(computeAnimationProgress(anim, 1300)).toBe(0.5);
    expect(computeAnimationProgress(anim, 1600)).toBe(1);
  });

  it("computes fade, slide, and scale layer states", () => {
    const layer: LayerSpec = {
      id: "box",
      type: "shape",
      shape: "rect",
      fill: "#fff",
      x: 10,
      y: 20,
      width: 100,
      height: 50,
    };

    const state = computeLayerState(
      layer,
      [
        {
          spec: {
            id: "fade",
            targetLayerId: "box",
            type: "fade",
            durationMs: 200,
            from: 0,
            to: 1,
          },
          startTimeMs: 0,
        },
        {
          spec: {
            id: "slide",
            targetLayerId: "box",
            type: "slide",
            durationMs: 200,
            from: { x: 0, y: 0 },
            to: { x: 100, y: 200 },
          },
          startTimeMs: 0,
        },
        {
          spec: {
            id: "scale",
            targetLayerId: "box",
            type: "scale",
            durationMs: 200,
            from: 1,
            to: 2,
          },
          startTimeMs: 0,
        },
      ],
      100
    );

    expect(state.opacity).toBeCloseTo(0.5);
    expect(state.x).toBeCloseTo(50);
    expect(state.y).toBeCloseTo(100);
    expect(state.scale).toBeCloseTo(1.5);
  });
});
