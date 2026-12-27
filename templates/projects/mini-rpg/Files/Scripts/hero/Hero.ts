import { ClassMetadata, ClassType, entity, header, Input, range, SceneEntity, ScriptBehaviour, SpriteRendererBehaviour, tooltip, unit } from "omega-game-engine";
import { Slime } from "../enemies/Slime";
import { RpgGame } from "../game/RpgGame";
import { Pickup } from "../items/Pickup";
import { Interactable } from "../npc/Interactable";
import { Facing, FACING_STEP, Facings } from "../rules/Facing";
import { Depth } from "../view/Depth";
import { World } from "../world/World";

/**
 * The hero: walks through the World, swings a sword at slimes, talks to people
 * and uses things in front of them, picks up what they walk over, and blinks
 * for a moment after a hit. Its sprite is a character sheet (3 columns:
 * stand, left foot, right foot; a row per facing: down, up, left, right).
 * The controls are the project's Input actions (Window ▸ Input): "move",
 * "attack" and "use".
 */
export class Hero extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Hero", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "The player: walks, swings a sword, talks and picks things up.",
    };

    @header("Walking")
    @tooltip("In tiles a second.")
    @range(1, 8)
    speed = 3.6;

    @header("Sword")
    @tooltip("How far in front of the hero it reaches, in tiles.")
    @range(0.5, 3)
    swordReach = 1.1;

    @tooltip("The time between two swings.")
    @unit("s")
    swingTime = 0.35;

    @tooltip("The picture of the swing. It is hidden until the hero uses the sword.")
    @entity(SpriteRendererBehaviour) slash: SceneEntity | null = null;

    private _facing = Facing.Down;
    private _walked = 0;
    private _swing = 0;
    private _cooldown = 0;
    private _push: [number, number] = [0, 0];
    private _start: [number, number] = [0, 0];
    /** The feet: what collides with walls, under the middle of the sprite. */
    private readonly _feet = { halfWidth: 0.28, halfHeight: 0.18, below: 0.3 };

    get x(): number { return this.parent.transform.worldPosition[0]; }
    get y(): number { return this.parent.transform.worldPosition[1]; }
    get facing(): Facing { return this._facing; }

    protected override onStart(): void {
        this._start = [this.x, this.y];
        const slash = this.slash;
        if (!slash) return;
        slash.show = false;
        // A hidden sprite is not drawn, so it would load its picture only at the first swing.
        slash.getBehaviour(SpriteRendererBehaviour)?.sync();
    }

    override update(dt: number): void {
        const game = this.need(RpgGame);
        if (game.paused) {
            if (Input.isActionPressed("use") || Input.isActionPressed("attack")) game.dialogue.next();
            this.animate(false);
            return;
        }
        this._cooldown = Math.max(0, this._cooldown - dt);
        const [ix, iy] = this.steps();
        this._facing = Facings.of(ix, iy, this._facing);
        const length = Math.hypot(ix, iy) || 1;
        let dx = (ix / length) * this.speed * dt, dy = (iy / length) * this.speed * dt;
        // A hit pushes the hero back for a moment.
        dx += this._push[0] * dt; dy += this._push[1] * dt;
        this._push = [this._push[0] * Math.exp(-12 * dt), this._push[1] * Math.exp(-12 * dt)];
        this.walk(dx, dy);
        this.animate(ix !== 0 || iy !== 0);
        this.blink(game);

        if (Input.isActionPressed("attack") && this._cooldown === 0) this.swingSword();
        this.updateSwing(dt);
        if (Input.isActionPressed("use")) this.useNearest(game);
        for (const pickup of this.findAll(Pickup)) if (pickup.available && this.near(pickup.parent, 0.7)) pickup.take(game);
    }

    /** A slime touched the hero, from (x, y). */
    hurt(fromX: number, fromY: number): void {
        const game = this.need(RpgGame);
        if (!game.health.hurt(1)) return;
        const dx = this.x - fromX, dy = this.y - fromY, d = Math.hypot(dx, dy) || 1;
        this._push = [(dx / d) * 9, (dy / d) * 9];
        if (game.health.dead) {
            game.faint();
            this.parent.transform.setWorldPosition(this._start[0], this._start[1], 0);
            this._push = [0, 0];
        }
    }

    /** What the hero could use now, and what the interface says about it. */
    nearest(game: RpgGame): { target: Interactable; prompt: string } | null {
        let best: { target: Interactable; prompt: string; score: number } | null = null;
        const [fx, fy] = FACING_STEP[this._facing];
        for (const target of this.findAll(Interactable)) {
            const dx = target.x - this.x, dy = target.y - this.y, d = Math.hypot(dx, dy);
            if (d > target.reach) continue;
            const prompt = target.prompt(game);
            if (!prompt) continue;
            // In front counts more than behind.
            const score = d - ((dx * fx + dy * fy) / (d || 1)) * 0.5;
            if (!best || score < best.score) best = { target, prompt, score };
        }
        return best;
    }

    /** The way the hero walks: -1, 0 or 1 across and up. A stick has the same eight ways as the keys, and its y goes down. */
    private steps(): [number, number] {
        const move = Input.getVector2("move"), step = (value: number) => (Math.abs(value) < 0.4 ? 0 : Math.sign(value));
        return [step(move.x), step(-move.y)];
    }

    private walk(dx: number, dy: number): void {
        const world = this.find(World);
        const box = { x: this.x, y: this.y - this._feet.below, halfWidth: this._feet.halfWidth, halfHeight: this._feet.halfHeight };
        const to = world ? world.move(box, dx, dy) : { x: box.x + dx, y: box.y + dy };
        this._walked += Math.hypot(to.x - box.x, to.y - box.y);
        this.parent.transform.setWorldPosition(to.x, to.y + this._feet.below, 0);
        Depth.place(this.parent);
    }

    private animate(moving: boolean): void {
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.frame = Facings.frame(this._facing, moving, this._walked);
    }

    /** Blinks while safe after a hit. */
    private blink(game: RpgGame): void {
        this.parent.show = !game.health.safe || Math.floor(performance.now() / 90) % 2 === 0;
    }

    private swingSword(): void {
        this._cooldown = this.swingTime;
        this._swing = 0.18;
        const [fx, fy] = FACING_STEP[this._facing];
        const hitX = this.x + fx * this.swordReach * 0.7, hitY = this.y - 0.1 + fy * this.swordReach * 0.7;
        for (const slime of this.findAll(Slime)) {
            if (slime.alive && Math.hypot(slime.x - hitX, slime.y - hitY) < this.swordReach * 0.75) slime.hit(this.x, this.y);
        }
        const slash = this.slash;
        if (!slash) return;
        slash.transform.setLocalPosition(fx * 0.75, fy * 0.75 - 0.1, 0);
        // The swing's picture sweeps to the right: turn it to face the swing.
        slash.transform.setLocalRotation(0, 0, [-90, 90, 180, 0][this._facing]);
        slash.show = true;
        this.updateSwing(0);
    }

    private updateSwing(dt: number): void {
        const slash = this.slash;
        if (!slash || this._swing <= 0) return;
        this._swing -= dt;
        const sprite = slash.getBehaviour(SpriteRendererBehaviour);
        if (sprite) {
            sprite.frame = Math.min(2, Math.floor((0.18 - this._swing) / 0.06));
            sprite.orderInLayer = Depth.order(this.y - 0.5, this._facing === Facing.Up ? -2 : 2);
        }
        if (this._swing <= 0) slash.show = false;
    }

    private useNearest(game: RpgGame): void {
        const found = this.nearest(game);
        if (!found) return;
        const [fx, fy] = [Math.sign(found.target.x - this.x), Math.sign(found.target.y - this.y)];
        this._facing = Facings.towards(this.x, this.y, this.x + fx, this.y + fy);
        found.target.interact(game, this.x, this.y);
    }

    private near(entity: SceneEntity, distance: number): boolean {
        const p = entity.transform.worldPosition;
        return Math.hypot(p[0] - this.x, p[1] - (this.y - 0.2)) < distance;
    }
}
