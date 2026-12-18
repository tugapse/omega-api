import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Actor } from "./Actor";

/** A post with a flag. Passing it makes the next try start here. Its flags are "Flag off" and "Flag on". */
export class Checkpoint extends Actor {
    static metadata: ClassMetadata = {
        name: "Checkpoint", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "After losing a life, the hero starts again from the last checkpoint passed.",
    };

    override readonly _order = 70;

    constructor() {
        super("Checkpoint");
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this.onShown(this.shown);
    }

    override step(_dt: number): void {
        if (this.reached || this.need(Hero)._body.x < this._home.x) return;
        this.level._checkpoint = { x: this._home.x, y: this._home.y };
        this.level.announce("checkpoint", this._home.x, this._home.y);
        this.onShown(this.shown);
    }

    private get reached(): boolean {
        return (this.level._checkpoint?.x ?? -Infinity) >= this._home.x;
    }

    protected override onShown(shown: boolean): void {
        this.setShown(shown);
        this.setShown(shown && this.reached, this.needPart("Flag on"));
        this.setShown(shown && !this.reached, this.needPart("Flag off"));
    }
}
