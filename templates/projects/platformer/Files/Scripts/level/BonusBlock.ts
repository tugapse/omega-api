import { ClassMetadata, ClassType } from "omega-game-engine";
import type { Hero } from "../hero/Hero";
import { HitBlock } from "./HitBlock";

const POP = { time: 0.45, height: 1.8, turn: 1400 };

/**
 * A block with something inside, once. Without prefabs it gives a coin. Its
 * parts are called "Full", "Empty" and "Coin" (the coin that pops out).
 */
export class BonusBlock extends HitBlock {
    static metadata: ClassMetadata = {
        name: "BonusBlock", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Gives what is inside when hit from below: the prize prefab, or a coin when there is none.",
    };

    /** What is inside (`asset://…` of an item prefab). Nothing here: a coin. */
    prizePrefab = "";
    /** What a big hero gets instead. Nothing here: the same. */
    bigPrizePrefab = "";
    private _used = false;
    private _pop = 1;

    constructor() {
        super("BonusBlock");
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._used = false;
        this._pop = 1;
        this.level.preload(this.prizePrefab);
        this.level.preload(this.bigPrizePrefab);
        this.onShown(this.shown);
    }

    protected onHit(hero: Hero): void {
        if (this._used) return;
        this._used = true;
        const { x, y } = this._home;
        if (this.prizePrefab) {
            this.level.announce("item", x, y + 0.5);
            void this.level.spawn((hero._power.isBig && this.bigPrizePrefab) || this.prizePrefab, [x, y - 0.5, 0]);
        } else {
            this._pop = 0;
            hero._score.addCoin(x, y + 0.5);
        }
        this.onShown(this.shown);
    }

    override refresh(dt: number): void {
        super.refresh(dt);
        if (this._pop >= 1) return;
        this._pop += dt / POP.time;
        const coin = this.needPart("Coin");
        coin.transform.setLocalPosition(0, 0.5 + Math.sin(Math.min(1, this._pop) * Math.PI) * POP.height, 0.1);
        coin.transform.setLocalRotation(0, this._pop * POP.time * POP.turn, 0);
        if (this._pop >= 1) this.setShown(false, coin);
    }

    protected override onShown(shown: boolean): void {
        this.setShown(shown && !this._used, this.needPart("Full"));
        this.setShown(shown && this._used, this.needPart("Empty"));
        this.setShown(shown && this._pop < 1, this.needPart("Coin"));
    }
}
