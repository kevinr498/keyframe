# Framework Product

Keyframe is a full-stack application framework for building inspectable
software.

Developers build with familiar framework primitives:

- components
- reactive state
- effects
- actions
- queries
- routes
- layouts
- server rendering
- hydration
- server actions
- forms
- caching
- build tooling
- development server
- testing utilities

The difference is that every primitive has identity, ownership, and causality
from the beginning.

## Developer Model

Developers write application code. They should not need to write Go or think
about native bindings for normal application work.

```ts
const CheckoutButton = component("CheckoutButton", () => {
  const status = state("idle", {
    name: "CheckoutButton.status",
  });

  const cart = query({
    name: "CartById",
    params: { id: "cart_1" },
    load: ({ id }) => server.cart(id),
  });

  const checkout = action("CheckoutButton.checkout", async () => {
    status.set("loading");
    await cart.read();
    const result = await serverCheckout.invoke({ cartId: "cart_1" });
    status.set(result.ok ? "complete" : "failed");
  });

  return button({
    disabled: status.value === "loading",
    onClick: checkout,
  });
});
```

Behind the scenes the framework assigns compact identities:

```text
Component definition: CheckoutButton
Component instance: 82941
State cell: CheckoutButton.status
Action: CheckoutButton.checkout
DOM binding: button node 182
Server operation: server.checkout
```

Those IDs are what cross into the native runtime.

## Layer Model

```text
Layer 1: Framework API
  components, state, effects, actions, queries, routes, server functions

Layer 2: Compiler
  stable IDs, dependency graph, source maps, privacy metadata, telemetry hooks

Layer 3: Framework Scheduler
  invalidation, rendering, effects, async actions, hydration, transitions

Layer 4: V8 Binding Mapper
  V8 objects, callbacks, promises, contexts, component scopes, Go operations

Layer 5: Native Go Runtime
  causal graph, resource ownership, memory attribution, trace assembly, RUM

Layer 6: Cloud Platform
  sessions, releases, regressions, analytics, replay, alerts, AI diagnosis
```

## Native Admin Portal

Deploying a Keyframe site should also deploy a native admin portal for that
application.

```text
/__keyframe
  session list
  session timeline
  component events
  action traces
  resource lifecycle
  release metadata
```

The first Cloudflare runtime exposes:

```text
GET /__keyframe
GET /__keyframe/api/sessions
GET /__keyframe/api/sessions/:sessionId
```

Session summaries are indexed in D1 when available. Detailed timelines are read
from the Session Durable Object. Production deployments should set
`KEYFRAME_ADMIN_TOKEN` as a secret so the portal requires a bearer token.

## Native Operation Stream

The framework communicates with Go through compact operations:

```text
registerComponent(componentId, definitionId, parentId)
bindState(componentId, stateId, name, privacy)
bindAction(componentId, actionId, name)
bindQuery(componentId, queryId, name)
bindEffect(componentId, effectId, name)
bindDomNode(componentId, handle)
enterAction(componentId, actionId)
recordStateWrite(componentId, stateId, value, causeId)
invalidateComponent(componentId, sourceId, "state", causeId)
registerResource(componentId, resourceId, "query", name, causeId)
closeResource(componentId, resourceId)
exitAction(causeId)
```

The boundary should prefer numeric IDs and compact structs. It should not push
large generic component JSON across runtimes.

## What Go Owns

The Go runtime owns the application-intelligence model:

- component graph
- resource scopes
- state and action ownership
- causal traces
- resource cleanup evidence
- memory reports
- sampling and redaction policy
- OpenTelemetry export
- local diagnostics

The TypeScript runtime owns ergonomics, browser compatibility, and semantic
hooks. The compiler and scheduler create meaning; Go preserves and analyzes it.
