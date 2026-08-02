# Keyframe

Keyframe is a TypeScript application framework where every component, user
action, state transition, request, and render is observable by construction.

Instead of adding analytics, RUM, tracing, and testing hooks after an app is
built, Keyframe makes observability part of the application runtime itself. The
framework owns the semantic primitives developers use to build apps, so it can
produce a causal graph of what happened without scattered manual tracking calls.

The project is open source end to end. TypeScript is the framework surface. In
controlled runtimes, a native V8 mapper binds that TypeScript runtime directly to
a Go application-intelligence runtime. In ordinary browsers, the framework keeps
the same semantic graph and uses a compatible browser transport.

## Core Idea

Modern apps often emit disconnected signals:

```text
button clicked
API failed
route changed
component rendered slowly
error occurred
```

Keyframe is designed to understand the chain:

```text
user intent
-> action
-> state mutation
-> resource request
-> server endpoint
-> new state
-> render
-> visible outcome
```

That model lets the framework answer questions such as:

- What happened after the user clicked Reserve?
- Which state change caused this component to rerender repeatedly?
- How much observable memory footprint belongs to this component?
- What was this component's state at a specific point in time?
- Which backend request blocked the visible UI outcome?
- Which release introduced an abandonment or latency regression?

## Example

```tsx
import { action, component, resource, state } from "@keyframe/app";

export const ReservationForm = component("ReservationForm", () => {
  const email = state("", {
    name: "reservation.email",
    privacy: "secret",
  });

  const zip = state("", {
    name: "reservation.zip",
  });

  const reservation = resource({
    name: "reservation.create",
    request: () => {
      return fetch("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          email: email.value,
          zip: zip.value,
        }),
      });
    },
  });

  const submit = action("reservation.submit", async () => {
    await reservation.run();
  });

  return (
    <form onSubmit={submit}>
      <input bind={email} label="Email address" />
      <input bind={zip} label="ZIP code" />
      <button type="submit">Reserve for $35</button>
    </form>
  );
});
```

The runtime can derive a compact trace:

```json
{
  "type": "action_trace",
  "action": "reservation.submit",
  "component": "ReservationForm",
  "route": "/reserve",
  "duration_ms": 642,
  "result": "success",
  "effects": {
    "state_updates": 2,
    "requests": 1,
    "renders": 3
  }
}
```

## Native Primitives

- `component`: stable component identity, mount/render timing, hydration,
  visibility, errors, state snapshots, and memory estimates.
- `state`: named reactive state with privacy controls and dependency tracking.
- `action`: semantic user intent that creates a causal trace boundary.
- `resource`: API calls, caching, retry, loading state, cancellation, and caller
  attribution.
- `route`: page transitions, loaders, redirects, abandonment, and navigation
  paths.
- `form`: field validation, time per field, submission results, and privacy-safe
  abandonment analysis.
- `endpoint`: server handlers that can continue traces from browser actions into
  backend work.

## TypeScript-First Architecture

Keyframe should feel closer to Angular than React at the application level:
structured primitives, typed metadata, owned runtime services, and a first-class
observability graph.

```text
TypeScript / V8
-> components, actions, state, resources, forms, routes
-> browser runtime and Cloudflare Worker entrypoints
-> typed SEO/page definitions

Native Go beside V8
-> component graph and resource scopes
-> state history and causal traces
-> memory ownership analysis
-> batching, export, and policies

Go
-> optional CLI acceleration
-> source scanning
-> manifest and trace utilities
-> offline analysis
```

## Architecture Direction

The fastest credible path is not to start with a complete React replacement.
Keyframe should begin as a small compiler-assisted runtime:

1. Use JSX for familiarity.
2. Build around fine-grained reactive signals.
3. Own semantic primitives such as actions, state, resources, forms, and routes.
4. Compile observability metadata into those primitives.
5. Produce static HTML by default for excellent SEO.
6. Render directly to the DOM only for interactive islands.
7. Add server endpoints once the browser runtime is stable.

See [docs/architecture.md](docs/architecture.md) for the framework shape,
[docs/mvp.md](docs/mvp.md) for a practical first build, and
[docs/open-source-model.md](docs/open-source-model.md) for the public product
model. See [docs/framework-product.md](docs/framework-product.md) for the
canonical product-layer architecture.

## Current Scaffold

```text
cmd/keyframe
  Go CLI for manifests, trace normalization, and JS bootstrap generation

internal/manifest
  Go source scanner for component/action release manifests

internal/trace
  Go trace batch validation and NDJSON encoding

internal/jsbridge
  Go-generated JavaScript bootstrap for the browser runtime

internal/site
  Go page scanner, typed SEO metadata, head rendering, and sitemap data

internal/native
  Go-owned observability runtime, V8 mapper contracts, component scopes

packages/core
  TypeScript framework core, native mapper hooks, SEO helpers

packages/cloudflare
  Cloudflare Worker, admin portal, Queue, R2, Analytics Engine, D1, and Durable Object runtime
```

Useful commands:

```bash
go test ./...
go run ./cmd/keyframe manifest -project demo -release dev -source .
go run ./cmd/keyframe site -source examples/site/pages -base https://example.com
go run ./cmd/keyframe js-bridge -session local-dev
```
