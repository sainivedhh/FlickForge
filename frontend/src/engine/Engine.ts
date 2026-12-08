import type {
  AnimationSpec,
  ExperienceSpec,
  InteractionSpec,
  LayerSpec,
  SceneSpec,
} from "../types/spec";
import {
  type ActiveAnimation,
  type LayerRenderState,
  computeLayerState,
} from "./Animation";
import { AssetLoader } from "./AssetLoader";
import { InputHandler, type InputEvent } from "./InputHandler";
import { Renderer } from "./Renderer";

export interface EngineCallbacks {
  onView?: (sceneId: string) => void;
  onTap?: (sceneId: string, layerId?: string) => void;
  onSceneChange?: (fromSceneId: string, toSceneId: string) => void;
  onCompletion?: (sceneId: string) => void;
}

export class SceneStateMachine {
  private spec: ExperienceSpec;
  private scenesById = new Map<string, SceneSpec>();
  private currentSceneId: string;
  private activeAnimations: ActiveAnimation[] = [];
  private callbacks: EngineCallbacks;
  private completed = false;

  constructor(spec: ExperienceSpec, callbacks: EngineCallbacks = {}, nowMs = 0) {
    this.spec = spec;
    this.callbacks = callbacks;
    for (const scene of spec.scenes) {
      this.scenesById.set(scene.id, scene);
    }
    this.currentSceneId = spec.startScene;
    this.enterScene(this.currentSceneId, nowMs, false);
    this.callbacks.onView?.(this.currentSceneId);
  }

  getCurrentScene(): SceneSpec {
    const scene = this.scenesById.get(this.currentSceneId);
    if (!scene) {
      throw new Error(`Scene '${this.currentSceneId}' not found`);
    }
    return scene;
  }

  getCurrentSceneId(): string {
    return this.currentSceneId;
  }

  getActiveAnimations(): ActiveAnimation[] {
    return this.activeAnimations;
  }

  gotoScene(sceneId: string, nowMs: number): boolean {
    if (!this.scenesById.has(sceneId)) return false;
    const prev = this.currentSceneId;
    this.currentSceneId = sceneId;
    this.enterScene(sceneId, nowMs, true);
    this.callbacks.onSceneChange?.(prev, sceneId);
    return true;
  }

  playAnimation(animationId: string, nowMs: number): boolean {
    const scene = this.getCurrentScene();
    const anim = scene.animations?.find((a) => a.id === animationId);
    if (!anim) return false;
    this.activeAnimations = this.activeAnimations.filter(
      (a) => a.spec.id !== animationId
    );
    this.activeAnimations.push({ spec: anim, startTimeMs: nowMs });
    return true;
  }

  computeLayerStates(nowMs: number): Map<string, LayerRenderState> {
    const scene = this.getCurrentScene();
    const states = new Map<string, LayerRenderState>();
    for (const layer of scene.layers) {
      states.set(layer.id, computeLayerState(layer, this.activeAnimations, nowMs));
    }
    return states;
  }

  handleInput(event: InputEvent, nowMs: number): void {
    const scene = this.getCurrentScene();
    const layerStates = this.computeLayerStates(nowMs);
    const hitLayer = this.hitTest(scene.layers, layerStates, event.x, event.y);

    if (event.type === "tap") {
      this.callbacks.onTap?.(scene.id, hitLayer?.id);
    }

    const interactions = scene.interactions ?? [];
    for (const inter of interactions) {
      if (!this.matchesInteraction(inter, event, hitLayer?.id)) continue;
      if (inter.action === "gotoScene" && inter.targetSceneId) {
        this.gotoScene(inter.targetSceneId, nowMs);
        break;
      } else if (inter.action === "playAnimation" && inter.targetAnimationId) {
        this.playAnimation(inter.targetAnimationId, nowMs);
      }
    }
  }

  private enterScene(sceneId: string, nowMs: number, _isTransition: boolean): void {
    const scene = this.scenesById.get(sceneId);
    if (!scene) return;
    this.activeAnimations = [];
    for (const anim of scene.animations ?? []) {
      if (anim.autoplay !== false) {
        this.activeAnimations.push({ spec: anim, startTimeMs: nowMs });
      }
    }
    if (scene.isEnd && !this.completed) {
      this.completed = true;
      this.callbacks.onCompletion?.(sceneId);
    }
  }

  private matchesInteraction(
    inter: InteractionSpec,
    event: InputEvent,
    hitLayerId?: string
  ): boolean {
    if (inter.type !== event.type) return false;
    if (inter.type === "swipe" && inter.direction && inter.direction !== event.direction) {
      return false;
    }
    if (inter.targetLayerId && inter.targetLayerId !== hitLayerId) {
      return false;
    }
    return true;
  }

  private hitTest(
    layers: LayerSpec[],
    states: Map<string, LayerRenderState>,
    x: number,
    y: number
  ): LayerSpec | undefined {
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      if (!layer) continue;
      const s = states.get(layer.id);
      if (!s || s.opacity <= 0) continue;
      if (x >= s.x && x <= s.x + s.width && y >= s.y && y <= s.y + s.height) {
        return layer;
      }
    }
    return undefined;
  }
}

export class Player {
  private spec: ExperienceSpec;
  private machine: SceneStateMachine;
  private renderer: Renderer;
  private assets: AssetLoader;
  private input: InputHandler;
  private logicalWidth: number;
  private logicalHeight: number;
  private rafId: number | null = null;
  private lastFrameTimeMs = 0;

  constructor(
    canvas: HTMLCanvasElement,
    spec: ExperienceSpec,
    callbacks: EngineCallbacks = {}
  ) {
    this.spec = spec;
    this.logicalWidth = spec.width ?? 390;
    this.logicalHeight = spec.height ?? 844;
    this.assets = new AssetLoader();
    this.renderer = new Renderer(canvas, this.assets);
    this.renderer.resize(this.logicalWidth, this.logicalHeight);
    this.machine = new SceneStateMachine(spec, callbacks, performance.now());
    this.input = new InputHandler(
      canvas,
      this.logicalWidth,
      this.logicalHeight,
      (evt) => this.machine.handleInput(evt, performance.now())
    );
  }

  async start(): Promise<void> {
    await this.assets.preload(this.spec);
    this.loop();
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
  }

  getLastFrameTimeMs(): number {
    return this.lastFrameTimeMs;
  }

  private loop = (): void => {
    const start = performance.now();
    const states = this.machine.computeLayerStates(start);
    this.renderer.renderScene(
      this.machine.getCurrentScene(),
      this.logicalWidth,
      this.logicalHeight,
      states
    );
    this.lastFrameTimeMs = performance.now() - start;
    this.rafId = requestAnimationFrame(this.loop);
  };
}
