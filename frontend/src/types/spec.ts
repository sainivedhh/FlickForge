export interface ExperienceSpec {
  version: "1.0";
  title: string;
  width?: number;
  height?: number;
  startScene: string;
  scenes: SceneSpec[];
}

export interface SceneSpec {
  id: string;
  background?: string;
  isEnd?: boolean;
  layers: LayerSpec[];
  animations?: AnimationSpec[];
  interactions?: InteractionSpec[];
}

export interface BaseLayerSpec {
  id: string;
  type: "image" | "text" | "shape";
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  scale?: number;
}

export interface ImageLayerSpec extends BaseLayerSpec {
  type: "image";
  src: string;
}

export interface TextLayerSpec extends BaseLayerSpec {
  type: "text";
  content: string;
  color?: string;
  fontSize?: number;
  align?: "left" | "center" | "right";
}

export interface ShapeLayerSpec extends BaseLayerSpec {
  type: "shape";
  shape: "rect" | "circle";
  fill: string;
  stroke?: string;
}

export type LayerSpec = ImageLayerSpec | TextLayerSpec | ShapeLayerSpec;

export type EasingType = "linear" | "easeIn" | "easeOut" | "easeInOut";

export interface AnimationSpec {
  id: string;
  targetLayerId: string;
  type: "fade" | "slide" | "scale";
  durationMs: number;
  delayMs?: number;
  easing?: EasingType;
  from: number | { x: number; y: number };
  to: number | { x: number; y: number };
  autoplay?: boolean;
}

export interface InteractionSpec {
  type: "tap" | "swipe" | "hold";
  targetLayerId?: string;
  direction?: "left" | "right" | "up" | "down";
  holdMs?: number;
  action: "gotoScene" | "playAnimation";
  targetSceneId?: string;
  targetAnimationId?: string;
}
