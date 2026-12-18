import { ClassMetadata, ClassType, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Spawner } from "../core/Spawner";
import { Vec3 } from "../core/Vec";
import { STEP } from "../rules/body";
import { TileGrid } from "../rules/TileGrid";
import { Actor } from "./Actor";
import type { HitBlock } from "./HitBlock";
import { LevelEvent, LevelEventType } from "./LevelEvent";

/** Actors this far out of view are hidden. */
const MARGIN = 2;
/** After a long frame the level slows down instead of taking more steps than this. */
const MAX_STEPS = 24;

/** Runs the level: it keeps the grid of solid tiles and moves every actor of the scene in fixed steps. */
export class Level extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Level", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Runs the level: the solid tiles, and every actor of the scene, in fixed steps.",
    };

    readonly _grid = new TileGrid();
    readonly _happened = new Signal<LevelEvent>();
    /** The part of the level on screen; the camera writes it. */
    readonly _view = { left: 0, right: 20, halfWidth: 10 };
    /** Where the next try begins, once a checkpoint was reached. */
    _checkpoint: { x: number; y: number } | null = null;

    private _actors: Actor[] = [];
    private readonly _blocks = new Map<string, HitBlock>();
    private readonly _spawned = new Map<Actor, SceneEntity>();
    private _spawner: Spawner | null = null;
    private _elapsed = 0;
    private _owed = 0;
    private _halted = false;
    private _try = 0;

    constructor() {
        super("Level");
    }

    /** Seconds since this try began. */
    get elapsed(): number {
        return this._elapsed;
    }

    protected override onStart(): void {
        this._spawner = new Spawner(this.scene);
    }

    /** Everything back in place. `fresh`: a new run, from the start of the level. */
    restart(fresh: boolean): void {
        this._try++;
        for (const entity of this._spawned.values()) this._spawner?.remove(entity);
        this._spawned.clear();
        this._actors = this.findAll(Actor).sort((a, b) => a._order - b._order);
        this._grid.clear();
        this._blocks.clear();
        this._elapsed = this._owed = 0;
        this._halted = false;
        if (fresh) this._checkpoint = null;
        for (const actor of this._actors) actor.reset(fresh);
    }

    /** Moves the level on by `dt` seconds. */
    advance(dt: number): void {
        this._owed = Math.min(this._owed + dt, MAX_STEPS * STEP);
        while (this._owed >= STEP && !this._halted) {
            this._owed -= STEP;
            this._elapsed += STEP;
            for (const actor of [...this._actors]) {
                actor.step(STEP);
                if (this._halted) return;
            }
        }
    }

    /** Shows every actor where it is now. */
    refreshActors(dt: number): void {
        const { left, right } = this._view;
        for (const actor of this._actors) {
            const span = actor.span;
            actor.present(span.right > left - MARGIN && span.left < right + MARGIN);
            actor.refresh(dt);
        }
    }

    /** Ends this try: nothing moves until `restart`. */
    halt(): void {
        this._halted = true;
    }

    announce(type: LevelEventType, x: number, y: number): void {
        this._happened.emit({ type, x, y });
    }

    /** The actors of a class that are in play now. */
    actors<T extends Actor>(type: abstract new (...args: any[]) => T): T[] {
        return this._actors.filter((actor): actor is T => actor instanceof type);
    }

    /** Blocks that react when the hero hits them from below. */
    setBlock(x: number, y: number, block: HitBlock): void {
        this._blocks.set(`${x},${y}`, block);
        this._grid.set(x, y, "solid");
    }

    blockAt(x: number, y: number): HitBlock | undefined {
        return this._blocks.get(`${x},${y}`);
    }

    /** Reads a prefab ahead, so that it appears at once when it is needed. */
    preload(prefab: string): void {
        if (prefab) void this._spawner?.load(prefab);
    }

    /** Adds an actor from a prefab. It is gone again when the level restarts. */
    async spawn(prefab: string, position: Vec3): Promise<void> {
        if (!prefab || !this._spawner) return;
        const attempt = this._try;
        const entity = await this._spawner.spawn(prefab, { position });
        const actor = entity.getBehaviour(Actor as unknown as new () => Actor);
        if (!actor || attempt !== this._try) return this._spawner.remove(entity);
        this._spawned.set(actor, entity);
        actor.begin(position);
        this._actors.push(actor);
        this._actors.sort((a, b) => a._order - b._order);
    }
}
