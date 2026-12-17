// Where the side-on camera looks. It follows the hero with some slack, looks a
// little ahead, does not scroll back, and goes up and down only when the hero
// stands somewhere new or gets far from the middle.

export interface ViewTuning {
    /** How far the hero moves from the middle before the camera follows. */
    deadZone: number;
    /** How far ahead it looks at `leadSpeed`. */
    lead: number;
    leadSpeed: number;
    /** It looks this far above the feet. */
    above: number;
    followX: number;
    followY: number;
    /** Further than this from the height it looks at, the hero is followed in the air too. */
    bandY: number;
    /** The hero always sees this much ahead, or this share of half the width on narrow screens. */
    ahead: number;
    aheadShare: number;
    deadZoneShare: number;
}

export const VIEW_TUNING: ViewTuning = {
    deadZone: 1.2, lead: 3, leadSpeed: 9.5, above: 2.4, followX: 6, followY: 3, bandY: 3.5, ahead: 3.25, aheadShare: 1.3, deadZoneShare: 0.3,
};

export interface SideView {
    x: number;
    y: number;
    lead: number;
    /** It never looks left of this. */
    minX: number;
    goalY: number;
}

export interface Followed { x: number; y: number; vx: number; onGround: boolean }

export interface ViewLimits {
    halfWidth: number;
    levelWidth: number;
    /** The lowest height it looks at. */
    floorY?: number;
    /** How far above the middle the hero's head may go and still be under the HUD. */
    topRoom?: number;
    heroHeight?: number;
    /** It may scroll back, as when the hero rides a platform going back. */
    back?: boolean;
}

export function makeView(x: number, y: number, halfWidth: number, tuning = VIEW_TUNING): SideView {
    const middle = Math.max(x, halfWidth);
    return { x: middle, y: y + tuning.above, lead: 0, minX: middle, goalY: y + tuning.above };
}

export function followHero(view: SideView, hero: Followed, limits: ViewLimits, dt: number, tuning = VIEW_TUNING): void {
    followAcross(view, hero, limits, dt, tuning);
    const { floorY = -Infinity, topRoom = Infinity, heroHeight = 0.9 } = limits;
    const feet = Math.max(floorY, hero.y);
    if (hero.onGround || Math.abs(feet - view.goalY) > tuning.bandY) view.goalY = feet;
    view.y += (view.goalY - view.y) * (1 - Math.exp(-dt * tuning.followY));
    const over = hero.y + heroHeight - (view.y + topRoom);
    if (over > 0) {
        view.y += over;
        view.goalY = Math.max(view.goalY, view.y);
    }
}

function followAcross(view: SideView, hero: Followed, { halfWidth, levelWidth, back }: ViewLimits, dt: number, tuning: ViewTuning): void {
    const wanted = Math.max(-1, Math.min(1, hero.vx / tuning.leadSpeed)) * tuning.lead;
    view.lead += (wanted - view.lead) * (1 - Math.exp(-dt * 2));
    const focus = hero.x + view.lead;
    const slack = Math.min(tuning.deadZone, halfWidth * tuning.deadZoneShare);
    const goal = focus > view.x + slack ? focus - slack : focus < view.x - slack ? focus + slack : view.x;
    view.x += (goal - view.x) * (1 - Math.exp(-dt * tuning.followX));
    view.x = Math.max(view.x, hero.x + Math.min(tuning.ahead, halfWidth * tuning.aheadShare) - halfWidth);
    const maxX = Math.max(halfWidth, levelWidth - halfWidth);
    if (back) view.minX = Math.min(view.minX, view.x);
    view.minX = Math.max(view.minX, Math.min(view.x, maxX));
    view.x = Math.min(maxX, Math.max(view.minX, halfWidth, view.x));
}
