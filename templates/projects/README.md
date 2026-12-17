# Project templates

Each folder here is a template offered when a project is created
(`POST /api/projects` with `"template": "<folder>"`; list them with
`GET /api/project-templates`).

```
<id>/
  template.json   { "name", "description", "order", "category", "startScene" }
  preview.jpg     optional picture for the New project dialog (480×270; the
                  editor's scene thumbnail of the template's scene)
  Files/          copied into the new project as is (Scenes/, Textures/, ...)
  tests/          optional tests of its scripts; not copied
```

- `category` is `template` (the default: a starting point) or `example` (a
  finished game to take apart).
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

## Making one from a project

Build it in the editor, then write it here:

```sh
OMEGA_STORAGE=$HOME/omega-storage docker compose run --rm app php bin/console app:template:export <project id> bowling \
  --category=example --description="Ten frames on a physics lane."
```

The project's id is in the editor's address. The command turns `asset://<id>`
into `project://<path>` and uses the start scene's thumbnail as the preview. It
writes nothing when a file refers to an asset the project no longer has.
`--force` replaces a template's `Files/`; `tests/` and the values of
`template.json` not given as options stay.
