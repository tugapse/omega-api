import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { NO_CUP, simulate } from "../rules/ballFlight";
import { ClubId, clubOf, MAX_PUTT, shotFor } from "../rules/clubs";
import { distance, Ground, Spot, spotAlong } from "../rules/surfaces";

/** Shows where the ball should come down. It knows nothing of the wind, nor of where the ball lies. */
export class LandingMarker extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "LandingMarker", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Marks where the shot should land.",
    };

    /** Its size grows with the distance, to be seen from the ball: how many metres away for each metre. */
    metresPerSize = new NumberRange(60, 10, 200, 5);
    puttSize = new NumberRange(0.15, 0.05, 1, 0.01);

    private _spot: Spot = { x: 0, z: 0 };

    constructor() {
        super("LandingMarker");
    }

    get spot(): Spot {
        return this._spot;
    }

    point(ground: Ground, ball: Spot, aim: number, club: ClubId, power: number): void {
        this._spot = club === "putter" ? spotAlong(ball, aim, power * MAX_PUTT) : this.landing(ground, ball, aim, club, power);
        const { x, z } = this._spot;
        this.transform.setLocalPosition(x, ground.height(x, z), z);
        const size = club === "putter" ? this.puttSize.value : Math.max(0.6, distance(this._spot, ball) / this.metresPerSize.value);
        this.transform.setLocalScale(size, 1, size);
    }

    private landing(ground: Ground, ball: Spot, aim: number, club: ClubId, power: number): Spot {
        const { carry, end } = simulate({ ground, cup: NO_CUP }, ball, shotFor(clubOf(club), power, aim), 15);
        const [x, , z] = carry ?? end;
        return { x, z };
    }

    set visible(visible: boolean) {
        this.setShown(visible);
    }
}
