import type { LayerSpec, SceneSpec } from "../types/spec";
import type { AssetLoader } from "./AssetLoader";
import type { LayerRenderState } from "./Animation";

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: AssetLoader;

  constructor(canvas: HTMLCanvasElement, assets: AssetLoader) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D canvas context is not supported");
    }
    this.canvas = canvas;
    this.ctx = ctx;
    this.assets = assets;
  }

  resize(logicalWidth: number, logicalHeight: number): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(logicalWidth * dpr);
    this.canvas.height = Math.round(logicalHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  renderScene(
    scene: SceneSpec,
    logicalWidth: number,
    logicalHeight: number,
    layerStates: Map<string, LayerRenderState>
  ): void {
    this.ctx.clearRect(0, 0, logicalWidth, logicalHeight);
    this.ctx.fillStyle = scene.background ?? "#0f172a";
    this.ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    for (const layer of scene.layers) {
      const state = layerStates.get(layer.id);
      if (!state || state.opacity <= 0) continue;
      this.renderLayer(layer, state);
    }
  }

  private renderLayer(layer: LayerSpec, state: LayerRenderState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, state.opacity));

    const cx = state.x + state.width / 2;
    const cy = state.y + state.height / 2;
    ctx.translate(cx, cy);
    ctx.scale(state.scale, state.scale);
    ctx.translate(-cx, -cy);

    if (layer.type === "shape") {
      ctx.fillStyle = layer.fill;
      if (layer.shape === "circle") {
        const radius = Math.min(state.width, state.height) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        if (layer.stroke) {
          ctx.strokeStyle = layer.stroke;
          ctx.stroke();
        }
      } else {
        ctx.fillRect(state.x, state.y, state.width, state.height);
        if (layer.stroke) {
          ctx.strokeStyle = layer.stroke;
          ctx.strokeRect(state.x, state.y, state.width, state.height);
        }
      }
    } else if (layer.type === "text") {
      const fontSize = layer.fontSize ?? 20;
      ctx.fillStyle = layer.color ?? "#ffffff";
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = "middle";
      const align = layer.align ?? "left";
      ctx.textAlign = align;
      const textX =
        align === "center"
          ? state.x + state.width / 2
          : align === "right"
            ? state.x + state.width
            : state.x;
      ctx.fillText(layer.content, textX, cy, state.width);
    } else if (layer.type === "image") {
      const img = this.assets.getImage(layer.src);
      if (img) {
        ctx.drawImage(img, state.x, state.y, state.width, state.height);
      } else {
        ctx.fillStyle = "#334155";
        ctx.fillRect(state.x, state.y, state.width, state.height);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          this.assets.hasFailed(layer.src) ? "Image unavailable" : "Loading...",
          cx,
          cy
        );
      }
    }

    ctx.restore();
  }
}
