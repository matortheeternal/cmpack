Run `npm test` with Node.js 24 or newer. The suite uses Node's built-in test
runner and V8 coverage, with no extra test dependencies. Each run reports
line, branch, and function coverage for `src/` and `bin/`, including CLI
subprocesses, and enforces minimums of 98%, 98%, and 93% respectively.

`new.test.js` exercises all four extension types through the CLI, verifies
copied bytes, and checks preservation of existing files and invalid arguments.
`pack.test.js` exercises the API and CLI, extracts actual ZIP archives, and
checks every entry's path and bytes, naming, overwrite options, and failures.
It also builds extensions with sources, dependencies, and dotfiles in temporary
folders to cover default exclusions, `files` includes, invalid `files` values,
unmatched-entry warnings, and `--dry-run` listings.

`fixtures/pack/` contains real input files: all four extension types, a nested
asset directory with binary content, unrelated files, metadata missing naming
fields, malformed JSON, missing IDs, and duplicate IDs. Fixtures are read-only
inputs; generated archives and scaffolds use temporary directories removed
after each test. Tests can run from any working directory via the CLI helper.

`registry.test.js` verifies the RFC 9421 profile, exact body digests, key reuse and
permissions, field-by-field prompts, cancellation, manifest extraction, error
messages, and safe upload retries. `cliRegistry.test.js` runs real CLI subprocesses
against a signature-verifying HTTP fixture, including automatic packaging.

`npm run test:registry` separately runs `registry.integration.js` against an actual
cm-registry checkout selected by `CM_REGISTRY_SOURCE` (default `../cm-registry`).
It uses temporary storage and the real endpoint handlers to exercise approval,
private upload/review/publication, integrity, ownership, and credential revocation.

`publishIndividually.test.js` verifies separate submissions, immutable-version
skips, retry identity reuse, preflight validation, and stopping on quota errors.
Individual packaging tests cover archive reuse, forced rebuilds, filename
collisions, and excluding the output archive from its own package. The registry
integration test also submits all four extension types through the bulk API.
