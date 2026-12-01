# Project templates

Each folder here is a template offered when a project is created
(`POST /api/projects` with `"template": "<folder>"`; list them with
`GET /api/project-templates`).

```
<id>/
  template.json   { "name", "description", "order" }
  preview.jpg     optional picture for the New project dialog (480×270; the
                  editor's scene thumbnail of the template's scene)
  Files/          copied into the new project as is (Scenes/, Textures/, ...)
```

Every file under `Files/` becomes a project asset. Text files (scenes,
materials, ...) can reference other template files as
`project://<virtual path>`, e.g. `project://Textures/wood-albedo.jpg`.
When the project is created, those references are rewritten to the new
assets' `asset://<id>`, so the copy only points at its own files.
