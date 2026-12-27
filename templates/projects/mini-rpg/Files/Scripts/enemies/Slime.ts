import { ClassMetadata, ClassType, entity, range, SceneEntity, ScriptBehaviour, SpriteRendererBehaviour, tooltip } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Hero } from "../hero/Hero";
import { Pickup } from "../items/Pickup";
import { SlimeBrain } from "../rules/SlimeBrain";
import { Depth } from "../view/Depth";
import { World } from "../world/World";

/**
 * A slime: hops about, chases the hero who comes near and hurts them by
 * touch. Each sword hit knocks it back; with no hit points left it is gone,
 * and leaves the pickup of `drop` where it stood.
 */
export class Slime extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Slime", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "An enemy that chases the hero; the sword beats it.",
    };

    @tooltip("How many hits of the sword it takes.")
    @range(1, 10, 1)
    hitPoints = 2;

    @tooltip("What it leaves behind when beaten: a pickup of the scene with Dropped on.")
    @entity(Pickup) drop: SceneEntity | null = null;

    private _brain = new SlimeBrain();
    private _hp = 2;
    private _home: [number, number] = [0, 0];
    private _push: [number, number] = [0, 0];
    private _flash = 0;
    private _hop = 0;
    private _alive = true;

    get alive(): boolean { return this._alive; }
    get x(): number { return this.parent.transform.worldPosition[0]; }
    get y(): number { return this.parent.transform.worldPosition[1]; }

    protected override onStart(): void {
        this._brain = new SlimeBrain();
        this._hp = this.hitPoints;
        this._alive = true;
        this._home = [this.x, this.y];
        this._hop = Math.random();
        this.parent.show = true;
    }

    /** The sword hit it, swung from (x, y). */
    hit(fromX: number, fromY: number): void {
        if (!this._alive) return;
        this._hp--;
        this._flash = 0.15;
        const dx = this.x - fromX, dy = this.y - fromY, d = Math.hypot(dx, dy) || 1;
        this._push = [(dx / d) * 10, (dy / d) * 10];
        this.need(RpgGame).onSlimeHit.emit({ x: this.x, y: this.y, beaten: this._hp <= 0 });
        if (this._hp <= 0) this.beaten();
    }

    override update(dt: number): void {
        if (!this._alive) return;
        const game = this.need(RpgGame);
        if (game.paused) return;
        const hero = this.find(Hero);
        const intent = this._brain.think({
            toHeroX: hero ? hero.x - this.x : 1e9, toHeroY: hero ? hero.y - this.y : 1e9,
            toHomeX: this._home[0] - this.x, toHomeY: this._home[1] - this.y,
        }, dt);
        // Slimes move in hops: fast in the first half of each, still in the second.
        this._hop = (this._hop + dt * (intent.chasing ? 2.6 : 1.6)) % 1;
        const hopping = this._hop < 0.5;
        const pace = hopping ? intent.speed * 2 : 0;
        const dx = intent.x * pace * dt + this._push[0] * dt, dy = intent.y * pace * dt + this._push[1] * dt;
        this._push = [this._push[0] * Math.exp(-10 * dt), this._push[1] * Math.exp(-10 * dt)];
        const world = this.find(World);
        const box = { x: this.x, y: this.y - 0.25, halfWidth: 0.32, halfHeight: 0.2 };
        const to = world ? world.move(box, dx, dy) : { x: box.x + dx, y: box.y + dy };
        this.parent.transform.setWorldPosition(to.x, to.y + 0.25, 0);
        Depth.place(this.parent);

        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) {
            sprite.frame = hopping ? 0 : 1;
            this._flash = Math.max(0, this._flash - dt);
            // A hit flashes it bright for a moment.
            const glow = this._flash > 0 ? 3 : 1;
            sprite.material.color.set(glow, glow, glow, 1);
        }
        if (hero && Math.hypot(hero.x - this.x, hero.y - 0.2 - this.y) < 0.65) hero.hurt(this.x, this.y);
    }

    private beaten(): void {
        this._alive = false;
        this.parent.show = false;
        this.drop?.getBehaviour(Pickup)?.drop(this.x, this.y - 0.1);
    }
}
