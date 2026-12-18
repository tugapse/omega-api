import { test } from "node:test";
import { BALL, NO_CUP, simulate } from "../Files/Scripts/rules/ballFlight";
import { ClubId, clubOf, MAX_PUTT, REACH, shotFor, suggestClub } from "../Files/Scripts/rules/clubs";
import { GroundGrid } from "../Files/Scripts/rules/GroundGrid";
import { dropSpot, Spot, Surface } from "../Files/Scripts/rules/surfaces";
import { Forest } from "../Files/Scripts/rules/trees";
import { expect } from "./expect";
import { ground } from "./ground";

const TEE: Spot = { x: 0, z: 0 };

function play(on: GroundGrid, id: ClubId, { power = 1, curve = 0, cup = NO_CUP, wind = undefined as Spot | undefined } = {}) {
    return simulate({ ground: on, cup, wind }, TEE, shotFor(clubOf(id), power, 0, curve));
}

test("each club has its distance", () => {
    const between = (id: ClubId, low: number, high: number) => {
        expect(REACH[id]).toBeGreaterThan(low);
        expect(REACH[id]).toBeLessThan(high);
    };
    between("driver", 215, 245);
    between("wood", 178, 205);
    between("iron", 140, 165);
    between("wedge", 80, 100);
});

test("the suggested club is the shortest that gets there, and the driver stays on the tee", () => {
    expect(suggestClub(60, "fairway")).toBe("wedge");
    expect(suggestClub(130, "rough")).toBe("iron");
    expect(suggestClub(300, "fairway")).toBe("wood");
    expect(suggestClub(300, "tee")).toBe("driver");
    expect(suggestClub(5, "green")).toBe("putter");
});

test("half a swing goes about half as far", () => {
    for (const id of ["driver", "iron", "wedge"] as const) {
        const ratio = play(ground(), id, { power: 0.5 }).end[2] / play(ground(), id).end[2];
        expect(ratio).toBeGreaterThan(0.45);
        expect(ratio).toBeLessThan(0.65);
    }
});

test("a wedge stops where it lands and a driver runs on", () => {
    const run = (id: ClubId) => { const shot = play(ground(), id); return shot.carry![2] - shot.end[2]; };
    expect(run("wedge")).toBeLessThan(15);
    expect(run("driver")).toBeGreaterThan(20);
});

test("sidespin curves the ball, and wind carries it", () => {
    expect(play(ground(), "driver", { curve: 1 }).end[0]).toBeGreaterThan(18);
    expect(play(ground(), "driver", { curve: -1 }).end[0]).toBeLessThan(-18);
    expect(play(ground(), "iron", { wind: { x: 5, z: 0 } }).end[0]).toBeGreaterThan(5);
    expect(play(ground(), "iron", { wind: { x: 0, z: 5 } }).end[2]).toBeGreaterThan(play(ground(), "iron").end[2] + 8);
});

test("rough and sand keep the ball short, water and the bounds stop it", () => {
    const run = (surface: Surface) => { const shot = play(ground(surface), "iron"); return shot.carry![2] - shot.end[2]; };
    expect(run("rough")).toBeLessThan(run("fairway") * 0.6);
    expect(run("sand")).toBeLessThan(3);
    expect(play(ground((_x, z) => (z < -100 ? "water" : "fairway")), "iron").phase).toBe("water");
    expect(play(ground((x) => (x > 10 ? "out" : "fairway")), "driver", { curve: 1 }).phase).toBe("out");
});

test("a wet ball is dropped back on dry land, on the line it came on", () => {
    const lake = ground((_x, z) => (z < -80 && z > -120 ? "water" : "fairway"));
    const drop = dropSpot(lake, TEE, { x: 10, z: -100 });
    expect(lake.surface(drop.x, drop.z)).toBe("fairway");
    expect(drop.z).toBeGreaterThan(-80);
    expect(drop.x / drop.z).toBeCloseTo(-0.1, 3);
});

test("a putt rolls as far as its power says, and down the slope", () => {
    for (const power of [0.25, 0.5, 1]) expect(-play(ground("green"), "putter", { power }).end[2]).toBeCloseTo(power * MAX_PUTT, 0);
    const across = play(ground("green", 0.03), "putter", { power: 0.5 });
    expect(across.end[0]).toBeLessThan(-0.5);
    expect(across.phase).toBe("rest");
});

test("the cup takes a soft putt and turns a hard one away", () => {
    const green = ground("green");
    expect(play(green, "putter", { power: 6 / MAX_PUTT, cup: { x: 0, z: -5 } }).phase).toBe("holed");
    const hard = play(green, "putter", { power: 0.6, cup: { x: 0.03, z: -5 } });
    expect(hard.phase).toBe("rest");
    expect(hard.end[0]).toBeLessThan(-0.1);
});

test("a trunk sends the ball back and leaves hold it", () => {
    const trees = new Forest([{ x: 0, z: -30, y: 0, trunkRadius: 0.4, trunkHeight: 3, crownY: 5, crownRadius: 3, crownHeight: 2.5 }]);
    const low = { speed: 25, launch: 0.03, direction: 0, backspin: 0, sidespin: 0 };
    expect(simulate({ ground: ground(), cup: NO_CUP, trees }, TEE, low).end[2]).toBeGreaterThan(-30);
    const into = { ...low, launch: 0.22 };
    expect(simulate({ ground: ground(), cup: NO_CUP, trees }, TEE, into).end[2]).toBeGreaterThan(simulate({ ground: ground(), cup: NO_CUP }, TEE, into).end[2] + 5);
});

test("the ball rests on the ground, not in it", () => {
    expect(play(ground(), "wood").end[1]).toBeCloseTo(BALL.radius, 3);
});
