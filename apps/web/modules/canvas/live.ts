import type { RemoteCursor } from "./render";
import type { Shape } from "./types";

/**
 * Other users' cursors and in-progress shapes. These change many times a second, so they
 * live outside React state: the canvas subscribes and repaints without re-rendering the page.
 */
export class LiveLayer {
  readonly previews = new Map<string, Shape[]>();
  readonly cursors = new Map<string, RemoteCursor>();
  private listeners = new Set<() => void>();

  setPreview(userId: string, shapes: Shape[]) {
    if (shapes.length) this.previews.set(userId, shapes);
    else if (!this.previews.delete(userId)) return;
    this.notify();
  }

  setCursor(userId: string, cursor: RemoteCursor | null) {
    if (cursor) this.cursors.set(userId, cursor);
    else if (!this.cursors.delete(userId)) return;
    this.notify();
  }

  /** Drop everything for users who are no longer in the room. */
  retain(userIds: Set<string>) {
    let changed = false;
    for (const map of [this.previews, this.cursors] as Map<string, unknown>[]) {
      for (const id of map.keys()) {
        if (!userIds.has(id)) changed = map.delete(id) || changed;
      }
    }
    if (changed) this.notify();
  }

  clear() {
    this.previews.clear();
    this.cursors.clear();
    this.notify();
  }

  remoteShapes(): Shape[] {
    const all: Shape[] = [];
    for (const shapes of this.previews.values()) all.push(...shapes);
    return all;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) listener();
  }
}
