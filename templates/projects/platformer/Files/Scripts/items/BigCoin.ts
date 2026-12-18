import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Coin } from "./Coin";

/** One of the three big coins hidden in each level. Once taken it stays taken for the next tries. */
export class BigCoin extends Coin {
    static metadata: ClassMetadata = {
        name: "BigCoin", type: ClassType.EntityBehaviour, path: "Platformer/Items",
        description: "A hidden coin: three in each level, remembered on the map.",
    };

    constructor() {
        super("BigCoin");
        this.reach = 0.5;
        this.turn = 120;
    }

    override reset(fresh: boolean): void {
        if (fresh) this._present = true;
    }

    protected override take(hero: Hero): void {
        this._present = false;
        const across = this.level.actors(BigCoin).sort((a, b) => a._home.x - b._home.x);
        hero._score.addBigCoin(across.indexOf(this));
        this.level.announce("big", this._home.x, this._home.y);
    }
}
