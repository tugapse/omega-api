import { ClassMetadata, ClassType } from "omega-game-engine";
import { Actor } from "./Actor";

/** Bars across a boss's arena. The entity is at the middle of its foot. Its bars are called "Bars". */
export class Gate extends Actor {
    static metadata: ClassMetadata = {
        name: "Gate", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Bars of a boss's arena: an entrance closes behind the hero, an exit opens when the boss is beaten.",
    };

    override readonly _order = 2;
    /** Open until the fight starts. Otherwise it is shut until the fight is won. */
    entrance = false;
    height = 6;

    constructor() {
        super("Gate");
    }

    override update(elapsed: number): void {
        this.part("Bars")?.transform.setLocalScale(1, this.height, 1);
        super.update(elapsed);
    }

    get left(): number {
        return Math.floor(this._home.x);
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        if (this.entrance) this.open();
        else this.close();
    }

    open(): void {
        this._present = false;
        this.level._grid.fill(this.left, Math.round(this._home.y), 1, this.height, "empty");
    }

    close(): void {
        this._present = true;
        this.level._grid.fill(this.left, Math.round(this._home.y), 1, this.height, "solid");
    }
}
