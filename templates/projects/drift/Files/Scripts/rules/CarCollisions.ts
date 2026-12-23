import { CarState } from "./CarState";

/** Knocks between cars. Each car is two circles, one at the front and one at the back. */
export class CarCollisions {
    /** Each circle's radius (m), and how far it is from the car's middle along its nose (m). */
    static readonly RADIUS = 0.95;
    static readonly ALONG = 0.85;
    /** How much of the closing speed bounces back. */
    static readonly BOUNCE = 0.3;

    /**
     * Pushes overlapping cars apart, by their mass, and bounces them.
     * Returns, for each car, the speed (m/s) of the hardest knock it took.
     */
    static resolve(cars: readonly CarState[]): number[] {
        const hits = cars.map(() => 0);
        for (let i = 0; i < cars.length; i++) {
            for (let j = i + 1; j < cars.length; j++) {
                const closing = CarCollisions.knock(cars[i], cars[j]);
                hits[i] = Math.max(hits[i], closing);
                hits[j] = Math.max(hits[j], closing);
            }
        }
        return hits;
    }

    /** The two cars apart; returns how fast they hit (0 when they did not). */
    private static knock(a: CarState, b: CarState): number {
        if (Math.abs(a.x - b.x) > 5 || Math.abs(a.y - b.y) > 5) return 0;
        let hardest = 0;
        for (const [ax, ay] of CarCollisions.circles(a)) {
            for (const [bx, by] of CarCollisions.circles(b)) {
                const dx = bx - ax, dy = by - ay, distance = Math.hypot(dx, dy), touching = CarCollisions.RADIUS * 2;
                if (distance >= touching || distance < 1e-6) continue;
                const nx = dx / distance, ny = dy / distance;
                const total = a.spec.mass + b.spec.mass;
                const shareA = b.spec.mass / total, shareB = a.spec.mass / total;
                // Apart, the lighter car moving more.
                const overlap = touching - distance;
                a.x -= nx * overlap * shareA;
                a.y -= ny * overlap * shareA;
                b.x += nx * overlap * shareB;
                b.y += ny * overlap * shareB;
                // A bounce along the line between them.
                const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
                if (closing <= 0) continue;
                const kick = (1 + CarCollisions.BOUNCE) * closing;
                a.vx -= nx * kick * shareA;
                a.vy -= ny * kick * shareA;
                b.vx += nx * kick * shareB;
                b.vy += ny * kick * shareB;
                hardest = Math.max(hardest, closing);
            }
        }
        return hardest;
    }

    private static circles(car: CarState): [number, number][] {
        const along = CarCollisions.ALONG, cos = Math.cos(car.heading), sin = Math.sin(car.heading);
        return [
            [car.x + cos * along, car.y + sin * along],
            [car.x - cos * along, car.y - sin * along],
        ];
    }
}
