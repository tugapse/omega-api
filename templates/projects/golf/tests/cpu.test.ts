import { test } from "node:test";
import { hit, isMoving, restingBall, stepBall } from "../Files/Scripts/rules/ballFlight";
import { clubOf, lieFactor, shotFor } from "../Files/Scripts/rules/clubs";
import { CpuPlan, CpuSkill, thinkShot } from "../Files/Scripts/rules/cpu";
import { HoleMap } from "../Files/Scripts/rules/HoleMap";
import { MAX_STROKES } from "../Files/Scripts/rules/match";
import { dropSpot, Spot } from "../Files/Scripts/rules/surfaces";
import { expect } from "./expect";
import { ground, seeded } from "./ground";

/** A par 4 of 300 m, with a lake across it and sand beside the green. */
const HOLE: HoleMap = {
    field: {
        cup: { x: 0, z: -300 },
        ground: ground((x, z) => {
            if (Math.hypot(x, z + 300) < 14) return "green";
            if (Math.hypot(x, z) < 5) return "tee";
            if (z < -215 && z > -235) return "water";
            if (Math.hypot(x - 22, z + 300) < 6) return "sand";
            return Math.abs(x) < 17 ? "fairway" : "rough";
        }, 0.004, 0.002),
    },
    fairway: [{ x: 0, z: -190 }, { x: 0, z: -285 }],
};

/** Plans a shot in one go; the game spreads it over frames. */
function planShot(skill: CpuSkill, hole: HoleMap, from: Spot, random: () => number): CpuPlan {
    const thinking = thinkShot(skill, hole, from, random);
    for (;;) {
        const step = thinking.next();
        if (step.done) return step.value;
    }
}

function playHole(skill: CpuSkill, seed: number): number {
    const { field } = HOLE, random = seeded(seed);
    let ball = restingBall(field.ground, { x: 0, z: 0 });
    for (let strokes = 1; ; strokes++) {
        const from = { x: ball.pos[0], z: ball.pos[2] };
        const { club, aim, swing } = planShot(skill, HOLE, from, random);
        const shot = shotFor(clubOf(club), swing.power, aim, swing.curve);
        shot.speed *= lieFactor(field.ground.surface(from.x, from.z), club);
        hit(ball, shot);
        while (isMoving(ball)) stepBall(ball, field);
        if (ball.phase === "holed" || strokes >= MAX_STROKES) return strokes;
        if (ball.phase === "water") ball = restingBall(field.ground, dropSpot(field.ground, from, { x: ball.pos[0], z: ball.pos[2] }));
        else if (ball.phase === "out") ball = restingBall(field.ground, from);
        else continue;
        strokes++;
    }
}

test("a better computer takes fewer strokes", () => {
    const average = (skill: CpuSkill) => [3, 14, 15, 92].reduce((sum, seed) => sum + playHole(skill, seed), 0) / 4;
    const easy = average("easy"), hard = average("hard");
    expect(hard).toBeLessThan(easy);
    expect(hard).toBeLessThan(5.5);
});
