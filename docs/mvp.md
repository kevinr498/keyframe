# MVP Plan

The first Keyframe milestone should prove that a framework-owned causal graph is
useful before attempting a full-stack framework.

## Milestone 1: Go Toolchain Spine

Build the native Go foundation:

- `keyframe manifest`
- `keyframe trace`
- `keyframe js-bridge`
- `keyframe site`
- manifest scanner for components and actions
- page scanner for typed SEO metadata
- native component graph
- native resource scopes
- native trace processor
- trace batch validation
- NDJSON export
- tests for scanner and trace formats

Success criteria:

- A release manifest can be generated from source files.
- A trace batch can be validated and converted to newline-delimited records.
- The CLI can generate browser bootstrap code for a session.
- The CLI can validate SEO frontmatter and emit route/head metadata.
- The native runtime can bind component/state/action/effect/query/resource
  ownership and produce memory/cleanup evidence.

## Milestone 2: Framework Runtime

Build a minimal TypeScript framework runtime with:

- `component(name, render)`
- `state(initial, options?)`
- `action(name, handler)`
- `effect(name, setup)`
- `query(options)`
- `route(path, render)`
- `serverAction(name, handler)`
- `resource(options)`
- direct DOM rendering
- action trace context across async work
- scheduler invalidation hooks
- native mapper operation hooks
- an in-memory trace log

Success criteria:

- A sample reservation form renders.
- Submitting the form creates one action trace.
- The trace includes state changes, resource calls, result status, and render
  counts.
- Secret state records changes without raw values.

## Milestone 3: Compiler Metadata

Add a Vite plugin or Babel transform that injects:

- component source locations
- action source locations
- stable action IDs in DOM nodes
- dev-only readable labels

Success criteria:

- Developers do not manually pass source file names or DOM test IDs.
- Tests can invoke or locate actions by semantic action name.

## Milestone 4: Dev Inspector

Create a local inspector that reads runtime traces and displays:

- action timeline
- state mutations
- resource waterfall
- render counts
- errors
- visible completion time

Success criteria:

- A developer can answer "what happened after this action?" in one screen.

## Milestone 5: Router And Forms

Add first-class route and form primitives:

- `route(path, component, options?)`
- `form({ name, fields })`
- validation results
- form abandonment events
- route transition traces

Success criteria:

- Page views and form funnels require no manual tracking calls.
- Field-level telemetry respects privacy settings.

## Milestone 6: Export Pipeline

Add production-safe telemetry export:

- batching
- compression
- sampling
- privacy filtering
- collector endpoint contract
- S3-compatible object layout

Success criteria:

- Trace batches can be queried from object storage.
- The runtime can be configured to emit aggregate-only records for sensitive
  flows.

## Non-Goals For The MVP

- Competing with React feature-for-feature.
- Server rendering.
- Backend framework integration.
- A polished component library.
- Full OpenTelemetry compatibility.

Those can follow once the core causal model is proven.
