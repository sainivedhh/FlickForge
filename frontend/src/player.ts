import { AnalyticsTracker } from "./analytics/Tracker";
import { Player } from "./engine/Engine";
import type { ExperienceSpec } from "./types/spec";

const DEMO_SPEC: ExperienceSpec = {
  version: "1.0",
  title: "FlickForge Demo",
  width: 390,
  height: 844,
  startScene: "welcome",
  scenes: [
    {
      id: "welcome",
      background: "#0f172a",
      layers: [
        {
          id: "card",
          type: "shape",
          shape: "rect",
          fill: "#1e293b",
          stroke: "#38bdf8",
          x: 35,
          y: 220,
          width: 320,
          height: 360,
        },
        {
          id: "headline",
          type: "text",
          content: "FlickForge",
          color: "#38bdf8",
          fontSize: 34,
          align: "center",
          x: 45,
          y: 290,
          width: 300,
          height: 50,
        },
        {
          id: "cta",
          type: "shape",
          shape: "rect",
          fill: "#38bdf8",
          x: 95,
          y: 440,
          width: 200,
          height: 56,
        },
        {
          id: "cta-label",
          type: "text",
          content: "Tap to Start",
          color: "#0f172a",
          fontSize: 20,
          align: "center",
          x: 95,
          y: 440,
          width: 200,
          height: 56,
        },
      ],
      animations: [
        {
          id: "fade-headline",
          targetLayerId: "headline",
          type: "fade",
          durationMs: 600,
          from: 0,
          to: 1,
          easing: "easeOut",
        },
      ],
      interactions: [
        {
          type: "tap",
          targetLayerId: "cta-label",
          action: "gotoScene",
          targetSceneId: "finale",
        },
        {
          type: "tap",
          targetLayerId: "cta",
          action: "gotoScene",
          targetSceneId: "finale",
        },
      ],
    },
    {
      id: "finale",
      background: "#064e3b",
      isEnd: true,
      layers: [
        {
          id: "done-text",
          type: "text",
          content: "You made it! Swipe left to replay.",
          color: "#ecfdf5",
          fontSize: 20,
          align: "center",
          x: 30,
          y: 380,
          width: 330,
          height: 60,
        },
      ],
      interactions: [
        {
          type: "swipe",
          direction: "left",
          action: "gotoScene",
          targetSceneId: "welcome",
        },
      ],
    },
  ],
};

function getShareId(): string | null {
  const params = new URLSearchParams(window.location.search);
  const q = params.get("id");
  if (q) return q;
  const match = window.location.pathname.match(/^\/play\/([A-Za-z0-9_-]+)$/);
  return match?.[1] ?? null;
}

async function loadSpec(shareId: string | null): Promise<ExperienceSpec> {
  if (!shareId) return DEMO_SPEC;
  const cacheKey = `flickforge_spec_${shareId}`;
  try {
    const res = await fetch(`/api/experiences/${encodeURIComponent(shareId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { spec: ExperienceSpec };
    localStorage.setItem(cacheKey, JSON.stringify(data.spec));
    return data.spec;
  } catch {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      showStatus("Offline mode: playing cached experience.");
      return JSON.parse(cached) as ExperienceSpec;
    }
    showStatus("Could not load experience. Showing demo instead.");
    return DEMO_SPEC;
  }
}

function showStatus(msg: string): void {
  const el = document.getElementById("status");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
}

async function main(): Promise<void> {
  const canvas = document.getElementById("player-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;

  const shareId = getShareId();
  const spec = await loadSpec(shareId);

  const titleEl = document.getElementById("title-label");
  if (titleEl) titleEl.textContent = spec.title;

  const tracker = shareId ? new AnalyticsTracker(shareId) : null;
  const player = new Player(canvas, spec, {
    onView: (sceneId) => tracker?.track("view", sceneId),
    onTap: (sceneId, layerId) => tracker?.track("tap", sceneId, layerId),
    onSceneChange: (_from, to) => tracker?.track("scene_change", to),
    onCompletion: (sceneId) => tracker?.track("completion", sceneId),
  });

  await player.start();
}

void main();
