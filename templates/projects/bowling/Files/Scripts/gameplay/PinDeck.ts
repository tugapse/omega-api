import { ClassMetadata, ClassType, ScriptBehaviour } from "omega-game-engine";
import { Pin } from "./Pin";

/** The ten pins, as one. */
export class PinDeck extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PinDeck", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Racks the pins under it and tells which ones are standing.",
    };

    private _pins: Pin[] = [];

    protected override onStart(): void {
        this._pins = this.findAll(Pin).sort((a, b) => a.number - b.number);
    }

    get pins(): readonly Pin[] {
        return this._pins;
    }

    get standing(): Pin[] {
        return this._pins.filter((pin) => !pin.isDown);
    }

    get isStill(): boolean {
        return this._pins.every((pin) => pin.isStill);
    }

    /** Sets all ten, or only these numbers. */
    rack(numbers?: readonly number[]): void {
        for (const pin of this._pins) {
            if (!numbers || numbers.includes(pin.number)) pin.rack();
            else pin.stow();
        }
    }
}
