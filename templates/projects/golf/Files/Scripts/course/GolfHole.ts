import { ClassMetadata, ClassType, NumberRange, TerrainBehaviour, TerrainVegetationBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { NO_CUP } from "../rules/ballFlight";
import { HoleMap } from "../rules/HoleMap";
import { distance, distanceToLine, Spot } from "../rules/surfaces";
import { Forest } from "../rules/trees";
import { Approach } from "./Approach";
import { FairwayPoint } from "./FairwayPoint";
import { Flag } from "./Flag";
import { Target } from "./Target";
import { Tee } from "./Tee";
import { TerrainReader } from "./TerrainReader";
import { Water } from "./Water";

export interface Wind {
    /** m/s. */
    speed: number;
    /** Where it blows to: radians from -z, positive to the right. */
    direction: number;
}

/** The hole of this scene: its name and par, and the course as the ball knows it. */
export class GolfHole extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfHole", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "The hole of this scene: name, par, wind and bounds.",
    };

    title = "New hole";
    number = new NumberRange(1, 0, 18, 1);
    par = new NumberRange(4, 3, 5, 1);
    /** The strongest wind, in m/s. Every player on the hole gets the same one. */
    windMax = new NumberRange(3, 0, 12, 0.5);
    /** How far from the line of play a ball is out of bounds. Metres. */
    bounds = new NumberRange(50, 15, 120, 1);

    private _map!: HoleMap;
    private _wind: Wind = { speed: 0, direction: 0 };
    private _targets: Spot[] = [];

    constructor() {
        super("GolfHole");
    }

    get map(): HoleMap {
        return this._map;
    }

    get wind(): Wind {
        return this._wind;
    }

    /** The targets of a driving range, from the nearest to the farthest. */
    get targets(): Spot[] {
        return this._targets;
    }

    get tee(): Spot {
        return this.need(Tee).spot;
    }

    get flag(): Flag | undefined {
        return this.find(Flag);
    }

    /** Metres from the tee to the flag, in a straight line. */
    get length(): number {
        return distance(this.tee, this._map.field.cup);
    }

    startOf(from: "tee" | "approach"): Spot {
        return (from === "approach" && this.find(Approach)?.spot) || this.tee;
    }

    /** Reads the course. Call it when the scene has started. */
    survey(): void {
        const tee = this.need(Tee), waters = this.findAll(Water);
        this._targets = this.findAll(Target).map((target) => target.spot).sort((a, b) => distance(a, tee.spot) - distance(b, tee.spot));
        const cup = this.flag?.spot ?? NO_CUP;
        const points = this.findAll(FairwayPoint).sort((a, b) => a.order.value - b.order.value).map((point) => point.spot);
        const line = [tee.spot, ...points, ...(this.flag ? [cup] : this._targets)];
        const reader = new TerrainReader(this.need(TerrainBehaviour));
        const ground = reader.ground((x, y, z) => {
            if (tee.contains(x, z)) return "tee";
            if (distanceToLine(line, x, z) > this.bounds.value) return "out";
            return waters.some((water) => water.covers(x, y, z)) ? "water" : null;
        });
        const plants = this.find(TerrainVegetationBehaviour);
        this._map = { fairway: points, field: { ground, cup, trees: new Forest(plants ? reader.trees(plants) : []) } };
        this.changeWind();
    }

    changeWind(): void {
        const speed = Math.round(Math.random() * this.windMax.value * 10) / 10, direction = Math.random() * Math.PI * 2;
        this._wind = { speed, direction };
        this._map.field.wind = { x: Math.sin(direction) * speed, z: -Math.cos(direction) * speed };
    }
}
