import { describe, it } from "node:test";
import { expect } from "./expect";
import { TextLevel } from "./textLevel";
import { BonusBlock } from "../Files/Scripts/level/BonusBlock";
import { Enemy } from "../Files/Scripts/enemies/Enemy";
import { Item } from "../Files/Scripts/items/Item";
import { MovingPlatform } from "../Files/Scripts/level/MovingPlatform";
import { FallingPlatform } from "../Files/Scripts/level/FallingPlatform";
import { POINTS } from "../Files/Scripts/rules/points";
import { SideCamera } from "../Files/Scripts/view/SideCamera";
import { Boss } from "../Files/Scripts/enemies/Boss";

const count = (events: string[], type: string) => events.filter((e) => e === type).length;

describe("coins and blocks", () => {
    it("takes the coins it touches", () => {
        const l = new TextLevel(["S.ooo....F", "##########"]);
        l.run({ right: true }, 1.2);
        expect(l.score._coins).toBe(3);
        expect(l.score._points).toBe(3 * POINTS.coin);
    });
    it("a bonus block gives one coin, once", () => {
        const l = new TextLevel([".....", "..?..", ".....", "..S.F", "#####"]);
        expect(count(l.jump(), "bump")).toBe(1);
        l.run({}, 1);
        l.jump();
        expect(l.score._coins).toBe(1);
    });
    it("big Bit breaks bricks, small Bit only bumps them", () => {
        const l = new TextLevel([".....", ".....", "..B..", ".....", ".....", "..S.F", "#####"]);
        l.jump();
        expect(l.level._grid.solid(2, 4)).toBe(true);
        l.power.takeBattery();
        l.run({}, 1);
        expect(l.jump().includes("break")).toBe(true);
        expect(l.level._grid.solid(2, 4)).toBe(false);
    });
    it("a block hit from below takes the coin on it", () => {
        const l = new TextLevel(["..o..", "..B..", ".....", "..S.F", "#####"]);
        l.jump();
        expect(l.score._coins).toBe(1);
    });
    it("a hundred coins give a life", () => {
        const l = new TextLevel(["S.oo.F", "######"]);
        l.score._coins = 99;
        expect(l.run({ right: true }, 1).includes("oneUp")).toBe(true);
        expect(l.score.lives).toBe(4);
    });
    it("a big coin stays taken after losing a life", () => {
        const l = new TextLevel(["S.$...^^^^^^^^F", "##############"]);
        l.run({ right: true }, 3);
        expect(l.game.stage).toBe("dead");
        while (l.game.stage === "dead") l.scene.update(1 / 60);
        expect(l.score._big).toEqual([true, false, false]);
        expect(l.run({ right: true }, 0.6).includes("big")).toBe(false);
    });
});

describe("enemies", () => {
    it("stomping a blob flattens it and bounces Bit", () => {
        const l = new TextLevel(["..........", "..........", "S...g....F", "##########"]);
        l.drop(4.5, 3);
        expect(l.run({ jump: true }, 1.5, () => count(l.events.map((e) => e.type), "stomp") > 0).includes("stomp")).toBe(true);
        expect(l.hero._body.vy).toBeGreaterThan(0);
        expect(l.score._points).toBe(POINTS.stomp);
    });
    it("walking into one costs a life", () => {
        const l = new TextLevel(["S.....g...F", "###########"]);
        expect(l.run({ right: true }, 3).includes("die")).toBe(true);
        expect(l.score.lives).toBe(2);
    });
    it("a beetle hides when stomped, and its shell knocks out the next enemy", () => {
        const l = new TextLevel(["...............", "...............", "S..k......g...F", "###############"]);
        l.drop(3.5, 3);
        l.run({}, 1.5, () => l.events.some((e) => e.type === "stomp"));
        const shell = l.all(Enemy).find((e) => e.className === "Beetle")!;
        expect(shell._body.h).toBe(0.6);
        l.drop(shell._body.x - 2, 1);
        const events = l.run({ right: true }, 2, () => l.events.some((e) => e.type === "kick"));
        expect(events.includes("kick")).toBe(true);
        expect(l.run({}, 2).includes("knock")).toBe(true);
        expect(l.hero._mood).toBe("play");
    });
    it("sleep until the camera is near", () => {
        const l = new TextLevel(["S.....................................g..F", "##########################################"]);
        const blob = l.all(Enemy)[0];
        l.run({}, 0.5);
        expect(blob._body.x).toBe(38.5);
        l.run({ right: true }, 5);
        expect(blob._body.x).toBeLessThan(38.4);
    });
});

describe("powers", () => {
    const boxed = ["............", "..!.........", "............", "..S........F", "############"];
    it("a battery comes out, slides away, and makes Bit big", () => {
        const l = new TextLevel(boxed);
        expect(l.jump().includes("item")).toBe(true);
        l.run({}, 0.7);
        l.run({ right: true, run: true }, 3, () => l.power.isBig);
        expect(l.power.isBig).toBe(true);
        expect(l.hero._body.h).toBe(1.5);
    });
    it("big Bit gets a thruster instead, which stays there", () => {
        const l = new TextLevel(boxed);
        l.power._power = "big";
        l.jump();
        l.run({}, 1.5);
        expect(l.all(Item)[0].className).toBe("Thruster");
        l.drop(2.5, 4);
        l.run({}, 0.5);
        expect(l.power._power).toBe("spark");
    });
    it("each press of run shoots one spark, which knocks out an enemy", () => {
        const l = new TextLevel(["............", "............", "..S.......gF", "############"]);
        l.power.takeThruster();
        expect(count(l.run({ run: true }, 0.3), "shoot")).toBe(1);
        expect(l.run({}, 1.5).includes("knock")).toBe(true);
    });
    it("a hit costs the power first, then a moment without harm", () => {
        const l = new TextLevel(["S.....g.......F", "###############"]);
        l.power.takeBattery();
        expect(l.run({ right: true }, 2, () => !l.power.isBig).includes("shrink")).toBe(true);
        l.run({}, 1);
        expect(l.hero._mood).toBe("play");
        expect(l.hero._body.h).toBe(0.9);
    });
    it("with the star, whatever is touched is knocked out", () => {
        const l = new TextLevel(["S....g..g.....F", "###############"]);
        l.power.takeStar();
        expect(count(l.run({ right: true }, 2), "knock")).toBe(2);
    });
});

describe("platforms", () => {
    it("one that travels carries Bit along", () => {
        const l = new TextLevel(["..........", "..===---..", "..........", "S........F", "##########"]);
        l.drop(3.5, 4.2);
        l.run({}, 0.3);
        const platform = l.all(MovingPlatform)[0]._state, apart = l.hero._body.x - platform.x;
        l.run({}, 1.5);
        expect(platform.x).toBeGreaterThan(3);
        expect(l.hero._body.x - platform.x).toBeCloseTo(apart, 3);
    });
    it("one that falls waits a moment", () => {
        const l = new TextLevel([".........", "..~~~....", ".........", "S.......F", "........."]);
        l.drop(3.5, 4.2);
        l.run({}, 0.3);
        expect(l.events.some((e) => e.type === "crumble")).toBe(true);
        expect(l.all(FallingPlatform)[0]._state.top).toBe(4);
        l.run({}, 0.6);
        expect(l.hero._body.y).toBeLessThan(4);
    });
});

describe("the run of a level", () => {
    const wait = (l: TextLevel) => { while (l.game.stage === "dead") l.scene.update(1 / 60); };
    it("the next try starts at the checkpoint, small and with everything back", () => {
        const l = new TextLevel(["S..Co..^^^...F", "##############"]);
        l.run({ right: true }, 3);
        expect(l.score.lives).toBe(2);
        wait(l);
        expect(l.hero._body.x).toBe(3.5);
        expect(l.run({ right: true }, 0.5).includes("coin")).toBe(true);
    });
    it("without lives it is over, and starting again gives them back", () => {
        const l = new TextLevel(["S..^^^^^^^...F", "##############"]);
        l.score.lives = 1;
        l.run({ right: true }, 3);
        wait(l);
        expect(l.game.stage).toBe("over");
        l.game.begin(true);
        expect(l.score.lives).toBe(3);
    });
    it("running out of time costs a life", () => {
        const l = new TextLevel(["S........F", "##########"]);
        l.score._secondsLeft = 0.05;
        l.run({}, 0.2);
        expect(l.hero._mood).toBe("dead");
    });
    it("the flag pays for its height and the time left", () => {
        const l = new TextLevel(["S...F", "#####"]);
        l.run({ right: true }, 2);
        expect(l.game.stage).toBe("clear");
        expect(l.score._points).toBe(100 + Math.ceil(l.score.secondsLeft) * POINTS.secondLeft);
        for (let t = 0; t < 4; t += 1 / 60) l.scene.update(1 / 60);
        expect(l.game.stage).toBe("done");
    });
    it("nothing moves while it is paused", () => {
        const l = new TextLevel(["S...o....F", "##########"]);
        l.game.pause();
        l.input = { ...l.input, right: true };
        for (let t = 0; t < 1; t += 1 / 60) l.scene.update(1 / 60);
        expect(l.hero._body.x).toBe(0.5);
    });
    it("a used block is full again in a new run", () => {
        const l = new TextLevel([".....", "..?..", ".....", "..S.F", "#####"]);
        l.jump();
        l.game.begin(true);
        l.jump();
        expect(l.score._coins).toBe(1);
        expect(l.all(BonusBlock).length).toBe(1);
    });
    it("the entrance shuts when the fight starts and the way opens when the boss is beaten", () => {
        const l = new TextLevel([".....H...........GG....", ".....H...........GG....", ".S...H.......M...GG..F.", "#######################", "#######################"]);
        l.run({ right: true }, 1.4);
        const boss = l.all(Boss)[0];
        expect(boss.fighting).toBe(true);
        expect(l.level._grid.solid(5, 2)).toBe(true);
        Object.assign(boss._state, { hits: 1, hurt: 0 });
        const b = boss._state.body;
        l.drop(b.x, b.y + b.h + 0.1);
        l.run({}, 0.2);
        expect(boss._state.mood).toBe("down");
        expect(l.level._grid.solid(5, 2)).toBe(false);
        expect(l.level._grid.solid(17, 2)).toBe(false);
    });
});

describe("the camera at the flag", () => {
    it("comes down with the hero from the top of the pole", () => {
        const rows = Array.from({ length: 12 }, () => ".".repeat(14)), l = new TextLevel([...rows, "S........F....", "##############"]);
        const camera = l.all(SideCamera)[0], height = () => camera.transform.worldPosition[1] - camera.rise;
        const start = height();
        l.drop(8.2, 9);
        l.run({ right: true }, 1);
        expect(l.game.stage).toBe("clear");
        expect(height() > start + 2).toBe(true);
        for (let t = 0; t < 5; t += 1 / 60) l.scene.update(1 / 60);
        expect(l.game.stage).toBe("done");
        expect(Math.abs(height() - start) < 0.3).toBe(true);
    });
});
