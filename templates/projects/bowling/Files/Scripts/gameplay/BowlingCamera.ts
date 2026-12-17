import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { Vec, Vec3 } from "../core/Vec";
import { BowlingGame } from "./BowlingGame";

/** Where the camera is and looks, and how fast it gets there (per second). */
interface Shot {
    eye: Vec3;
    look: Vec3;
    rate: number;
}

/** Frames the turn: behind the bowler, down the lane with the ball, then on the pins. */
export class BowlingCamera extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingCamera", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Moves this camera to the best view of each moment of the turn.",
    };

    /** Behind the bowler while aiming: how high and how far back. Metres. */
    aimHeight = new NumberRange(2.35, 1, 4, 0.05);
    aimDistance = new NumberRange(3.4, 1, 8, 0.1);
    /** Over the bowler's shoulder, to see the lane past them. Metres. */
    aimSide = new NumberRange(0.45, -1, 1, 0.05);

    private _game!: BowlingGame;
    private _eye: Vec3 = [0, 0, 0];
    private _look: Vec3 = [0, 0.1, -11];

    constructor() {
        super("BowlingCamera");
    }

    protected override onStart(): void {
        this._game = this.need(BowlingGame);
        this._eye = Vec.of(this.transform.worldPosition);
    }

    protected override onUpdate(dt: number): void {
        const shot = this.shot();
        const t = Ease.follow(shot.rate, dt);
        this._eye = Vec.lerp(this._eye, shot.eye, t);
        this._look = Vec.lerp(this._look, shot.look, t);
        this.transform.setLocalPosition(...this._eye);
        this.transform.lookAt(this._look);
        // It flies past the bowler after the release: not through them.
        const { bowler } = this._game.parts;
        if (this._game.stage === "roll" && this._eye[2] < bowler.hips[2] + 1.2) bowler.setVisible(false);
    }

    private shot(): Shot {
        switch (this._game.stage) {
            case "menu": case "aim": return this.behindBowler();
            case "approach": return this.walkingUp();
            case "roll": return this.rolling();
            case "replay": return this.besideTheDeck();
            default: return { eye: [0, 1, -15.6], look: [0, 0.1, -18.7], rate: 3 };
        }
    }

    private behindBowler(): Shot {
        const { x } = this._game.spot;
        const z = this._game.parts.bowler.startZ + this.aimDistance.value;
        return { eye: [x * 0.7 + this.aimSide.value, this.aimHeight.value, z], look: [x * 0.35 + 0.1, 0.1, -11], rate: 6 };
    }

    private walkingUp(): Shot {
        const { x } = this._game.spot;
        return { eye: [x * 0.6 + 0.3, 1.9, this._game.parts.bowler.hips[2] + 3], look: [x * 0.3, 0.1, -12], rate: 6 };
    }

    private rolling(): Shot {
        const { replay, ball, lane } = this._game.parts;
        if (replay.sinceImpact >= 0) {
            // A cut to a low view of the pins, as the ball reaches them.
            return { eye: [0.25, 0.55, -16.5], look: [0, 0.15, -18.6], rate: replay.sinceImpact < 0.05 ? 1000 : 8 };
        }
        if (replay.clock < 0.5) return this.walkingUp();
        // High over the bowler at first, down behind the ball as it goes.
        const [x, , z] = ball.position;
        const near = Ease.clamp((z + 5) / 4.75);
        return {
            eye: [x * 0.5 + 0.3 * near, 0.9 + near, Math.max(z + 2.8, -14.8)],
            look: [x * 0.3, 0.1, Math.max(z - 5, lane.headPin - 0.5)], rate: 8,
        };
    }

    private besideTheDeck(): Shot {
        return { eye: [0.42, 0.4, -15.7], look: [this._game.parts.ball.position[0] * 0.2, 0.15, -18.65], rate: 4 };
    }
}
