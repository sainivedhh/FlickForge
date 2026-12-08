export interface InputEvent {
  type: "tap" | "swipe" | "hold";
  x: number;
  y: number;
  direction?: "left" | "right" | "up" | "down";
}

export type InputCallback = (event: InputEvent) => void;

const SWIPE_THRESHOLD_PX = 30;
const HOLD_THRESHOLD_MS = 450;

export class InputHandler {
  private canvas: HTMLCanvasElement;
  private logicalWidth: number;
  private logicalHeight: number;
  private onInput: InputCallback;

  private startX = 0;
  private startY = 0;
  private isDown = false;
  private holdTriggered = false;
  private holdTimer: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    logicalWidth: number,
    logicalHeight: number,
    onInput: InputCallback
  ) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.onInput = onInput;

    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerCancel);
  }

  updateLogicalSize(width: number, height: number): void {
    this.logicalWidth = width;
    this.logicalHeight = height;
  }

  destroy(): void {
    this.clearHoldTimer();
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerCancel);
  }

  private toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.logicalWidth / (rect.width || 1);
    const scaleY = this.logicalHeight / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.isDown = true;
    this.holdTriggered = false;
    this.startX = e.clientX;
    this.startY = e.clientY;

    this.clearHoldTimer();
    this.holdTimer = window.setTimeout(() => {
      if (!this.isDown) return;
      this.holdTriggered = true;
      const pos = this.toLogical(this.startX, this.startY);
      this.onInput({ type: "hold", x: pos.x, y: pos.y });
    }, HOLD_THRESHOLD_MS);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isDown) return;
    this.isDown = false;
    this.clearHoldTimer();

    if (this.holdTriggered) return;

    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    const pos = this.toLogical(e.clientX, e.clientY);

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX || Math.abs(dy) >= SWIPE_THRESHOLD_PX) {
      const direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up";
      this.onInput({ type: "swipe", x: pos.x, y: pos.y, direction });
    } else {
      this.onInput({ type: "tap", x: pos.x, y: pos.y });
    }
  };

  private handlePointerCancel = (): void => {
    this.isDown = false;
    this.clearHoldTimer();
  };

  private clearHoldTimer(): void {
    if (this.holdTimer !== null) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }
}
