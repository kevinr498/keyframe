# Open Source Model

Keyframe is open source end to end.

The repository should include the framework runtime, Go toolchain, JavaScript
bridge, Cloudflare deployment runtime, telemetry contracts, storage adapters,
examples, tests, and local development tools. A hosted product can still exist,
but it should run the same public code instead of depending on a private fork.

## What Stays Public

- Go compiler and CLI
- application manifest format
- trace ingestion and normalization
- browser JavaScript bridge
- Cloudflare Worker runtime
- Durable Object session coordinator
- Queue, R2, D1, and Analytics Engine adapters
- local inspector protocol
- self-hosting documentation
- hosted-service deployment templates

## Hosted Service

Keyframe Cloud can be a managed deployment of the open-source system:

- managed Cloudflare resources
- hosted dashboards
- team access controls
- retention configuration
- issue grouping
- AI-assisted explanations
- production journey validation

The service should win by being easier to run, not by hiding the framework.

