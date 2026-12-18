import { PrefabData, Prefabs, Resources, Scene, SceneEntity } from "omega-game-engine";
import { Vec3 } from "./Vec";

export interface SpawnOptions {
    name?: string;
    position?: Vec3;
    parent?: SceneEntity;
}

/** Puts copies of a prefab in the scene while the game runs. Give it the prefab's address: `asset://<id>`. */
export class Spawner {
    private readonly _prefabs = new Map<string, Promise<PrefabData>>();

    constructor(private readonly _scene: Scene) { }

    async spawn(uri: string, options: SpawnOptions = {}): Promise<SceneEntity> {
        const data = await this.load(uri);
        const { root } = await Prefabs.instantiate(Resources.for().gl!, this._scene, data, {
            name: options.name,
            prefabUri: uri,
            parent: options.parent?.transform,
        });
        if (options.position) root.transform.setLocalPosition(...options.position);
        return root;
    }

    /** Takes an entity and everything under it out of the scene. */
    remove(entity: SceneEntity): void {
        for (const child of [...entity.transform.children]) if (child.parentEntity) this.remove(child.parentEntity);
        this._scene.removeEntity(entity);
    }

    /** Reads the prefab once; later copies start from memory. */
    load(uri: string): Promise<PrefabData> {
        let data = this._prefabs.get(uri);
        if (!data) {
            data = Resources.for().getLoader().loadText(uri).then((text) => JSON.parse(text) as PrefabData);
            this._prefabs.set(uri, data);
        }
        return data;
    }
}
