import { Player } from "./engine/Engine";
import type { ExperienceSpec } from "./types/spec";

const INITIAL_SPEC: ExperienceSpec = {
  version: "1.0",
  title: "My Interactive Story",
  width: 390,
  height: 844,
  startScene: "intro",
  scenes: [
    {
      id: "intro",
      background: "#1e1b4b",
      layers: [
        {
          id: "title",
          type: "text",
          content: "Tap anywhere to continue",
          color: "#e0e7ff",
          fontSize: 22,
          align: "center",
          x: 20,
          y: 380,
          width: 350,
          height: 50,
        },
      ],
      interactions: [
        { type: "tap", action: "gotoScene", targetSceneId: "end" },
      ],
    },
    {
      id: "end",
      background: "#0f172a",
      isEnd: true,
      layers: [
        {
          id: "done",
          type: "text",
          content: "The End!",
          color: "#38bdf8",
          fontSize: 28,
          align: "center",
          x: 20,
          y: 380,
          width: 350,
          height: 50,
        },
      ],
    },
  ],
};

let currentPlayer: Player | null = null;

function setMessage(text: string, isError = false): void {
  const el = document.getElementById("msg");
  if (!el) return;
  el.textContent = text;
  el.className = isError ? "error" : "";
}

function startPreview(spec: ExperienceSpec): void {
  const canvas = document.getElementById("preview-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;
  currentPlayer?.stop();
  currentPlayer = new Player(canvas, spec);
  void currentPlayer.start();
}

function parseSpecFromEditor(): ExperienceSpec | null {
  const titleInput = document.getElementById("exp-title") as HTMLInputElement | null;
  const textarea = document.getElementById("spec-json") as HTMLTextAreaElement | null;
  if (!textarea) return null;

  try {
    const parsed = JSON.parse(textarea.value) as ExperienceSpec;
    if (titleInput && titleInput.value.trim()) {
      parsed.title = titleInput.value.trim();
    }
    return parsed;
  } catch (err) {
    setMessage(`Invalid JSON: ${(err as Error).message}`, true);
    return null;
  }
}

async function publishSpec(): Promise<void> {
  const spec = parseSpecFromEditor();
  if (!spec) return;
  const apiKeyInput = document.getElementById("api-key") as HTMLInputElement | null;
  const apiKey = apiKeyInput?.value.trim() ?? "";

  try {
    const res = await fetch("/api/experiences", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify({ spec }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(`Publish failed: ${JSON.stringify(data.detail)}`, true);
      return;
    }
    const shareUrl = `${window.location.origin}/index.html?id=${data.share_id}`;
    setMessage(`Published! Share link: ${shareUrl}`);
  } catch (err) {
    setMessage(`Network error: ${(err as Error).message}`, true);
  }
}

function init(): void {
  const textarea = document.getElementById("spec-json") as HTMLTextAreaElement | null;
  if (textarea) {
    textarea.value = JSON.stringify(INITIAL_SPEC, null, 2);
  }
  startPreview(INITIAL_SPEC);

  document.getElementById("preview-btn")?.addEventListener("click", () => {
    const spec = parseSpecFromEditor();
    if (spec) {
      setMessage("Preview updated.");
      startPreview(spec);
    }
  });

  document.getElementById("publish-btn")?.addEventListener("click", () => {
    void publishSpec();
  });
}

init();
