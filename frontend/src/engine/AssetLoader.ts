import type { ExperienceSpec } from "../types/spec";

export class AssetLoader {
  private images = new Map<string, HTMLImageElement>();
  private failed = new Set<string>();

  async preload(spec: ExperienceSpec): Promise<void> {
    const urls = new Set<string>();
    for (const scene of spec.scenes) {
      for (const layer of scene.layers) {
        if (layer.type === "image") {
          urls.add(layer.src);
        }
      }
    }

    await Promise.all(Array.from(urls).map((url) => this.loadImage(url)));
  }

  private loadImage(url: string): Promise<void> {
    if (this.images.has(url) || this.failed.has(url)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.images.set(url, img);
        resolve();
      };
      img.onerror = () => {
        this.failed.add(url);
        resolve();
      };
      img.src = url;
    });
  }

  getImage(url: string): HTMLImageElement | null {
    return this.images.get(url) ?? null;
  }

  hasFailed(url: string): boolean {
    return this.failed.has(url);
  }
}
