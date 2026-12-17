import { ClassMetadata, ClassType, MeshRendererBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { seeThrough } from "../effects/seeThrough";
import { ghostAt } from "../rules/ghost";
import { raceTime } from "../rules/race";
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
        for (const part of this.family()) for (const renderer of part.getBehaviours(MeshRendererBehaviour)) seeThrough(renderer);
    }

    protected override onUpdate(): void {
        const at = this.spot();
        if (this._shown !== !!at) this.setShown(this._shown = !!at);
        if (!at) return;
        this.transform.setLocalPosition(at.x, 0, -at.y);
        this.transform.setLocalRotation(0, (at.heading * 180) / Math.PI, 0);
    }

    private spot(): ReturnType<typeof ghostAt> {
        const game = this.need(RaceGame), race = this.need(RaceField).player?.race, { ghost } = this.need(PlayerRun);
        if (!ghost || !race || race.phase !== "racing" || !game.isDriving || game.session?.mode !== "trial") return null;
        return ghostAt(ghost, raceTime(race) - race.lapStart);
    }
}
