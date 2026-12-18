import { ClassMetadata, ClassType } from "omega-game-engine";
import { Actor } from "../level/Actor";
import { chainPoints, POINTS } from "../rules/points";
import { BIG_COINS } from "../rules/progress";
import { Hero } from "./Hero";

/** Lives, coins, points and the clock. They go on from one try to the next. */
export class Score extends Actor {
    static metadata: ClassMetadata = {
        name: "Score", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Lives, coins, points and the time to finish the level.",
    };

    override readonly _order = 0;
    startLives = 3;
    /** Seconds to finish the level. */
    timeLimit = 300;
    /** Coins for another life. */
    coinsForLife = 100;

    _lives = 3;
    _coins = 0;
    _points = 0;
    _secondsLeft = 300;
    /** The big coins found, in order across the level. */
    _big: boolean[] = [];
    private _chain = 0;

    constructor() {
        super("Score");
    }

    get lives(): number {
        return this._lives;
    }

    set lives(lives: number) {
        this._lives = lives;
    }

    get secondsLeft(): number {
        return this._secondsLeft;
    }

    override reset(fresh: boolean): void {
        this._secondsLeft = this.timeLimit;
        this._chain = 0;
        if (!fresh) return;
        this._lives = this.startLives;
        this._coins = this._points = 0;
        this._big = Array(BIG_COINS).fill(false);
    }

    override step(dt: number): void {
        this._secondsLeft = Math.max(0, this._secondsLeft - dt);
        if (this._secondsLeft === 0) this.need(Hero).die();
    }

    override present(): void {
        /* it has nothing to show */
    }

    add(points: number): void {
        this._points += points;
    }

    addCoin(x: number, y: number): void {
        this._coins++;
        this.add(POINTS.coin);
        this.level.announce("coin", x, y);
        if (this._coins % this.coinsForLife !== 0) return;
        this._lives++;
        this.level.announce("oneUp", x, y);
    }

    addBigCoin(index: number): void {
        this._big[index] = true;
        this.add(POINTS.bigCoin);
    }

    /** One more enemy without touching the ground. */
    addToChain(): void {
        this.add(chainPoints(this._chain++));
    }

    endChain(): void {
        this._chain = 0;
    }
}
