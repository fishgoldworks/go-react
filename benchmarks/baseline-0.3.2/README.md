# Benchmark fixture for Go React 0.3.2

This fixture keeps the component implementations from the 0.3.2 development build.
The two modules that call `result` use the installed `go-fns` package so the
benchmark can run without a private dependency. The source maps include the
corresponding source code.

Run `npm run build` and then `npm run benchmark` from the repository root.
The runner compares each workload's output before collecting timings.
It reads the version from `package-manifest.json` to avoid duplicate package
discovery by Jest. The consumer package excludes this fixture.
