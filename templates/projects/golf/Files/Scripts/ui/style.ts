/** A sunny neon look: dark glass, lime and cyan. Sizes follow the game view, not the page. */
export const STYLE = `
.layer {
  --fg: #f6f1ff; --muted: #a9a3bd; --line: #3b3352; --panel: rgba(12, 9, 24, .78);
  --orange: #ff8a1f; --cyan: #2de2ff; --pink: #ff3ea5; --gold: #ffd23f; --lime: #9dff3f;
  color: var(--fg); font: 15px/1.4 system-ui, sans-serif;
}
.display { font-weight: 900; font-style: italic; letter-spacing: .01em; }
.overlay { position: absolute; inset: 0; width: 100%; height: 100%; }

.top { position: absolute; top: 10px; left: 14px; right: 14px; display: flex; justify-content: space-between; gap: 8px; }
.group { display: flex; flex-wrap: wrap; gap: 6px; } .group.end { justify-content: flex-end; }
.chip { padding: 4px 11px; font-size: 13px; font-weight: 600; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; white-space: nowrap; }
.chip b { margin-right: 6px; font-size: 11px; color: var(--gold); }
.chip.hole { color: var(--lime); }
.chip.player { border-left: 4px solid var(--player); }
.wind i { display: inline-block; margin-right: 6px; font-style: normal; font-weight: 800; color: var(--cyan); transition: transform .3s; }

.clubs { position: absolute; left: 14px; bottom: 22px; display: flex; align-items: center; gap: 6px; }
.clubs button { width: 40px; height: 40px; font-size: 20px; color: var(--cyan); background: var(--panel); border: 1px solid var(--cyan); border-radius: 50%; }
.club { min-width: 96px; padding: 6px 12px; text-align: center; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; }
.club b { display: block; font-size: 14px; } .club span { font-size: 11px; color: var(--muted); }
.power { position: absolute; right: 16px; top: 28%; height: 42%; display: flex; gap: 10px; opacity: 0; transition: opacity .2s; }
.power.show { opacity: 1; }
.power span { align-self: center; font-size: 15px; color: var(--gold); text-shadow: 0 1px 4px #000; }
.power div { position: relative; width: 16px; overflow: hidden; background: var(--panel); border: 1px solid var(--line); border-radius: 9px; }
.power i { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(0deg, var(--cyan), var(--gold) 70%, var(--pink)); }
.map { position: absolute; right: 14px; bottom: 22px; padding: 8px 16px; font-size: 13px; color: var(--cyan); background: var(--panel); border: 1px solid var(--cyan); border-radius: 18px; }
.map.on { color: #07050d; background: var(--cyan); }

.middle { position: absolute; left: 0; right: 0; text-align: center; }
.result { top: 28%; font-size: 38px; color: var(--gold); text-shadow: 0 0 10px rgba(255, 210, 63, .7), 0 2px 12px #000; opacity: 0; transform: scale(.9); transition: opacity .25s, transform .25s; }
.result.show { opacity: 1; transform: none; }
.result.great.show { font-size: 52px; color: var(--pink); text-shadow: 0 0 12px rgba(255, 62, 165, .9), 0 0 32px rgba(255, 62, 165, .5), 0 2px 12px #000; animation: pop .5s cubic-bezier(.2, 1.6, .4, 1); }
.result small { display: table; margin: 8px auto 0; padding: 3px 12px; font: 700 16px system-ui, sans-serif; color: var(--fg); text-shadow: none; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; }
@keyframes pop { from { opacity: 0; transform: scale(.4); } }
.intro { top: 20%; font-size: 40px; opacity: 0; transition: opacity .4s; text-shadow: 0 0 12px rgba(45, 226, 255, .8), 0 2px 12px #000; }
.intro.show { opacity: 1; }
.intro small { display: block; font-size: 15px; letter-spacing: .1em; color: var(--gold); }
.banner { top: 28%; font-size: 26px; opacity: 0; text-shadow: 0 0 10px var(--player), 0 2px 12px #000; }
.banner.show { animation: banner 1.8s ease-out forwards; }
.banner::after { content: ''; display: block; width: 140px; height: 4px; margin: 10px auto 0; border-radius: 2px; background: var(--player); }
@keyframes banner { 0% { opacity: 0; transform: translateY(12px); } 15%, 75% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.pill { display: inline-block; padding: 4px 12px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; }
.hint { bottom: 76px; font-size: 12px; color: var(--muted); }
.hint .pill { margin: 3px; }
.hint b { margin-right: 4px; color: var(--cyan); }
.pause { position: absolute; right: 14px; bottom: 72px; width: 44px; height: 44px; border-radius: 50%; background: var(--panel); border: 1px solid var(--cyan); font-weight: 800; letter-spacing: 1px; color: var(--cyan); }

.screen { position: absolute; inset: 0; display: grid; padding: 16px; overflow-y: auto; pointer-events: auto; background: rgba(7, 5, 13, .6); }
.card { width: min(100%, 380px); margin: auto; padding: 20px 18px; text-align: center; background: var(--panel); border: 1px solid rgba(157, 255, 63, .5); border-radius: 16px; box-shadow: 0 0 24px rgba(157, 255, 63, .18); backdrop-filter: blur(4px); }
.logo { margin: 0 0 14px; font-size: 34px; line-height: 1; color: var(--lime); text-shadow: 0 0 10px rgba(157, 255, 63, .8), 0 0 26px rgba(157, 255, 63, .4); }
.logo span { display: block; font-size: 22px; letter-spacing: .12em; color: var(--cyan); text-shadow: 0 0 10px rgba(45, 226, 255, .9); }
.card h2 { margin: 0 0 14px; font-size: 26px; color: var(--gold); }
.label { display: block; margin: 14px 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.choice { display: flex; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
.choice button { flex: 1; padding: 9px 4px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 0; border-left: 1px solid var(--line); }
.choice button:first-child { border-left: 0; }
.choice button.on { color: #07050d; background: var(--lime); }
.choice button:disabled { opacity: .3; }
.about { min-height: 2.8em; margin: 8px 0 0; font-size: 13px; color: var(--muted); }
.names { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
.names input { width: 100%; padding: 7px 9px 7px 26px; font: inherit; font-size: 14px; color: var(--fg); pointer-events: auto; border: 1px solid var(--line); border-radius: 10px; background: rgba(255, 255, 255, .04) radial-gradient(circle at 13px 50%, var(--player) 4px, transparent 5px); }
.names input:focus { outline: none; border-color: var(--cyan); }
.main { display: block; width: 100%; margin-top: 18px; padding: 13px; font-size: 20px; font-weight: 800; color: #07050d; background: linear-gradient(90deg, var(--lime), var(--cyan)); border: 0; border-radius: 14px; }
.ghost { display: block; width: 100%; margin-top: 10px; padding: 11px; font-weight: 700; background: transparent; border: 1px solid var(--line); border-radius: 14px; }
.toggles { display: flex; gap: 8px; margin-top: 16px; }
.toggles button { flex: 1; padding: 9px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 1px solid var(--line); border-radius: 12px; }
.toggles button.on { color: var(--cyan); border-color: var(--cyan); }
.rank { display: flex; align-items: center; padding: 8px 0; font-size: 17px; font-weight: 700; border-bottom: 1px solid var(--line); }
.rank em { margin-left: 8px; font-size: 12px; font-style: normal; color: var(--muted); }
.rank b { margin-left: auto; font-size: 22px; color: var(--gold); }
.record { margin: 10px 0 0; font-size: 14px; font-weight: 600; color: var(--cyan); }
.dot { display: inline-block; width: 9px; height: 9px; margin-right: 8px; border-radius: 50%; background: var(--player); }
.card.wide { width: min(100%, 640px); } .scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { padding: 6px 4px; text-align: center; white-space: nowrap; border-bottom: 1px solid var(--line); }
td:first-child { text-align: left; font-weight: 700; } td:last-child { font-weight: 800; } td small { font-weight: 400; color: var(--muted); }
.par td { font-weight: 400; color: var(--muted); }
td.good { font-weight: 800; color: var(--lime); } td.bad { color: var(--orange); }
@container (max-height: 520px) {
  .card { width: min(100%, 520px); padding: 12px 16px; }
  .logo { margin-bottom: 6px; font-size: 24px; }
  .label { margin: 8px 0 4px; }
  .about { min-height: 0; }
  .main { margin-top: 10px; padding: 10px; }
  .names { grid-template-columns: repeat(4, 1fr); }
  .hint { display: none; }
  .result { top: 18%; }
}
`;
