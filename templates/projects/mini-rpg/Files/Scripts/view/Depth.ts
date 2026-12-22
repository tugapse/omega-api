import { SceneEntity, SpriteRendererBehaviour } from "omega-game-engine";

/**
 * Seen from above, what is lower on the screen is nearer: it is drawn over
 * what is higher up. Sprites in the same sorting layer sort by `orderInLayer`.
 */
export class Depth {
    static order(y: number, lift = 0): number {
        return Math.round(4000 - y * 32) + lift;
    }

    /** Puts an entity's sprite at the depth of its feet. */
    static place(entity: SceneEntity, lift = 0): void {
        const sprite = entity.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.orderInLayer = Depth.order(entity.transform.worldPosition[1] - 0.5, lift);
    }
}
