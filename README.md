# cmpack

A CLI for creating, packaging, and publishing [Card Magician](https://codeberg.org/mator/card-magician) extensions.

## `pack` (default command)

Creates one `.cmpkg` per extension, discovering extensions recursively.
`--output` selects an output directory (default: current directory).
Existing archives are reused; use `--force` to rebuild changed sources.

```sh
cmpack                          # pack the current directory
cmpack game.json                # pack one extension
cmpack pack extensions -o packages
```

### Bundling

Use `--bundle` to create one combined archive. Here, `--output` is an archive
basename. Bundles cannot be published to the registry.

```sh
cmpack pack extensions --bundle -o all-extensions
# creates all-extensions.cmpkg
```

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
