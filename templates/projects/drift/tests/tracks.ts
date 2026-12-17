import { TrackSpec } from "../Files/Scripts/rules/trackLine";

export type Theme = "city" | "desert" | "snow";
export interface TestTrack extends TrackSpec { name: string; theme: Theme }

/** How the ground past the kerbs holds the tyres. */
const OFF = { city: { grip: 0.6, drag: 260 }, desert: { grip: 0.55, drag: 330 }, snow: { grip: 0.5, drag: 220 } };

const track = (name: string, theme: Theme, width: number, points: [number, number][]): TestTrack =>
    ({ name, theme, width, kerb: 1.2, runoff: 6, off: OFF[theme], points });

/** The roads of the six scenes. */
export const TRACKS: TestTrack[] = [
    track("Neon Avenue", "city", 14, [
        [0, 0], [140, 0], [175, 10], [190, 40], [190, 100], [175, 130], [140, 140], [100, 140], [80, 160], [60, 190], [20, 200],
        [-20, 190], [-40, 160], [-45, 60], [-35, 20]]),
    track("Night Harbor", "city", 14, [
        [0, 0], [100, 0], [130, -20], [170, -20], [200, 0], [210, 40], [190, 70], [150, 80], [120, 110], [120, 160], [90, 190],
        [40, 190], [10, 160], [0, 110], [-30, 80], [-30, 30]]),
    track("Golden Dunes", "desert", 15, [
        [0, 0], [160, 0], [230, 40], [250, 110], [210, 170], [140, 180], [90, 150], [40, 170], [-20, 150], [-50, 90], [-40, 30]]),
    track("Red Canyon", "desert", 15, [
        [0, 0], [120, -10], [180, 20], [205, 80], [175, 125], [115, 120], [75, 145], [80, 200], [40, 240], [-20, 230], [-50, 180],
        [-30, 120], [-60, 70], [-40, 20]]),
    track("Frozen Peak", "snow", 13, [
        [0, 0], [100, 0], [140, 30], [130, 70], [90, 80], [70, 110], [90, 150], [140, 160], [170, 200], [140, 240], [80, 240],
        [30, 210], [-10, 160], [-30, 100], [-20, 40]]),
    track("White Valley", "snow", 13, [
        [0, 0], [130, 0], [170, 30], [160, 80], [110, 100], [60, 90], [30, 120], [50, 170], [110, 180], [160, 210], [150, 260],
        [90, 280], [20, 260], [-30, 210], [-50, 140], [-40, 70], [-30, 20]]),
];

/** And each of them the other way round, as the cups have them. */
export const ALL_TRACKS: TestTrack[] = TRACKS.flatMap((one) => {
    const [first, ...rest] = one.points;
    return [one, { ...one, name: `${one.name} reversed`, points: [first, ...rest.reverse()] }];
});
