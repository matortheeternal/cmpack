Run `npm test` with Node.js 24 or newer. The suite uses Node's built-in test
runner and V8 coverage, with no extra test dependencies. Each run reports
line, branch, and function coverage for `src/` and `bin/`, including CLI
subprocesses, and enforces minimums of 98%, 98%, and 93% respectively.
The unfinished `publish` command is included in the report but is outside
this suite's scope.

`new.test.js` exercises all four extension types through the CLI, verifies
copied bytes, and checks preservation of existing files and invalid arguments.
`pack.test.js` exercises the API and CLI, extracts actual ZIP archives, and
checks every entry's path and bytes, naming, overwrite options, and failures.

`fixtures/pack/` contains real input files: all four extension types, a nested
asset directory with binary content, unrelated files, metadata missing naming
fields, malformed JSON, missing IDs, and duplicate IDs. Fixtures are read-only
inputs; generated archives and scaffolds use temporary directories removed
after each test. Tests can run from any working directory via the CLI helper.
