/** A neon bowling-alley look: dark glass, glowing edges. Sizes follow the game view, not the page. */
export const STYLE = `
.layer {
  --fg: #f6f1ff; --muted: #a9a3bd; --line: #3b3352; --panel: rgba(12, 9, 24, .78);
  --orange: #ff8a1f; --cyan: #2de2ff; --pink: #ff3ea5; --gold: #ffd23f;
  color: var(--fg); font: 15px/1.4 system-ui, sans-serif;
}
.display { font-weight: 900; font-style: italic; letter-spacing: .01em; }

.top { position: absolute; top: 10px; left: 16px; right: 16px; max-width: 560px; margin: 0 auto; }
.score { display: grid; grid-template-columns: repeat(9, 1fr) 1.45fr; background: var(--panel); border: 1px solid var(--line); border-left: 4px solid var(--player); border-radius: 8px; overflow: hidden; }
.frame { min-width: 0; border-right: 1px solid var(--line); }
.frame:last-child { border-right: 0; }
.frame.current { background: rgba(45, 226, 255, .14); box-shadow: inset 0 -2px 0 var(--cyan); }
.boxes { display: flex; justify-content: flex-end; height: 19px; }
.boxes span { width: 50%; max-width: 19px; font: 600 13px/19px system-ui, sans-serif; text-align: center; border-left: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.frame:last-child .boxes span { width: 33.3%; }
.total { min-height: 22px; font: 700 15px/22px system-ui, sans-serif; text-align: center; }
.players { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; margin: 6px 0; font-size: 12px; color: var(--muted); text-shadow: 0 1px 4px #000; }
.players .shown { color: var(--fg); font-weight: 600; }
.dot { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 50%; background: var(--player); }
.row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-top: 6px; }
.pins { display: grid; grid-template-columns: repeat(7, 12px); gap: 4px 0; padding: 6px 8px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; }
.pins i { width: 12px; height: 12px; border-radius: 50%; background: var(--fg); box-shadow: 0 0 6px rgba(255, 255, 255, .6); transition: background .2s, box-shadow .2s; }
.pins i.down { background: #3a3448; box-shadow: none; }
.turn { font-size: 13px; font-weight: 600; text-align: right; text-shadow: 0 1px 4px #000; }

.middle { position: absolute; left: 0; right: 0; text-align: center; }
.result { top: 36%; font-size: 40px; color: var(--gold); text-shadow: 0 0 10px rgba(255, 210, 63, .7), 0 2px 12px #000; opacity: 0; transform: scale(.9); transition: opacity .25s, transform .25s; }
.result.show { opacity: 1; transform: none; }
.result.great.show { font-size: 56px; color: var(--pink); text-shadow: 0 0 12px rgba(255, 62, 165, .9), 0 0 32px rgba(255, 62, 165, .5), 0 2px 12px #000; animation: pop .5s cubic-bezier(.2, 1.6, .4, 1); }
.result small { display: table; margin: 8px auto 0; padding: 3px 12px; font: 700 16px system-ui, sans-serif; color: var(--fg); text-shadow: none; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; }
@keyframes pop { from { opacity: 0; transform: scale(.4); } }
.banner { top: 28%; font-size: 26px; opacity: 0; text-shadow: 0 0 10px var(--player), 0 2px 12px #000; }
.banner.show { animation: banner 1.8s ease-out forwards; }
.banner::after { content: ''; display: block; width: 140px; height: 4px; margin: 10px auto 0; border-radius: 2px; background: var(--player); }
@keyframes banner { 0% { opacity: 0; transform: translateY(12px); } 15%, 75% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.replay { top: 190px; font-size: 14px; letter-spacing: .25em; color: var(--pink); text-shadow: 0 0 8px var(--pink); animation: blink 1.2s ease-in-out infinite; }
@keyframes blink { 50% { opacity: .35; } }

.thrown { bottom: 72px; font-size: 14px; font-weight: 600; }
.pill { display: inline-block; padding: 4px 12px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; }
.hint { bottom: 22px; font-size: 12px; color: var(--muted); }
.hint .pill { margin: 3px; }
.hint b { margin-right: 4px; color: var(--cyan); }
.pause { position: absolute; right: 14px; bottom: 100px; width: 44px; height: 44px; border-radius: 50%; background: var(--panel); border: 1px solid var(--cyan); font-weight: 800; letter-spacing: 1px; color: var(--cyan); }

.screen { position: absolute; inset: 0; display: grid; padding: 16px; overflow-y: auto; pointer-events: auto; background: rgba(7, 5, 13, .6); }
.card { width: min(100%, 380px); margin: auto; padding: 20px 18px; text-align: center; background: var(--panel); border: 1px solid rgba(45, 226, 255, .5); border-radius: 16px; box-shadow: 0 0 24px rgba(45, 226, 255, .18); backdrop-filter: blur(4px); }
.logo { margin: 0 0 14px; font-size: 34px; line-height: 1; color: var(--pink); text-shadow: 0 0 10px rgba(255, 62, 165, .9), 0 0 26px rgba(255, 62, 165, .45); }
.logo span { display: block; font-size: 22px; letter-spacing: .12em; color: var(--cyan); text-shadow: 0 0 10px rgba(45, 226, 255, .9); }
.card h2 { margin: 0 0 14px; font-size: 26px; color: var(--gold); }
.label { display: block; margin: 14px 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.choice { display: flex; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
.choice button { flex: 1; padding: 9px 4px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 0; border-left: 1px solid var(--line); }
.choice button:first-child { border-left: 0; }
.choice button.on { color: #07050d; background: var(--cyan); }
.choice button:disabled { opacity: .3; }
.about { min-height: 2.8em; margin: 8px 0 0; font-size: 13px; color: var(--muted); }
.names { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
.names input { width: 100%; padding: 7px 9px 7px 26px; font: inherit; font-size: 14px; color: var(--fg); pointer-events: auto; border: 1px solid var(--line); border-radius: 10px; background: rgba(255, 255, 255, .04) radial-gradient(circle at 13px 50%, var(--player) 4px, transparent 5px); }
.names input:focus { outline: none; border-color: var(--cyan); }
.main { display: block; width: 100%; margin-top: 18px; padding: 13px; font-size: 20px; font-weight: 800; color: #07050d; background: linear-gradient(90deg, var(--orange), var(--pink)); border: 0; border-radius: 14px; }
.ghost { display: block; width: 100%; margin-top: 10px; padding: 11px; font-weight: 700; background: transparent; border: 1px solid var(--line); border-radius: 14px; }
.toggles { display: flex; gap: 8px; margin-top: 16px; }
.toggles button { flex: 1; padding: 9px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 1px solid var(--line); border-radius: 12px; }
.toggles button.on { color: var(--cyan); border-color: var(--cyan); }
.rank { display: flex; align-items: center; padding: 8px 0; font-size: 17px; font-weight: 700; border-bottom: 1px solid var(--line); }
.rank em { margin-left: 8px; font-size: 12px; font-style: normal; color: var(--muted); }
.rank b { margin-left: auto; font-size: 22px; color: var(--gold); }
.marks { margin: 4px 0; font: 12px/1.3 ui-monospace, monospace; color: var(--muted); text-align: left; }
.record { margin: 10px 0 0; font-size: 14px; font-weight: 600; color: var(--cyan); }
.trail { position: absolute; inset: 0; width: 100%; height: 100%; }
@container (max-height: 520px) {
  .card { width: min(100%, 520px); padding: 12px 16px; }
  .logo { margin-bottom: 6px; font-size: 24px; }
  .label { margin: 8px 0 4px; }
  .about { min-height: 0; }
  .main { margin-top: 10px; padding: 10px; }
  .names { grid-template-columns: repeat(4, 1fr); }
  .hint { display: none; }
}
`;
