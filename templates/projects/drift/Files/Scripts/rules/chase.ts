import { Car, speedOf } from "./car";

/** Where the camera wants to look along: the nose, bent towards the motion at speed (never backwards). */
export function chaseDirection(car: Car, motion: number): number {
    const v = speedOf(car);
    if (v < 3) return car.heading;
    const way = Math.atan2(car.vy, car.vx);
    const diff = wrap(way - car.heading);
    // Going backwards: keep looking along the nose.
    if (Math.abs(diff) > Math.PI / 2) return car.heading;
    const k = motion * Math.min(1, (v - 3) / 10);
    return car.heading + diff * k;
}

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
