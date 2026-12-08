export type AnalyticsEventType = "view" | "tap" | "scene_change" | "completion";

interface QueuedEvent {
  event_type: AnalyticsEventType;
  scene_id: string;
  target_layer_id?: string;
  session_id: string;
}

const STORAGE_KEY = "flickforge_offline_events";

export class AnalyticsTracker {
  private shareId: string;
  private sessionId: string;

  constructor(shareId: string) {
    this.shareId = shareId;
    this.sessionId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.flushOfflineQueue();
  }

  track(
    eventType: AnalyticsEventType,
    sceneId: string,
    targetLayerId?: string
  ): void {
    const payload: QueuedEvent = {
      event_type: eventType,
      scene_id: sceneId,
      target_layer_id: targetLayerId,
      session_id: this.sessionId,
    };
    void this.sendOrQueue(payload);
  }

  private async sendOrQueue(payload: QueuedEvent): Promise<void> {
    try {
      const res = await fetch(
        `/api/experiences/${encodeURIComponent(this.shareId)}/analytics/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      this.enqueue(payload);
    }
  }

  private enqueue(payload: QueuedEvent): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const list: Array<{ shareId: string; payload: QueuedEvent }> = raw
        ? JSON.parse(raw)
        : [];
      list.push({ shareId: this.shareId, payload });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-50)));
    } catch {
      // Ignore storage quota errors
    }
  }

  private async flushOfflineQueue(): Promise<void> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const list: Array<{ shareId: string; payload: QueuedEvent }> = JSON.parse(raw);
      localStorage.removeItem(STORAGE_KEY);
      for (const item of list) {
        await fetch(
          `/api/experiences/${encodeURIComponent(item.shareId)}/analytics/events`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          }
        ).catch(() => this.enqueue(item.payload));
      }
    } catch {
      // Ignore parse/network errors
    }
  }
}
