# Historical performance measurements — Go React 0.3.3

Measured for the 2026-09-22 performance update. The numbers below are historical, not measurements of the current checkout.

## Scope

Performance-only changes from the uploaded 0.3.2 release. All 26 public exports and
their existing behavior are retained. No dependencies, lockfile entries, vendored
code or go-equality implementation/calls were replaced. Existing tests are retained.

This report describes measured library operations, not application-wide speedups,
browser frame rates, network savings or a quantified reduction in peak heap use.

## Measurements

| Fixture | 0.3.2 (µs/op) | 0.3.3 (µs/op) | Speed ratio | Less time |
| --- | ---: | ---: | ---: | ---: |
| `search/type/flat-512` | 21.989 | 11.593 | 1.90× | 47.3% |
| `search/predicate/flat-512` | 21.997 | 13.879 | 1.58× | 36.9% |
| `search/props/flat-512` | 27.967 | 19.005 | 1.47× | 32.0% |
| `search/first/first-slot` | 1.371 | 0.130 | 10.56× | 90.5% |
| `search/first/last-slot` | 19.483 | 10.930 | 1.78× | 43.9% |
| `search/type/deep-24` | 26.966 | 17.454 | 1.54× | 35.3% |
| `search/type/generator-512` | 34.535 | 25.022 | 1.38× | 27.5% |
| `enhancer/format-children-64` | 24.049 | 22.739 | 1.06× | 5.5% |
| `enhancer/format-wide-children-64` | 343.843 | 288.165 | 1.19× | 16.2% |
| `injector/ssr-policy-32` | 9.125 | 8.366 | 1.09× | 8.3% |
| `enhancer/ssr-children-64` | 75.197 | 68.539 | 1.10× | 8.9% |
| `container/render-host` | 2.191 | 1.877 | 1.17× | 14.3% |
| `container/render-with-lifecycle` | 3.748 | 3.766 | 1.00× | -0.5% |
| `control/injector-boolean-ssr` | 7.171 | 7.285 | 0.98× | -1.6% |
| `control/factory-ssr` | 8.914 | 9.010 | 0.99× | -1.1% |
| `control/dom-props` | 0.927 | 0.939 | 0.99× | -1.3% |
| `control/prop-values-512` | 8.666 | 8.609 | 1.01× | 0.7% |


Speed ratio is baseline elapsed time divided by candidate elapsed time (higher is
better). Less time is `1 - candidate / baseline`; negative values mean slower.
The early first-match fixture saves approximately 1.241 microseconds per call,
not an order-of-magnitude improvement to an entire application.

The lifecycle-enabled Container and unchanged controls are reported alongside the
optimized paths. Small fluctuations, especially those comparable with unchanged
controls, are not evidence of a universal improvement. Full-scan search gains were
consistent across all three final runs. These are descriptive measurements, not
statistical significance tests or guarantees on other runtimes.

### Method

- Node v22.16.0; installed React/React DOM 19.2.8; linux/x64; CPU reported as AMD EPYC 9V74 80-Core Processor.
- `NODE_ENV=production` is selected before loading either version or React.
- Three independent process runs, each with seven alternating baseline/candidate
  pairs per fixture. The table uses the pooled median of 21 samples per version.
- Both versions share the same runtime dependency instances. Fixed fixtures are
  created before timing. Output equivalence is asserted before measurements;
  results are consumed, not discarded. Warmup runs precede calibrated batches.
- Each pair uses the same iteration count, calibrated toward a 60 ms baseline
  sample. Sample duration naturally differs with speed. The table records the original pooled medians; transient raw outputs are no longer maintained.
- `search/*` fixtures use 512 supplied elements, except the deliberately tiny
  first-slot case; deep mode adds 24 wrapper levels. Generator search creates a
  fresh generator per call. Equality-dependent matching uses the real dependency.
- `enhancer/format-*` measure the internal formatting stage over 64 children;
  wide children have 32 ordinary props plus their index. They are diagnostics,
  not standalone public APIs. `*/ssr-*` use actual React renderToStaticMarkup.
- Container measurements call its public render method on an instance. They do
  not include mounting, DOM layout or painting. No React hook dispatcher is mocked
  for these benchmarks. Production Profiler timings are not being claimed.
- Earlier rejected experiments do not contribute to this table.

## Retained changes

### Structural searches

All five search helpers now call one private visitor traversal rather than consume
a yielding generator. This removes per-element generator suspend/resume and its
consumer machinery, without adding an eager flattening pass. Each search still owns
an iterative stack, captures iterator methods once, preserves their receiver,
honours native/custom array iterators, and validates iterator/step objects.

First matches remain lazy. Predicate/traversal failures retain precedence over
cleanup failures; all unfinished acquired iterators are still offered cleanup.
Reentrant searches have separate stacks. Raw keys, duplicates, encounter indices,
getter evaluation timing and deep-mode boundaries are unchanged.

### Injector policy merging

Dictionary override policies build defaults in one fresh result, retain forced
key/value pairs, merge caller props, then append forced values. The two temporary
partition dictionaries and their enumeration passes are removed. The operation is
kept in a private helper to avoid enlarging the component's ordinary render path.
Mapped getter order is preserved before caller props are read. Undefined, null,
property order, null-prototype dictionaries and safe __proto__ handling are retained.
The ordinary merge implementation itself is unchanged.

### Enhancer children

The child-prop merger already returns a fresh result when it merges sources, so the
formatter no longer spreads that result into another new object. It still takes a
snapshot when dynamic option getters leave the original props as the only source.
Every enhanced element is still cloned as before; keys and editable state retain
their existing behavior. No props-equality guess is used to skip work or callbacks.

### Container

When the fresh merged root props have no private lifecycle fields, Container skips
a second whole-object copy. When such fields are present it uses the existing
object-rest removal path. Custom component roots and Fragment behavior are unchanged.
A trial that deleted several keys in-place was rejected after slowing the
lifecycle-enabled fixture; that experiment is not part of the accepted comparison.

## Code size

The total shipped runtime JavaScript (all `.cjs` and `.mjs`, excluding source maps)
changed from **150,737 bytes to 152,471 bytes**
(1.2% larger, a 1,734-byte increase). This is a file-size sum, not a browser-bundle
or tree-shaking measurement; documentation/package archive size is a different metric.

## Historical correctness checks

48 new public guardrail cases pass against both the unmodified 0.3.2 source and this
candidate. They pin getter sequencing, custom iterators, mutation visibility,
reentrant calls, cleanup/error precedence, prop order, keys and source ownership.
Five selected deliberate mutations are detected by assertion/test failures; the
restored suite passes. This is not comprehensive mutation-testing coverage.

Current reproduction commands are in [the testing guide](../CONTRIBUTING.md#benchmarks-and-temporary-output). Run `npm run build` followed by `npm run benchmark`; send any `--output` file to a temporary location.

The current [benchmark fixture](../benchmarks/baseline-0.3.2/README.md) uses
the 0.3.2 component implementations with the installed `go-fns` helper in place
of a private dependency. The measurements above reflect the original environment.
Supply a different baseline with `--baseline /path/to/repo`.
Benchmarks and reference fixtures are intentionally excluded from the npm package.
Run comparisons without other heavy work; timings will vary across machines.

## Deliberately not optimized

No cross-render memoization of caller-owned data; no caching mutable filter keys;
no bypassing custom iterators with array-index loops; no reordering source callbacks;
no equality shortcut; no skipping renders based on assumed service immutability.
The two-phase getElementPropValues behavior and filter positional semantics stay
untouched. Persistence, error recovery, controller ownership, refs and events are
not refactored in this performance patch.

## Limits and references

Only the supplied Node/React runtime was measured. Actual React 18 execution,
real-browser rendering/bundling, full Next.js apps, fresh registry installation,
TypeScript consumers and heap-allocation profiling were not performed. Prior
compatibility branches are covered by tests, not by claiming unexecuted environments.

Primary references consulted for measurement/protocol boundaries:
[React Profiler](https://react.dev/reference/react/Profiler) and
[ECMAScript iterator operations](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-getiteratorfrommethod).
No speedup numbers above are taken from those references; they are local measurements.
