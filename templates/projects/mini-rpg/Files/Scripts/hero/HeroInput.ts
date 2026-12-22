import { Keys } from "../core/Keys";

/** The hero's keys: WASD or the arrows to walk, Space or J to swing, E or Enter to talk and use. */
export class HeroInput {
    private readonly _keys = new Keys();

    /** The walk direction, each of -1, 0 or 1. */
    walk(): [number, number] {
        const k = this._keys;
        const x = (k.held("d", "arrowright") ? 1 : 0) - (k.held("a", "arrowleft") ? 1 : 0);
        const y = (k.held("w", "arrowup") ? 1 : 0) - (k.held("s", "arrowdown") ? 1 : 0);
        return [x, y];
    }

    attack(): boolean {
        return this._keys.pressed(" ", "j");
    }

    use(): boolean {
        return this._keys.pressed("e", "enter");
    }
}
