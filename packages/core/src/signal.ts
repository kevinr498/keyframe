import { recordEvent } from "./trace.js";
import { activeComponentOwner, recordComponentState } from "./component-observer.js";
import { bindNativeState, nextNativeId, recordNativeStateWrite } from "./native-runtime.js";
import { invalidateComponent } from "./scheduler.js";
import type { PrivacyMode, Signal, StateOptions } from "./types.js";

function displayValue(value: unknown, privacy: PrivacyMode): unknown {
  if (privacy === "none" || privacy === "secret") {
    return undefined;
  }

  if (privacy === "masked") {
    return value === undefined || value === null ? value : typeof value;
  }

  return value;
}

export function signal<T>(initialValue: T, options: StateOptions = {}): Signal<T> {
  let currentValue = initialValue;
  const listeners = new Set<(value: T) => void>();
  const name = options.name ?? `state.${crypto.randomUUID()}`;
  const stateId = nextNativeId();
  const privacy = options.privacy ?? "public";
  const owner = activeComponentOwner();
  recordComponentState(owner, name, privacy, initialValue);
  bindNativeState(owner?.nativeId, stateId, name, privacy);

  return {
    name,
    stateId,
    privacy,
    ...(owner ? { owner } : {}),
    get value() {
      return currentValue;
    },
    set value(value: T) {
      this.set(value);
    },
    peek() {
      return currentValue;
    },
    set(value: T) {
      const previousValue = currentValue;
      currentValue = value;

      if (privacy !== "none") {
        recordComponentState(owner, name, privacy, value);
        recordNativeStateWrite(owner?.nativeId, stateId, displayValue(value, privacy));
        invalidateComponent(owner?.nativeId, { type: "state", sourceId: stateId }, owner?.name);
        recordEvent({
          type: "state.changed",
          name,
          attributes: {
            componentId: owner?.id,
            component: owner?.name,
            privacy,
            previous: displayValue(previousValue, privacy),
            next: displayValue(value, privacy),
          },
        });
      }

      for (const listener of listeners) {
        listener(value);
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const state = signal;
