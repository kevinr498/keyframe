import { activeComponentOwner } from "./component-observer.js";
import {
  bindNativeEffect,
  closeNativeResource,
  nextNativeId,
  registerNativeScopedResource,
} from "./native-runtime.js";
import { recordEvent } from "./trace.js";

export interface EffectHandle {
  id: number;
  name: string;
  dispose(): void;
}

export function effect(name: string, setup: () => void | (() => void)): EffectHandle {
  const owner = activeComponentOwner();
  const effectId = nextNativeId();
  let cleanup: void | (() => void);
  let disposed = false;

  bindNativeEffect(owner?.nativeId, effectId, name);
  registerNativeScopedResource(owner?.nativeId, effectId, "effect", name);

  recordEvent({
    type: "effect.started",
    name,
    attributes: {
      componentId: owner?.id,
      nativeComponentId: owner?.nativeId,
      effectId,
    },
  });

  cleanup = setup();

  return {
    id: effectId,
    name,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      cleanup?.();
      closeNativeResource(owner?.nativeId, effectId);
      recordEvent({
        type: "effect.disposed",
        name,
        attributes: {
          componentId: owner?.id,
          nativeComponentId: owner?.nativeId,
          effectId,
        },
      });
    },
  };
}

