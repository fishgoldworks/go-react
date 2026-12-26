# Contributing to Go React

Start with the [README](README.md) and [API reference](docs/API.md). Keep changes to component behaviour, examples and regression tests together.

## Setup

Install the package manager pinned in package.json through Corepack, then run
`corepack yarn install --immutable`. Use Node 22 or 24 for the maintained development
and CI workflow. The runtime peer range and Babel syntax targets are separate contracts.

## Commands and ownership

`npm run verify` builds the complete distribution, checks generated documentation,
runs source coverage, tests build recovery, exercises built artifacts and installs
a real npm tarball in a temporary consumer. `npm run verify:all` uses the same
archive for the React version matrix and the browser tests, then runs targeted
mutation checks. Both commands remove their temporary archive on completion.

Run `npm run pack:package` to keep an archive and its SHA-256 file under `.artifacts/`.
Use `npm run pack:package -- --destination <directory>` to choose another destination.
To verify an existing archive, pass `-- --tarball <file.tgz>` to either verification
command. A missing file fails the check. The checkout is private and rejects root
packing and publication. The generator in `scripts/package-layout.mjs` owns the consumer
manifest. Keep the existing `dist/` entry paths and named exports compatible. The root ESM default must be identical to the CommonJS API object. Test named exports separately from the ESM `default` key.

For a focused source check, use `npm test -- --runTestsByPath test/<suite>.test.js`.
For the same public check against built output, use
`node scripts/test.mjs dist --runTestsByPath test/<suite>.test.js` after building.
`test:artifacts` combines those public tests with Node loader, identity, pure server
subpath and explicit client-boundary checks. The source-only suite stays in
`test/source/`; public suites must import the public package name.

## Documentation

1. Edit `scripts/README.template.md` for common tasks and installation. Edit `scripts/API.template.md` for public contracts, examples and summary metadata. The generator reads named exports from `src/named.js` and versions from `package.json`.
2. Run `npm run docs` to regenerate [README.md](README.md) and [docs/API.md](docs/API.md). Commit both generated files with their templates.
3. Run `npm run test:docs` for freshness, links, signatures, checked example imports and the shared README layout. The public test suite executes examples against source, distribution and installed packages.
4. Run `npm run coverage` before changing either badge. Jest checks statements, branches, functions and lines for the implementation. The barrel is verified through the export inventory. Documentation coverage requires reference entries for all named exports and documented attached APIs.

## Build and package checks

The build assembles the consumer files in a unique sibling staging directory before replacing `package/`. Fresh-process CJS and
ESM smoke checks run before replacement. A failed compilation or format check
keeps the previous package and failed replacement restores it. If restoration also fails,
the error names the retained backup. Build tests inject these failures in temporary
copies and compare successful rebuilds for reproducibility.

The npm allowlist includes runtime, source maps, their authored sources, and consumer
documentation. It excludes tests, benchmarks, scripts and maintainer guides.
The package check verifies the complete inventory and every export/map source,
then installs into a temporary consumer with Yarn using the existing lock resolutions
and cache, with networking disabled. It first runs import/SSR smoke tests with only
runtime dependencies and React/React DOM, then installs test tooling and runs every
public suite against the installed package. It never links checkout dependencies.

## Additional checks and limits

`test:react-matrix` installs a new packed consumer for each configured React major,
runs the same public suite, verifies expected renderer diagnostics and bundles a
browser entry with esbuild. The detached matrix may need registry access.

Run `corepack yarn playwright install chromium firefox webkit` before the full verification command. On Linux CI, include `--with-deps` for Playwright's system dependencies.

After building, `npm run test:browser` installs a local archive in separate React 18 and 19 consumers, then mounts and hydrates the fixtures in all three engines. It checks DOM forwarding, subscriptions, errors, persistence, refs, host objects and missing globals. It serves fixtures from memory. Framework integration, including a complete Next.js application, remains outside this suite.

`test:mutations` deliberately introduces selected traversal, prop, resource and ref
errors in temporary source copies and requires failing assertions, then restores
the copy and reruns its suite. These finite controls do not measure exhaustive
mutation coverage. Source coverage thresholds are owned by jest.config.cjs.

The retained suites cover iterator protocol/cleanup, raw element identity, controller
ownership/rollback, callback and subscription snapshots, prop precedence, ref cleanup,
error recovery and persistence key isolation. Their finite generated oracles and
controlled promise schedules do not claim all callback behavior, cyclic/infinite
child graphs or asynchronous interleavings. Equality internals belong to go-equality;
this library retains its existing dependency contract and tests its own call sites.

## Benchmarks and temporary output

Run `npm run build` before `npm run benchmark`. The runner compares the
workloads in [cases.js](benchmarks/cases.js) against a [fixed fixture](benchmarks/baseline-0.3.2/README.md).
Both use the installed React, go-fns and go-equality. The runner compares results
before timing and alternates the targets each round. Run without other heavy work.

Use `--rounds`, `--sample-ms` or `--filter` to select measurements. Pass `--baseline`
to supply another checkout and use a temporary path for `--output`. Timings describe
these workloads only.

Build/test fixtures and package archives use unique OS temporary directories and
are removed on completion. Coverage reports are retained under the printed temporary
path. Keep ad hoc logs outside the checkout. Use the ignored `.artifacts/` directory or an external destination for archives.

## Retained tooling differences

The offline consumer test reuses the Yarn 4 lockfile and cache without access to the
network. Corepack selects Yarn 4.6.0 in both the checkout and each temporary
consumer so that their cache keys and lockfile formats agree. Setup and CI use
`corepack yarn install --immutable`. The online React matrix starts without a
checkout lockfile. Applications can use either npm or Yarn. Jest, jsdom and Testing Library preserve
the established JSX and React lifecycle coverage; Node's test runner covers tooling
and loaders. Babel supplies the shared CommonJS graph and ESM facades without a
platform binary; esbuild remains for the browser bundle probe. Native ESM scripts use
.mjs and Node loader tests use .cjs deliberately. No standalone UMD/minified bundle
or TypeScript declarations are promised, so no minifier, TypeScript dependency or
empty test:types command is added.

The public npm name currently belongs to another project. Use a [local archive](README.md#installation) for integration testing.
