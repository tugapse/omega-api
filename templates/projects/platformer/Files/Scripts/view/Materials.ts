import { ColorMaterial, RendererBehaviour, SceneEntity } from "omega-game-engine";
import { Vec3 } from "../core/Vec";

/** The materials of a model, by the names they have in its file. */
export class Materials {
    private readonly _byName = new Map<string, ColorMaterial[]>();

    constructor(entities: readonly SceneEntity[]) {
        for (const entity of entities) {
            const renderer = entity.behaviours.find((b): b is RendererBehaviour => b instanceof RendererBehaviour);
            const material = renderer?.shader?.material;
            if (!material) continue;
            this._byName.set(material.name, [...(this._byName.get(material.name) ?? []), material]);
        }
    }

    tint(name: string, [r, g, b]: Vec3): void {
        for (const material of this._byName.get(name) ?? []) Object.assign(material.color, { r, g, b });
    }
}
