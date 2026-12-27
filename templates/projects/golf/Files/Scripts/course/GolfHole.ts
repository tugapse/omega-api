import {
    ClassMetadata, ClassType, ScriptBehaviour, TerrainBehaviour, TerrainVegetationBehaviour,
    header, range, tooltip, unit,
} from "omega-game-engine";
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
export class GolfHole extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfHole", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "The hole of this scene: name, par, wind and bounds.",
    };

    @header("Hole")
    title = "New hole";

    @range(0, 18, 1)
    number = 1;

    @range(3, 5, 1)
    par = 4;

    @header("Rules")
    @tooltip("The strongest wind. Every player on the hole gets the same one.")
    @unit("m/s") @range(0, 12, 0.5)
    windMax = 3;

    @tooltip("How far from the line of play a ball is out of bounds.")
    @unit("m") @range(15, 120, 1)
    bounds = 50;

    private _map!: HoleMap;
    private _wind: Wind = { speed: 0, direction: 0 };
    private _targets: Spot[] = [];
    private _waters: Water[] = [];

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

    /** How high the water is over a spot, or null on dry land. */
    waterLevel({ x, z }: Spot): number | null {
        const ground = this._map.field.ground.height(x, z);
        return this._waters.find((water) => water.covers(x, ground, z))?.level ?? null;
    }

    startOf(from: "tee" | "approach"): Spot {
        return (from === "approach" && this.find(Approach)?.spot) || this.tee;
    }

    /** Reads the course. Call it when the scene has started. */
    survey(): void {
        const tee = this.need(Tee), waters = this._waters = this.findAll(Water);
        this._targets = this.findAll(Target).map((target) => target.spot).sort((a, b) => distance(a, tee.spot) - distance(b, tee.spot));
        const cup = this.flag?.spot ?? NO_CUP;
        const points = this.findAll(FairwayPoint).sort((a, b) => a.order - b.order).map((point) => point.spot);
        const line = [tee.spot, ...points, ...(this.flag ? [cup] : this._targets)];
        const reader = new TerrainReader(this.need(TerrainBehaviour));
        const ground = reader.ground((x, y, z) => {
            if (tee.contains(x, z)) return "tee";
            if (distanceToLine(line, x, z) > this.bounds) return "out";
            return waters.some((water) => water.covers(x, y, z)) ? "water" : null;
        });
        const plants = this.find(TerrainVegetationBehaviour);
        this._map = { fairway: points, field: { ground, cup, trees: new Forest(plants ? reader.trees(plants) : []) } };
        this.changeWind();
    }

    changeWind(): void {
        const speed = Math.round(Math.random() * this.windMax * 10) / 10, direction = Math.random() * Math.PI * 2;
        this._wind = { speed, direction };
        this._map.field.wind = { x: Math.sin(direction) * speed, z: -Math.cos(direction) * speed };
    }
}
