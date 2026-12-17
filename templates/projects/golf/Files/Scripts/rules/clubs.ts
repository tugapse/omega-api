import { NO_CUP, Shot, simulate } from "./ballFlight";
import { FEEL, Ground, Surface } from "./surfaces";

export type ClubId = "driver" | "wood" | "iron" | "wedge" | "putter";

export interface Club {
    id: ClubId;
    name: string;
    /** The ball's speed at full power, m/s. */
    speed: number;
    /** Degrees. */
    launch: number;
    /** Spin at full power and at full curve, rad/s. */
    backspin: number;
    sidespin: number;
}

/** From the longest to the shortest. */
export const CLUBS: readonly Club[] = [
    { id: "driver", name: "Driver", speed: 63, launch: 11, backspin: 290, sidespin: 80 },
    { id: "wood", name: "Wood", speed: 50, launch: 13, backspin: 400, sidespin: 80 },
    { id: "iron", name: "Iron", speed: 42, launch: 18, backspin: 650, sidespin: 90 },
    { id: "wedge", name: "Wedge", speed: 30, launch: 32, backspin: 950, sidespin: 70 },
    { id: "putter", name: "Putter", speed: 0, launch: 0, backspin: 0, sidespin: 0 },
];

/** The longest putt, on a flat green. Metres. */
export const MAX_PUTT = 20;
/** The weakest swing that still counts. */
export const MIN_POWER = 0.05;

export function clubOf(id: ClubId): Club {
    return CLUBS.find((club) => club.id === id)!;
}

/**
 * The shot of a swing: `power` from 0 to 1, `curve` from -1 (left) to 1
 * (right). Half the power goes about half as far; a putt's power is the
 * distance it would roll on a flat green.
 */
export function shotFor(club: Club, power: number, direction: number, curve = 0): Shot {
    const p = Math.max(MIN_POWER, Math.min(1, power));
    if (club.id === "putter") {
        const speed = Math.sqrt(2 * FEEL.green.rolling * p * MAX_PUTT) + 0.05;
        return { speed, launch: 0, direction: direction + curve * 0.02, backspin: 0, sidespin: 0 };
    }
    const k = Math.sqrt(p);
    return {
        speed: club.speed * k, launch: (club.launch * Math.PI) / 180, direction,
        backspin: club.backspin * (0.6 + 0.4 * k), sidespin: club.sidespin * curve * (0.4 + 0.6 * k),
    };
}

/** The club for a distance: the shortest one that gets there. The driver is only for the tee. */
export function suggestClub(distance: number, lie: Surface): ClubId {
    if (lie === "green") return "putter";
    const longest = lie === "tee" ? "driver" : "wood";
    for (const id of ["wedge", "iron", "wood"] as const) if (REACH[id] >= distance) return id;
    return longest;
}

/** The share of its speed a club keeps from where the ball lies: the rough grabs it, sand takes most of it. */
export function lieFactor(lie: Surface, id: ClubId): number {
    if (id === "putter") return 1;
    if (lie === "rough") return id === "wedge" || id === "iron" ? 0.82 : 0.72;
    if (lie === "sand") return id === "wedge" ? 0.75 : 0.45;
    return 1;
}

const FLAT: Ground = {
    height: () => 0,
    normal: (_x, _z, out) => Object.assign(out, [0, 1, 0]),
    surface: () => "fairway",
};

/** How far each club's full shot goes on a flat fairway, with its roll. Metres. */
export const REACH = Object.fromEntries(CLUBS.map((club) => {
    if (club.id === "putter") return [club.id, MAX_PUTT];
    return [club.id, -simulate({ ground: FLAT, cup: NO_CUP }, { x: 0, z: 0 }, shotFor(club, 1, 0)).end[2]];
})) as Record<ClubId, number>;

