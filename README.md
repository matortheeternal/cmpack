# cmpack

A CLI for creating, packaging, and publishing [Card Magician](https://codeberg.org/mator/card-magician) extensions.

To install, use:
```
npm i -g cmpack
```

## `pack` (default command)

Creates one `.cmpkg` per extension, discovering extensions recursively.
`--output` selects an output directory (default: current directory).
Existing archives are reused; use `--force` to rebuild changed sources.

```sh
cmpack                          # pack the current directory
cmpack game.json                # pack one extension
cmpack pack extensions -o packages
```

### Choosing files

By default every file in the extension's folder is packaged. To package only
built output, list it in the metadata file's `files` array. Entries are paths
or globs relative to the extension folder; a folder includes everything inside it.

```json
{
  "id": "magic",
  "version": "0.2.0",
  "files": ["main.js", "main.css", "hljsMtg.css", "assets/"]
}
```

The metadata file is always included. `node_modules`, dotfiles and dot-folders,
and `.cmpkg` archives are always excluded, even when `files` lists them. An
entry that matches nothing prints a warning.

Use `--dry-run` to list each archive's files and sizes without writing anything:

```sh
cmpack --dry-run
```

### Bundling

Use `--bundle` to create one combined archive. Here, `--output` is an archive
basename. Bundles cannot be published to the registry.

```sh
cmpack pack extensions --bundle -o all-extensions
# creates all-extensions.cmpkg
```

## `diff`

Reports which extensions changed in git history since a baseline ref, along with
their commits and any uncommitted working-tree changes. Defaults to the current
directory and the latest reachable git tag.

```sh
cmpack diff                              # changes since latest git tag
cmpack diff extensions --since v0.4.0    # changes since a tag, branch, or commit
cmpack diff --check                      # also compare versions against the registry
cmpack diff --check https://cm-registry.fly.dev
cmpack diff --json                       # machine-readable JSON output
```

Use `--include-merges` to include merge commits (excluded by default).

## `new`

Creates an extension in the current directory.

```sh
cmpack new game
cmpack new cardpart
cmpack new template
cmpack new exporter
```

## `request-access`

Requests publishing access or checks your existing request's status.
Follow the prompts and confirm to submit; approval is manual.

```sh
cmpack request-access
```

## `publish`

Packages extensions or accepts an existing `.cmpkg` and submits for review.
With no argument, uses the current directory. Each archive must contain one
extension, at most 300 MiB and 10,000 entries.

```sh
cmpack publish
cmpack publish game-magic-0.1.1.cmpkg
cmpack publish extensions -o packages  # bulk submit, one archive per extension
```

Bulk submissions reuse archives and skip released versions. Rerun after a failure
to resume. Use `--force` to rebuild changed sources; released versions require a
version bump. Submissions remain private until approved.

## Registry

Defaults to `https://cm-registry.fly.dev`. Override with `--registry <origin>`
or `CMPACK_REGISTRY`; the command option takes precedence.

## `version`

```sh
cmpack version
```
