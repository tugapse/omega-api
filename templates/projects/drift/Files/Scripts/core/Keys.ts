import { Keybord } from "omega-game-engine";

/** The keyboard: what is held, and what was pressed since the last look. The game view must have the focus. */
export class Keys {
    private readonly _before = new Map<string, boolean>();

    held(...keys: string[]): boolean {
        return keys.some((key) => Keybord.keyDown[key] === true);
    }

    /** True once per press. Ask for the same keys every frame. */
    pressed(...keys: string[]): boolean {
        let any = false;
        for (const key of keys) {
            const down = Keybord.keyDown[key] === true;
            // A tap shorter than a frame only shows as a release.
            const tapped = !down && Keybord.keyPress[key] === true;
            if ((down || tapped) && !this._before.get(key)) any = true;
            this._before.set(key, down);
        }
        return any;
    }
}
