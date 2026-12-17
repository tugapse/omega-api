import { ClassMetadata, ClassType } from "omega-game-engine";
import { turbine } from "../rules/bosses/turbine";
import { Boss } from "./Boss";

/** The boss of the clouds: a drone. Its rotors are "Rotor left" and "Rotor right". */
export class Turbine extends Boss {
    static metadata: ClassMetadata = {
        name: "Turbine", type: ClassType.EntityBehaviour, path: "Platformer/Bosses",
        description: "Flies out of reach dropping bolts, then swoops down and rests. Three stomps beat it.",
    };

    protected readonly _pattern = turbine;
    private _spin = 0;

    constructor() {
        super("Turbine");
        this.title = "Turbine";
    }

    override refresh(dt: number): void {
        super.refresh(dt);
        this._spin += dt * 1500;
        for (const name of ["Rotor left", "Rotor right"]) this.needPart(name).transform.setLocalRotation(0, this._spin, 0);
    }

    protected override get yaw(): number {
        return 0;
    }

    protected override get roll(): number {
        return this._state.body.vx * -3;
    }
}
