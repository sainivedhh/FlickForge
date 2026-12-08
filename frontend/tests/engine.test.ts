import { describe, expect, it, vi } from "vitest";
import { SceneStateMachine } from "../src/engine/Engine";
import type { ExperienceSpec } from "../src/types/spec";

function makeSpec(): ExperienceSpec {
  return {
    version: "1.0",
    title: "Test Experience",
    startScene: "s1",
    scenes: [
      {
        id: "s1",
        layers: [
          {
            id: "btn",
            type: "shape",
            shape: "rect",
            fill: "#3b82f6",
            x: 50,
            y: 100,
            width: 200,
            height: 80,
          },
        ],
        animations: [
          {
            id: "pulse",
            targetLayerId: "btn",
            type: "scale",
            durationMs: 300,
            from: 1,
            to: 1.2,
            autoplay: false,
          },
        ],
        interactions: [
          {
            type: "tap",
            targetLayerId: "btn",
            action: "gotoScene",
            targetSceneId: "s2",
          },
          {
            type: "swipe",
            direction: "left",
            action: "playAnimation",
            targetAnimationId: "pulse",
          },
        ],
      },
      {
        id: "s2",
        isEnd: true,
        layers: [],
      },
    ],
  };
}

describe("SceneStateMachine", () => {
  it("starts on startScene and fires onView", () => {
    const onView = vi.fn();
    const machine = new SceneStateMachine(makeSpec(), { onView }, 0);
    expect(machine.getCurrentSceneId()).toBe("s1");
    expect(onView).toHaveBeenCalledWith("s1");
  });

  it("transitions scene on matching tap and fires onCompletion", () => {
    const onTap = vi.fn();
    const onSceneChange = vi.fn();
    const onCompletion = vi.fn();
    const machine = new SceneStateMachine(
      makeSpec(),
      { onTap, onSceneChange, onCompletion },
      0
    );

    // Tap outside button: no transition
    machine.handleInput({ type: "tap", x: 10, y: 10 }, 100);
    expect(machine.getCurrentSceneId()).toBe("s1");
    expect(onTap).toHaveBeenCalledWith("s1", undefined);

    // Tap inside button: transitions to s2 and completes
    machine.handleInput({ type: "tap", x: 100, y: 120 }, 200);
    expect(machine.getCurrentSceneId()).toBe("s2");
    expect(onTap).toHaveBeenCalledWith("s1", "btn");
    expect(onSceneChange).toHaveBeenCalledWith("s1", "s2");
    expect(onCompletion).toHaveBeenCalledWith("s2");
  });

  it("plays animation on matching swipe", () => {
    const machine = new SceneStateMachine(makeSpec(), {}, 0);
    expect(machine.getActiveAnimations()).toHaveLength(0);

    machine.handleInput({ type: "swipe", x: 0, y: 0, direction: "left" }, 500);
    expect(machine.getActiveAnimations()).toHaveLength(1);
    expect(machine.getActiveAnimations()[0]?.spec.id).toBe("pulse");
  });
});
