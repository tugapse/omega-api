import { SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Vec3 } from "../core/Vec";
import { Level } from "./Level";

/**
 * Something that takes part in a level. The level moves its actors in fixed
 * steps, in order, so that a run depends only on what the player does, and
 * then asks each one to show itself where it is, once per frame.
 */
export abstract class Actor extends GameBehaviour {
    /** Lower goes first in a step. */
    readonly _order: number = 50;
    /** Where the entity stood in the scene. */
    protected readonly _home = { x: 0, y: 0, z: 0 };
    /** False when it is gone: taken, beaten, broken. */
    protected _present = true;
    private _level: Level | null = null;
    private _offset = { x: 0, y: 0 };
    private _shown = true;

    protected get level(): Level {
        return (this._level ??= this.need(Level));
    }

    protected override onStart(): void {
        const world = this.transform.worldPosition, local = this.transform.localPosition;
        Object.assign(this._home, { x: world[0], y: world[1], z: world[2] });
        this._offset = { x: local[0] - world[0], y: local[1] - world[1] };
    }

    /** For an actor added while the level runs: it starts here and now. */
    begin(position: Vec3): void {
        Object.assign(this._home, { x: position[0], y: position[1], z: position[2] });
        this.reset(true);
    }

    /** Goes back to how the level begins. `fresh`: a new run, not another try after losing a life. */
    reset(_fresh: boolean): void {
        this._present = true;
    }

    /** One fixed step. */
    step(_dt: number): void { }

    /** Once per frame, after the steps. */
    refresh(_dt: number): void { }

    /** The part of the level it takes up, to hide it when it is out of view. */
    get span(): { left: number; right: number } {
        const x = this.transform.worldPosition[0];
        return { left: x - 1.5, right: x + 1.5 };
    }

    /** Shows the entity when it is there and in view. */
    present(inView: boolean): void {
        const shown = inView && this._present;
        if (shown === this._shown) return;
        this._shown = shown;
        this.onShown(shown);
    }

    protected onShown(shown: boolean): void {
        this.setShown(shown);
    }

    protected get shown(): boolean {
        return this._shown;
    }

    /** Puts the entity at a place of the level, whatever folder it is in. */
    protected place(x: number, y: number, z = this._home.z): void {
        this.transform.setLocalPosition(x + this._offset.x, y + this._offset.y, z);
    }

    /** The part of the model with this name. */
    protected needPart(name: string): SceneEntity {
        const found = this.part(name);
        if (!found) throw new Error(`${this.className} on "${this.parent.name}" needs a part called "${name}".`);
        return found;
    }
}
