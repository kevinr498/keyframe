# Keyframe Architecture

Keyframe is a TypeScript application framework backed by a native
application-intelligence runtime. The graph links components, user intent,
reactive state, resources, routes, server work, and render outcomes into a
single traceable model.

See [framework-product.md](framework-product.md) for the product-layer model.

## Package Shape

```text
@keyframe/core
  component, state, action, effect, scheduler, trace context

@keyframe/router
  route definitions, loaders, navigation, route timing

@keyframe/forms
  fields, validation, submission state, privacy rules

@keyframe/data
  resources, cache, request lifecycle, retries, cancellation

@keyframe/server
  endpoints, middleware, SSR, server trace continuation

@keyframe/observe
  action traces, render spans, privacy filters, batching, exporters

@keyframe/devtools
  local activity inspector and dependency graph viewer

@keyframe/storage-s3
  compressed object export for long-term activity history
```

## TypeScript Runtime Infrastructure

The TypeScript runtime owns developer ergonomics and emits compact semantic
hooks. When a native mapper is available, those hooks cross into Go as numeric
component, state, action, resource, and cause IDs.

```text
component("ReservationForm")
  -> render timing
  -> owned state cells
  -> state history
  -> resource requests
  -> DOM footprint
  -> memory estimate
```

The browser-compatible runtime still exposes APIs such as:

```ts
getComponentSnapshot("ReservationForm");
getComponentStateAt("ReservationForm", timestamp);
sampleComponentMemory("ReservationForm");
```

The first framework surface now includes:

```ts
component("CheckoutButton", () => {});
state("idle", { name: "CheckoutButton.status" });
effect("refreshInventory", () => () => {});
action("CheckoutButton.checkout", async () => {});
query({ name: "CartById", params, load });
route("/checkout", render);
serverAction("server.checkout", handler);
```

In a controlled runtime, Go sits beside V8 through the mapper and owns the
observability state machine:

```text
Application component
  -> framework scheduler
  -> V8 binding mapper
  -> native Go runtime
  -> local aggregation / OpenTelemetry / cloud
```

Memory is reported with explicit confidence. Go-owned allocations and
mapper-owned handles are direct. V8 retained heap can be attributed through
component-owned handles when the host exposes heap inspection. Shared objects
remain shared unless policy assigns proportional or primary ownership.

## Execution Environments

Controlled runtimes can bind Go directly beside V8:

- embedded V8 hosts
- Chromium-based shells
- desktop runtimes
- server-side V8 hosts
- custom browser distributions

Ordinary public webpages cannot load arbitrary native Go code into Chrome or
Edge renderer processes. For normal browsers, Keyframe uses the compatible
browser transport while preserving the same semantic graph and telemetry model.

## Native Go Utilities

```text
cmd/keyframe
  CLI, compiler orchestration, local dev server

internal/manifest
  source scanning, release manifests, source hash tracking

internal/trace
  trace validation, normalization, NDJSON/Parquet preparation

internal/jsbridge
  JavaScript bootstrap generation and optional V8 host boundary
```

Go has two roles: native runtime beside V8 in controlled environments, and fast
utility layer for manifests, trace formats, storage layout, and developer
tooling.

## SEO-First Pages

Keyframe should feel typed like Astro: content and pages are statically analyzable,
metadata is typed, and HTML is emitted before any JavaScript is required.

```tsx
import { definePage } from "@keyframe/core";

export default definePage({
  route: "/reserve",
  seo: {
    title: "Reserve A Ritz Motors Truck",
    description: "Reserve a production slot for the electric utility truck.",
    canonical: "https://ritz.example/reserve",
    openGraph: {
      title: "Reserve A Ritz Motors Truck",
      image: "https://ritz.example/og/reserve.jpg",
    },
  },
});
```

The Go compiler should validate page metadata, generate deterministic `<head>`
HTML, emit sitemap data, and hydrate only interactive islands. The default output
is crawlable static HTML; interactivity is layered on after the document is
already meaningful.

## Rendering Model

Keyframe should favor fine-grained reactivity over a virtual DOM. Each state
cell records its dependents, and each dependent render operation can be measured
without diffing an entire virtual tree.

```text
selectedTruck
  -> price label
  -> truck image
  -> configuration summary
  -> reservation payload
```

The same dependency graph powers rendering and observability:

- what changed
- why it changed
- which action initiated the change
- which DOM nodes or components were affected
- how expensive the update was

## Compiler Role

The compiler should preserve normal JSX ergonomics while injecting stable
metadata:

```tsx
<button onClick={reserve}>Reserve</button>
```

Conceptually compiles into:

```js
button.addEventListener(
  "click",
  runtime.invokeAction({
    component: "ReservationForm",
    action: reserve,
    source: "ReservationForm.tsx:42",
  }),
);
```

The developer writes application code. The compiler supplies source locations,
component identity, action IDs, and stable DOM attributes for devtools and tests.

## Causal Traces

An action creates a trace boundary:

```text
reservation.submit
  -> click
  -> reservation.status changed
  -> POST /api/reservations
  -> ReservationForm rendered
  -> ReservationConfirmation mounted
```

Trace context flows through:

- synchronous state mutations
- async tasks and promises
- framework resources
- route loaders
- server endpoints
- render scheduling

This makes product analytics, performance telemetry, debugging, and testing
different views of the same underlying execution model.

## Privacy

State and forms must be privacy-aware from the start. A state cell can be
observable without storing its value.

```ts
const email = state("", {
  name: "reservation.email",
  privacy: "secret",
});
```

Suggested privacy modes:

- `public`: value can be recorded.
- `masked`: record shape or category, not raw value.
- `secret`: record change events only.
- `none`: do not record the state cell.

The default should be conservative for form fields and request bodies.

## Storage

Production telemetry should be buffered, sampled, compressed, and exported
through collectors. S3 can serve as the durable activity store, with records
written as object batches or Parquet and queried later through Athena,
ClickHouse, or DuckDB.

```text
browser runtime
  -> local buffer
  -> collector
  -> object storage
  -> query engine
```

The framework should also compute client-side aggregates where raw event volume
would be too high.

## Devtools

Development mode should expose the causal graph directly:

```text
Action: reservation.submit

Triggered by:
  Button click in ReservationForm

State changes:
  reservation.status: idle -> submitting -> successful

Requests:
  POST /api/reservations: 201 Created, 438 ms

Renders:
  ReservationForm: 2
  ReservationConfirmation: 1

Visible completion:
  612 ms
```

The production model should be the same system, with sampling, redaction, and
aggregation applied.
