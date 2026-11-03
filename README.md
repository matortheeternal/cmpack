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

## `publish`

Builds and submits a `.cmpkg`.

```sh
cmpack publish
cmpack publish cardparts-magic-M15-Name-0.1.cmpkg
```

## `version`

Prints the current version of `cmpack`.

```sh
cmpack version
```
