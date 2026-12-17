import { test } from "node:test";
import { GolfMatch, MAX_STROKES } from "../Files/Scripts/rules/match";
import { holeScenes, modeOf, RANGE_BALLS } from "../Files/Scripts/rules/modes";
import { judgeNearest, judgeRange, judgeStroke } from "../Files/Scripts/rules/outcome";
import { ringPoints } from "../Files/Scripts/rules/rings";
import { Round } from "../Files/Scripts/rules/Round";
import { formatToPar, scoreName } from "../Files/Scripts/rules/score";
import { expect } from "./expect";

const HOLES = Array.from({ length: 9 }, (_, i) => `Hole ${i + 1}`);

test("everyone plays a hole before the next one", () => {
    const match = new GolfMatch(["Ana", "Rui"], 2);
    match.pars.push(4, 3);
    expect(match.finish(5)).toBe("player");
    expect(match.finish(4)).toBe("turn");
    expect(match.finish(2)).toBe("player");
    expect(match.finish(3)).toBe("over");
    expect(match.isOver).toBe(true);
    expect(match.toPar(match.players[0])).toBe(0);
    expect(match.ranking()[0].name).toBe("Ana");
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
