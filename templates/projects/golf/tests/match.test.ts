import { test } from "node:test";
import { GolfMatch, MAX_STROKES } from "../Files/Scripts/rules/match";
import { holeScenes, modeOf, RANGE_BALLS } from "../Files/Scripts/rules/modes";
import { judgeNearest, judgeRange, judgeStroke } from "../Files/Scripts/rules/outcome";
import { ringPoints } from "../Files/Scripts/rules/rings";
import { Round } from "../Files/Scripts/rules/Round";
import { formatToPar, scoreName } from "../Files/Scripts/rules/score";
import { expect } from "./expect";

const HOLES = Array.from({ length: 9 }, (_, i) => `Hole ${i + 1}`);

/** The current player's ball stops so many metres from the flag, after so many strokes. */
function leave(match: GolfMatch, metresLeft: number, strokes = 1): void {
    match.leaveBall({ spot: { x: 0, z: -metresLeft }, metresLeft, strokes });
}

test("everyone plays a first shot in order, then the farthest from the flag", () => {
    const match = new GolfMatch(["Ana", "Rui", "Eva"], 1);
    leave(match, 80);
    expect(match.player.name).toBe("Rui");
    leave(match, 120);
    expect(match.player.name).toBe("Eva");
    expect(match.lie).toBeUndefined();
    leave(match, 40);
    expect(match.player.name).toBe("Rui");
    expect(match.lie!.strokes).toBe(1);
    // Still the farthest: again.
    leave(match, 95, 2);
    expect(match.player.name).toBe("Rui");
    leave(match, 60, 3);
    expect(match.player.name).toBe("Ana");
    expect(match.waiting.map(({ player }) => player).join()).toBe("1,2");
});

test("as far as each other, the first of the list plays", () => {
    const match = new GolfMatch(["Ana", "Rui"], 1);
    leave(match, 50);
    leave(match, 50);
    expect(match.player.name).toBe("Ana");
});

test("who is in the cup waits for the others", () => {
    const match = new GolfMatch(["Ana", "Rui", "Eva"], 2);
    // A hole in one, before the others have played.
    expect(match.finish(1)).toBe("player");
    leave(match, 30);
    leave(match, 10);
    expect(match.player.name).toBe("Rui");
    expect(match.finish(2)).toBe("player");
    expect(match.player.name).toBe("Eva");
    expect(match.waiting).toHaveLength(0);
    expect(match.finish(3)).toBe("turn");
});

test("the best on a hole starts the next one", () => {
    const match = new GolfMatch(["Ana", "Rui", "Eva"], 3);
    const names = () => Array.from({ length: 3 }, () => {
        const { name } = match.player;
        leave(match, 100);
        return name;
    }).join();
    const finish = (scores: Record<string, number>) => { while (match.finish(scores[match.player.name]) === "player"); };
    expect(names()).toBe("Ana,Rui,Eva");
    finish({ Ana: 5, Rui: 4, Eva: 3 });
    expect(names()).toBe("Eva,Rui,Ana");
    // The same strokes: the order they had.
    finish({ Ana: 4, Rui: 4, Eva: 6 });
    expect(names()).toBe("Rui,Ana,Eva");
});

test("where one shot is a turn the order stays", () => {
    const match = new GolfMatch(["Ana", "Rui"], 2, "metres");
    match.finish(20);
    expect(match.finish(3)).toBe("turn");
    expect(match.player.name).toBe("Ana");
});

test("a match adds up", () => {
    const match = new GolfMatch(["Ana", "Rui"], 2);
    match.pars.push(4, 3);
    expect(match.finish(5)).toBe("player");
    expect(match.finish(4)).toBe("turn");
    expect(match.player.name).toBe("Rui");
    expect(match.finish(3)).toBe("player");
    expect(match.finish(3)).toBe("over");
    expect(match.isOver).toBe(true);
    expect(match.toPar(match.players[1])).toBe(0);
    expect(match.ranking()[0].name).toBe("Rui");
});

test("a hole never costs more than the limit, and points win high", () => {
    const strokes = new GolfMatch(["Ana"], 1);
    strokes.finish(14);
    expect(strokes.total(strokes.player)).toBe(MAX_STROKES);
    const range = new GolfMatch(["Ana"], 1, "points", "easy");
    range.finish(25);
    range.finish(50);
    expect(range.ranking()[0].name).toBe("Computer");
});

test("the modes pick their scenes", () => {
    expect(holeScenes(["Clubhouse", "Hole 10", "Hole 2", "Hole 1"]).join()).toBe("Hole 1,Hole 2,Hole 10");
    expect(modeOf("round").stops(HOLES).length).toBe(9);
    expect(modeOf("short").stops(HOLES).length).toBe(3);
    expect(modeOf("range").stops(HOLES).length).toBe(RANGE_BALLS);
    const nearest = modeOf("nearest").stops(HOLES);
    expect(nearest.map((stop) => stop.scene).join()).toBe("Hole 2,Hole 6,Hole 1");
    expect(nearest[2].from).toBe("approach");
});

test("a round goes with the players to its next scene, once", () => {
    const mode = modeOf("short"), round = new Round({ mode, names: ["Ana"] }, mode.stops(HOLES));
    round.match.finish(4);
    round.travel();
    expect(Round.arrive("Hole 2")).toBe(round);
    expect(Round.arrive("Hole 2")).toBe(null);
    round.travel();
    expect(Round.arrive("Hole 7")).toBe(null);
});

test("scores have names, and rings have points", () => {
    expect(scoreName(1, 3)).toBe("Hole in one!");
    expect(scoreName(3, 4)).toBe("Birdie!");
    expect(scoreName(9, 4)).toBe("+5");
    expect(formatToPar(-2)).toBe("−2");
    expect(formatToPar(0)).toBe("par");
    const targets = [{ x: 0, z: -70 }, { x: 0, z: -130 }];
    expect(ringPoints(targets, { x: 2, z: -70 })).toBe(50);
    expect(ringPoints(targets, { x: 0, z: -118 })).toBe(10);
    expect(ringPoints(targets, { x: 40, z: -100 })).toBe(0);
});

test("what a shot means", () => {
    const shot = { phase: "rest", lie: "fairway", length: 150, left: 120 } as const;
    expect(judgeStroke(shot, 1, 4)).toMatchObject({ title: "Fairway", score: 1, done: false, next: "here" });
    expect(judgeStroke({ ...shot, phase: "water" }, 2, 4)).toMatchObject({ score: 3, done: false, next: "drop" });
    expect(judgeStroke({ ...shot, phase: "out" }, 9, 4)).toMatchObject({ score: MAX_STROKES, done: true });
    expect(judgeStroke({ ...shot, phase: "holed" }, 3, 4)).toMatchObject({ title: "Birdie!", joy: 2, score: 3, done: true });
    expect(judgeNearest({ ...shot, left: 2.34 })).toMatchObject({ score: 2.3, joy: 2 });
    expect(judgeNearest({ ...shot, phase: "water" }).score).toBe(30);
    expect(judgeRange(shot, 25)).toMatchObject({ title: "25 points", score: 25 });
});
