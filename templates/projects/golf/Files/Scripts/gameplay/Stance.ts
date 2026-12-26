import { Signal } from "omega-game-engine";
import { ClubId, clubOf, CLUBS, lieFactor, REACH, shotFor, suggestClub } from "../rules/clubs";
import type { Shot } from "../rules/ballFlight";
import { POWER_MARKS, restingSpot } from "../rules/powerMarks";
import { directionTo, distance, Spot } from "../rules/surfaces";
import type { Swing } from "../rules/swing";
import type { GolfGame } from "./GolfGame";

/** How the player stands to the ball: the club, the aim and how far back the club is. The golfer and the marker follow it. */
export class Stance {
    /** The club, the aim or the power changed. */
    readonly onChange = new Signal();
    private _club: ClubId = "driver";
    private _aim = 0;
    private _power: number | null = null;
    private _reach: Spot[] = [];

    constructor(private readonly game: GolfGame) { }

    get club(): ClubId {
        return this._club;
    }

    /** Radians from -z, positive to the right. */
    get aim(): number {
        return this._aim;
    }

    /** The share of the backswing, or null with the club at rest. */
    get power(): number | null {
        return this._power;
    }

    /** Where the ball should stop with each of the marked powers. */
    get reach(): readonly Spot[] {
        return this._reach;
    }

    /** Aims at the flag, or down the fairway when it is too far, with a club for the distance. */
    suggest(): void {
        const { ball, hole } = this.game.parts, { field, fairway } = this.game.target;
        const spot = ball.spot, lie = field.ground.surface(spot.x, spot.z), left = distance(spot, field.cup);
        let goal: Spot = field.cup;
        if (lie === "tee" && left > REACH.driver) goal = fairway.find((point) => distance(point, spot) > REACH.driver * 0.75) ?? goal;
        // The range is all tee, but there is no need for the driver there.
        this.take(suggestClub(left, hole.targets.length ? "fairway" : lie), directionTo(spot, goal));
    }

    take(club: ClubId, aim: number): void {
        this._club = club;
        this._aim = aim;
        this._power = null;
        this.update();
    }

    turn(angle: number): void {
        this._aim += angle;
        this.update();
    }

    changeClub(step: number): void {
        const i = CLUBS.findIndex((club) => club.id === this._club);
        this.take(CLUBS[(i + step + CLUBS.length) % CLUBS.length].id, this._aim);
    }

    takeBack(share: number | null): void {
        this._power = share;
        const { golfer } = this.game.parts;
        if (share === null) golfer.rest();
        else golfer.takeBack(share);
        this.mark();
    }

    /** The shot of a swing from here. A poor lie takes speed from it. */
    shotOf(swing: Swing): Shot {
        const { x, z } = this.game.parts.ball.spot;
        const shot = shotFor(clubOf(this._club), swing.power, this._aim, swing.curve);
        shot.speed *= lieFactor(this.game.target.field.ground.surface(x, z), this._club);
        return shot;
    }

    private update(): void {
        const { golfer, ball } = this.game.parts;
        this._reach = POWER_MARKS.map((power) => this.endOf(power));
        // The feet stay put during the backswing.
        if (this._power === null) golfer.address(ball.spot, this._aim, this._club, this.game.target.field.ground);
        this.mark();
    }

    private mark(): void {
        const { marker, ball } = this.game.parts;
        const end = this._power === null ? this._reach[this._reach.length - 1] : this.endOf(this._power);
        marker.point(this.game.target.field.ground, ball.spot, end, this._club === "putter");
        this.onChange.emit();
    }

    private endOf(power: number): Spot {
        const { ground } = this.game.target.field;
        return restingSpot(ground, this.game.parts.ball.spot, this._club, this._aim, power, (p) => this.shotOf({ power: p, curve: 0 }));
    }
}
