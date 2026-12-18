import { describe, test } from "node:test";
import { Championship } from "../Files/Scripts/rules/Championship";
import { CUPS, placeOf, POINTS, spreadPace } from "../Files/Scripts/rules/cups";
import { driftMedal, lapMedal } from "../Files/Scripts/rules/medals";
import { Progress } from "../Files/Scripts/rules/Progress";
import { Session } from "../Files/Scripts/rules/Session";
import { expect } from "./expect";
import { TRACKS } from "./tracks";

function progress(): Progress {
    const kept = new Map<string, string>();
    return new Progress({
        get: <T>(key: string, fallback: T) => (kept.has(key) ? JSON.parse(kept.get(key)!) as T : fallback),
        set: (key: string, value: unknown) => void kept.set(key, JSON.stringify(value)),
    });
}

describe("progress", () => {
    test("gives medals for a lap and for drift points by the length of the track", () => {
        expect([0, 36, 35, 30, 26].map((lap) => lapMedal(780, lap))).toEqual([0, 0, 1, 2, 3]);
        expect([999, 2000, 4000].map((points) => driftMedal(1000, points))).toEqual([0, 2, 3]);
    });

    test("keeps the best of each track and tells the new medals", () => {
        const p = progress();
        expect(p.recordRace("Neon Avenue", 780, 34, 700)).toEqual({ lap: 1, drift: 0 });
        expect(p.recordRace("Neon Avenue", 780, 40, 1000)).toEqual({ lap: 0, drift: 1 });
        expect(p.track("Neon Avenue")).toEqual({ lap: 34, points: 1000, lapMedal: 1, driftMedal: 1 });
        expect(p.recordRace("Neon Avenue", 780, 25, 0)).toEqual({ lap: 3, drift: 0 });
        expect(p.medals).toBe(4);
    });

    test("opens a cup with a podium in the one before, and keeps the best place", () => {
        const p = progress();
        expect(p.isCupOpen(0)).toBe(true);
        p.recordCup("City Cup", 5);
        expect(p.isCupOpen(1)).toBe(false);
        p.recordCup("City Cup", 3);
        p.recordCup("City Cup", 4);
        expect(p.cupPlace("City Cup")).toBe(3);
        expect(p.isCupOpen(1)).toBe(true);
    });
});

describe("championship", () => {
    test("every cup races on tracks that exist, and the cups get harder", () => {
        for (const cup of CUPS) {
            expect(cup.races).toHaveLength(3);
            for (const race of cup.races) {
                expect(TRACKS.some((track) => track.name === race.scene)).toBe(true);
                expect(placeOf(race.scene)).toBe(cup.place);
            }
            expect(cup.cars).toHaveLength(5);
            expect(spreadPace(cup.pace)[4]).toBeCloseTo(cup.pace[1]);
        }
        expect(CUPS[2].pace[0]).toBeGreaterThan(CUPS[0].pace[0]);
    });

    test("adds points by place; between equals the better last race wins", () => {
        const cup = new Championship(0);
        cup.add([1, 0, 2, 3, 4, 5]);
        cup.add([0, 1, 2, 3, 4, 5]);
        expect(cup.points[0]).toBe(POINTS[1] + POINTS[0]);
        expect(cup.table().slice(0, 2)).toEqual([0, 1]);
        expect(cup.place).toBe(1);
        expect(cup.race).toEqual({ scene: "Neon Avenue", reversed: true });
        expect(cup.isOver).toBe(false);
        cup.add([5, 4, 3, 2, 1, 0]);
        expect(cup.isOver).toBe(true);
    });

    test("a session arrives once, and only at its own scene", () => {
        new Session("race", "Red Canyon", false, "Pebble").travel();
        expect(Session.arrive("Golden Dunes")).toBeNull();
        const session = new Session("race", "Red Canyon", false, "Pebble");
        session.travel();
        expect(Session.arrive("Red Canyon") === session).toBe(true);
        expect(Session.arrive("Red Canyon")).toBeNull();
    });
});
