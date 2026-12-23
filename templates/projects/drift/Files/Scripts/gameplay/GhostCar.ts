import { ClassMetadata, ClassType, MeshRendererBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { SeeThrough } from "../effects/SeeThrough";
import { CarSpot } from "../rules/CarState";
import { PlayerRun } from "./PlayerRun";
import { RaceField } from "./RaceField";
import { RaceGame } from "./RaceGame";

/** In a time trial, this entity drives the player's best lap. */
export class GhostCar extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GhostCar", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Shows the best lap, in the time trials.",
    };

    private _shown = true;

    constructor() {
        super("GhostCar");
    }

    protected override onStart(): void {
        for (const part of this.family()) {
            for (const renderer of part.getBehaviours(MeshRendererBehaviour)) SeeThrough.apply(renderer);
        }
    }

    protected override onUpdate(): void {
        const spot = this.spot();
        if (this._shown !== !!spot) {
            this._shown = !!spot;
            this.setShown(this._shown);
        }
        if (!spot) return;
        this.transform.setLocalPosition(spot.x, 0, -spot.y);
        this.transform.setLocalRotation(0, (spot.heading * 180) / Math.PI, 0);
    }

    /** Where the ghost is now, or null when there is none to show. */
    private spot(): CarSpot | null {
        const game = this.need(RaceGame), race = this.need(RaceField).player?.race, ghost = this.need(PlayerRun).ghost;
        if (!ghost || !race || race.phase !== "racing") return null;
        if (!game.isDriving || game.session?.mode !== "trial") return null;
        return ghost.at(race.lapTime);
    }
}
