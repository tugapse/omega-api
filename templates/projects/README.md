# Project templates

Each folder here is a template offered when a project is created
(`POST /api/projects` with `"template": "<folder>"`; list them with
`GET /api/project-templates`).

```
<id>/
  template.json   { "name", "description", "order", "category", "dimension", "startScene" }
  preview.jpg     optional picture for the New project dialog (480×270; the
                  editor's scene thumbnail of the template's scene)
  Files/          copied into the new project as is (Scenes/, Textures/, ...)
  tests/          optional tests of its scripts; not copied
```

- `category` is `template` (the default: a starting point) or `example` (a
  finished game to take apart).
- `dimension` is the kind of game it starts: `2d`, `3d` (the default) or
  `both`. The New project dialog shows a template under the kinds it fits.
- `startScene` is the virtual path of the scene the project opens and starts
  with; needed when there is more than one.
- Compiled scripts (`Build/scripts.js`) are not part of a template: the editor
  compiles them the first time the project opens.

Every file under `Files/` becomes a project asset. Text files (scenes,
materials, ...) can reference other template files as
`project://<virtual path>`, e.g. `project://Textures/wood-albedo.jpg`.
When the project is created, those references are rewritten to the new
assets' `asset://<id>`, so the copy only points at its own files.

Percent-encode what a URI cannot have (`project://Scenes/Level%201.scene`).
A part of a file may follow the path: `project://Models/Bowler.dae#mesh/0`.

## Making one from an exported game

On a running server, an admin does it in the backoffice (`/api/admin`), without a release. What follows adds it to
this repository, for every server.

In the editor's home page, open the project's menu and choose Export: it
downloads `<name>.omega.zip`. Then, from the root of this repository:

```sh
./import-example.sh ~/Downloads/drift.omega.zip            # templates/projects/<id from the name>/
./import-example.sh ~/Downloads/drift.omega.zip drift --force --order=20
```

The zip can come from any server. The new template is an `example` (another
`--category` changes that), its `dimension` comes from the project's settings,
and the start scene's thumbnail is the preview. The other options are those
below; `--allow-missing` imports a game with references to assets it no longer has.
Commit the new folder, and the example is in the next release.

The script runs `php bin/console app:template:import`, in docker when there is
no local php.

## Making one from a project of this server

Without a zip, straight from the project's id:

```sh
OMEGA_STORAGE=$HOME/omega-storage docker compose run --rm app php bin/console app:template:export <project id> bowling \
  --category=example --description="Ten frames on a physics lane." --dimension=3d
```

The project's id is in the editor's address. The command turns `asset://<id>`
into `project://<path>` and uses the start scene's thumbnail as the preview. It
writes nothing when a file refers to an asset the project no longer has.
`--force` replaces a template's `Files/`; `tests/` and the values of
`template.json` not given as options stay.
