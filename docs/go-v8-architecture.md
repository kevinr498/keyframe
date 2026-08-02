# Native Go And V8 Architecture

Keyframe should use TypeScript for application code and a native Go runtime for
application intelligence where the host controls V8. It should not require WASM.

TypeScript is the right language for the application framework surface:
components, state, actions, resources, forms, routes, SEO metadata, and browser
compatibility. Go owns the observability state machine in native runtimes:
component graph, resource scopes, trace processing, memory ownership analysis,
sampling, policies, compression, and export.

## Runtime Split

```text
TypeScript / JavaScript
  application framework
  semantic hooks
  JSX integration
  DOM rendering
  Cloudflare Worker entrypoints
  V8 isolate execution

Native Go beside V8
  V8 binding mapper contract
  component graph
  resource scopes
  trace processor
  memory analyzer
  OpenTelemetry exporter
  local diagnostic rules

Go tooling
  CLI helpers, manifests, trace utilities, static page metadata
```

## Direct V8 Interop

There are two useful forms of Go plus V8 interop:

- Embed V8 in Go for local tooling, tests, and server-side execution.

Embedding V8 from Go is useful for controlled runtimes and local development
hosts. Ordinary browser pages cannot load arbitrary native Go into the renderer
process, so those environments use the browser transport rather than the direct
native mapper.

## Performance Position

TypeScript makes Keyframe native to the platform where the app runs. Go makes
Keyframe fast where offline throughput matters:

- scanning source files
- generating manifests
- normalizing telemetry batches
- writing compact archives
- grouping issues
- serving local inspector data
- running synthetic flow planners

The browser runtime should stay tiny and allocation-conscious. Its job is to
capture semantic events and flush compact batches, not to do heavy analysis.

## Package Direction

```text
cmd/keyframe
  CLI entrypoint

internal/manifest
  release manifests, component/action/source metadata

internal/trace
  event model, batch validation, NDJSON encoding

internal/jsbridge
  JavaScript bootstrap generation and optional V8 host boundary

packages/core
  small JavaScript bridge exposed to apps, including typed page and SEO helpers

packages/cloudflare
  Worker and Durable Object runtime
```
