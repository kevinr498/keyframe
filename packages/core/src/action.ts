import { withTrace } from "./trace.js";
import { activeComponentOwner } from "./component-observer.js";
import { bindNativeAction, nextNativeId, withNativeAction } from "./native-runtime.js";

export function action<TArgs extends unknown[], TResult>(
  name: string,
  handler: (...args: TArgs) => Promise<TResult> | TResult,
): (...args: TArgs) => Promise<TResult> {
  const actionId = nextNativeId();
  const owner = activeComponentOwner();
  bindNativeAction(owner?.nativeId, actionId, name);

  return (...args) =>
    withTrace(name, () => withNativeAction(owner?.nativeId, actionId, name, () => handler(...args)));
}
