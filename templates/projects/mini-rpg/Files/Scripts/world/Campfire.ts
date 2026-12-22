import { ClassMetadata, ClassType, PointLight, SceneEntity, SpriteRendererBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Depth } from "../view/Depth";
import { World } from "./World";

/**
 * A campfire: its flames dance through the sprite's frames, and the light
 * under it (a point light that casts 2D shadows) flickers with them. Nobody
 * walks through it.
 */
export class Campfire extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Campfire", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "Animated flames and a flickering light that casts 2D shadows.",
    };

    /** Frames a second of the flames. */
    fps = 8;
    /** How much the light's strength and reach waver: 0 is steady. */
    flicker = 0.12;

    private _time = 0;
    private _light: PointLight | null = null;
    private _color: [number, number, number] = [1, 1, 1];
    private _range = 0;

    constructor() {
        super("Campfire");
    }

    protected override onStart(): void {
        this._light = this.family().find((e: SceneEntity): e is PointLight => e instanceof PointLight) ?? null;
        if (this._light) {
            const c = this._light.color;
            this._color = [c.r, c.g, c.b];
            this._range = this._light.range;
        }
        const p = this.parent.transform.worldPosition;
        this.need(World).block(p[0], p[1], true);
        Depth.place(this.parent);
    }

    protected override onStop(): void {
        const p = this.parent.transform.worldPosition;
        this.find(World)?.block(p[0], p[1], false);
        // Back as it was made, for the editor.
        if (this._light) {
            this._light.color.set(...this._color, 1);
            this._light.range = this._range;
        }
    }

    protected override onUpdate(dt: number): void {
        this._time += dt;
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.frame = Math.floor(this._time * this.fps) % Math.max(1, sprite.frameCount);
        if (!this._light) return;
        // Two waves out of step read as a fire, not a pulse.
        const wave = Math.sin(this._time * 9.1) * 0.6 + Math.sin(this._time * 23.7 + 1.3) * 0.4;
        const k = 1 + wave * this.flicker;
        this._light.color.set(this._color[0] * k, this._color[1] * k, this._color[2] * k, 1);
        this._light.range = this._range * (1 + wave * this.flicker * 0.3);
    }
}
