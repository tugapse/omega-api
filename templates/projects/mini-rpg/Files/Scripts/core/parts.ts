import { EntityBehaviour, SceneEntity } from "omega-game-engine";

type Kind<T> = abstract new (...args: any[]) => T;

/** What a slot of the inspector was given: the behaviour of that kind on its entity. */
export function part<T extends EntityBehaviour>(slot: SceneEntity | null, kind: Kind<T>): T {
    const found = slot?.getBehaviour(kind);
    if (!found) throw new Error(`An empty slot in the inspector: a ${kind.name} goes there.`);
    return found;
}

/** Every behaviour of a kind under an entity, in the order of the scene tree. */
export function partsIn<T extends EntityBehaviour>(entity: SceneEntity, kind: Kind<T>): T[] {
    return entity.transform.children.flatMap(({ parentEntity: child }) => {
        if (!child) return [];
        const own = child.getBehaviour(kind);
        return own ? [own, ...partsIn(child, kind)] : partsIn(child, kind);
    });
}
