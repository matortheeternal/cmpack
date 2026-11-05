# cmpack

`cmpack` is a CLI tool for creating, packaging, and publishing [Card Magician](https://codeberg.org/mator/card-magician) extensions.

## default command: `pack`

Creates a .cmpkg archive of the specified modules

```sh
# pack a specific module
cmpack game.json
cmpack module.json
cmpack template.json
cmpack exporter.json
cmpack extensions/games/magic/game.json
# packs all modules found in a directory
cmpack
cmpack .
cmpack extensions
cmpack extensions/games
cmpack extensions/games/magic
# pack multiple modules
cmpack extensions/cardparts/magic/M15/Name extensions/cardparts/magic/M15/Art
```

## `new`

Creates a new extension of the specified type in the working directory.

```sh
cmpack new game
cmpack new cardpart
cmpack new template
cmpack new exporter
```

## Registry

Publishing commands use `https://cm-registry.fly.dev` by default. Override it with
`--registry <origin>` or the `CMPACK_REGISTRY` environment variable; the command
option takes precedence. For example, to use a local development registry:

```sh
cmpack request-access --registry http://127.0.0.1:8787
```

## `request-access`

Requests publishing access. The command prompts for a display name, an optional
contact email, and a description of the extensions you intend to publish.

The command can also be used to check the status of your access request. Requests are
approved manually.

```sh
cmpack request-access
```

Review the printed details and answer `yes` to submit. Answer `no` to enter all
fields again. Ending input before confirmation cancels the request.

## `publish`

Builds or accepts an existing `.cmpkg` and submits it for human review.

With no archive argument, the current directory is packaged. Publication supports **one
extension per archive**.

There is a size limit of 300 MiB and 10,000 entries.

```sh
cmpack publish
cmpack publish game-magic-0.1.cmpkg
```

## `version`

Prints the current version of `cmpack`.

```sh
cmpack version
```
