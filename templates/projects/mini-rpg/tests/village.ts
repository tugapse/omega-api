// The village map, row by row from the top: the builder (build.mjs) makes the scene from it, and the tests check it.
// Ground:   . grass   , flowers   ; tall grass   = path   ~ water   H bridge   : forest floor
// Blocks:   T tree   t forest tree   # wall   ^ roof   D door   - fence   R rock   b bush   W well
// Things:   P hero   E elder   V villager   M mushroom   S slime   C coin   h heart   G gate   K chest

export const VILLAGE: string[] = [
    "TTTTTTTTTTTTTTTTTTTTTttttttttttttttttttttttttttt",
    "T....................~~~.::::::::::::::::::::::t",
    "T......,;..........C.~~~.:t:::::tR:t:R:::::t:t:t",
    "T.;.....;.==.........~~~.:::::::::t:::t::t:t:t:t",
    "T..^^^^^..==..^^^^^,.~~~.::C:::::::::::::::::C:t",
    "T..^^^^^..==..^^^^^..~~~.:::::tt:t::::R::t:t:::t",
    "T..##D##..==..##D##..~~~.:R::::t:M:t:t::::t::::t",
    "T....=....==....=...,~~~.:::R:tt:::::t::::::t::t",
    "T..,.=....==....=....~~~.:::R::::R:::::::t:::::t",
    "T..........=....=....~~~.::::::::::::::::M:::::t",
    "T....,....==,..;=V.b.~~~.::::::S:::::::::t:R:::t",
    "T.........==....=..b.~~~.:::::::t::::::::t:::::t",
    "T.b.;..========.=....~~~.:::::::::::::::::::t::t",
    "T.b....==E===W=.=..,.~~~.::::::::::::::::::h:R:t",
    "T......========.=,,..~~~.::::::::::::::::::::::t",
    "T====================HHH=====::t::::S:::::::C::t",
    "T=====P==============HHH=====:::::::::::S::::::t",
    "T......========......~~~.:::::::t:t::::::::::::t",
    "T...;,.========...b..~~~.::::::tt::::::::::::::t",
    "T..,...========.,.,;.~~~.::::::::::::::::::::::t",
    "T.........=======....~~~.:t::::::::::::::::::t:t",
    "T..^^^^^..==.---G---.~~~.:::::R:Rt::tt:::t:::::t",
    "T.,^^^^^..==.-,,,,,-.~~~.:::::t::::::::M:t:::::t",
    "T..##D##..==.-,,,,,-.~~~.:::::::::S::R::::::R::t",
    "T....=....==.-,,,,,-.~~~.:::t:t::::R:::::::::::t",
    "T....=....==.-,,K,,-.~~~.::t:::::::::t::::S::::t",
    "T....=======.-,,,,,-.~~~.:::::M::::::t::t::::::t",
    "T.........==.-,,,,,-.~~~.:t:C:::::::::::::::M::t",
    "T.......b.==.-------.~~~.:::t:R::R:::::::::::::t",
    "T..C.....b......,....~~~.:::::::::::::CtR::::::t",
    "T.;................,.~~~.::::::::::::::::::::::t",
    "TTTTTTTTTTTTTTTTTTTTTttttttttttttttttttttttttttt",
];

/** The tile of each ground or block letter (the numbers of Textures/tiles.png). */
export const TILE_OF: Record<string, number> = {
    ".": 0, ",": 1, "=": 2, "~": 3, "T": 4, "#": 5, "^": 6, "-": 7, "H": 8, ":": 9, "R": 10, "b": 11, "D": 12, ";": 13, "W": 14, "t": 15,
};

/** What a thing stands on. */
const GROUND_UNDER: Record<string, string> = { P: "=", E: "=", V: "=", G: "=", K: ",", M: ":", S: ":", h: ":", C: "." };

export interface Thing {
    letter: string;
    /** The cell, counted from the bottom-left. */
    x: number;
    y: number;
}

export interface Village {
    width: number;
    height: number;
    /** tiles[y * width + x], y = 0 the bottom row. */
    tiles: number[];
    things: Thing[];
}

export function readVillage(rows: string[] = VILLAGE): Village {
    const height = rows.length, width = rows[0].length;
    const tiles: number[] = new Array(width * height).fill(0);
    const things: Thing[] = [];
    rows.forEach((row, r) => {
        if (row.length !== width) throw new Error(`Row ${r} is ${row.length} long, not ${width}.`);
        const y = height - 1 - r;
        [...row].forEach((letter, x) => {
            let ground = letter;
            if (!(letter in TILE_OF)) {
                if (!(letter in GROUND_UNDER)) throw new Error(`Unknown letter "${letter}" at ${x}, ${y}.`);
                things.push({ letter, x, y });
                ground = GROUND_UNDER[letter] === ":" && x < 24 ? "." : GROUND_UNDER[letter];
            }
            tiles[y * width + x] = TILE_OF[ground];
        });
    });
    return { width, height, tiles, things };
}
