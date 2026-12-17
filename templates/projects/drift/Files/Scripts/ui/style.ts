/** A neon look: dark glass, orange and cyan. Sizes follow the game view, not the page. */
export const STYLE = `
.layer {
  --fg: #f6f1ff; --muted: #b9b3cd; --line: #3b3352; --panel: rgba(12, 9, 24, .78);
  --orange: #ff8a3d; --cyan: #2de2ff; --pink: #ff3ea5; --gold: #ffd23f; --teal: #26d9bf;
  color: var(--fg); font: 15px/1.4 system-ui, sans-serif;
}
.display { font-weight: 900; font-style: italic; letter-spacing: .01em; }

.numbers { position: absolute; top: 12px; left: 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 5px; }
.chip { padding: 4px 11px; font-size: 13px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; white-space: nowrap; }
.chip b { margin-left: 7px; color: var(--cyan); font-variant-numeric: tabular-nums; }
.chip.time b { font-size: 19px; color: var(--fg); }
.turbo { display: flex; align-items: center; gap: 8px; }
.turbo div { width: 90px; height: 8px; overflow: hidden; background: #2a2438; border-radius: 4px; }
.turbo i { display: block; width: 0; height: 100%; background: var(--cyan); transition: width .15s; }
.turbo.full i { background: var(--gold); box-shadow: 0 0 8px var(--gold); }
.turbo.on { border-color: var(--cyan); box-shadow: 0 0 12px var(--cyan); } .turbo.on i { background: var(--pink); }
.buttons { position: absolute; top: 12px; right: 14px; display: flex; gap: 8px; }
.buttons button { width: 42px; height: 42px; font-weight: 800; color: var(--cyan); background: var(--panel); border: 1px solid var(--cyan); border-radius: 50%; }

.dial { position: absolute; right: 16px; bottom: 16px; width: 132px; height: 132px; display: grid; place-items: center; background: var(--panel); border: 2px solid var(--line); border-radius: 50%; }
.dial::before { content: ""; position: absolute; inset: 8px; border-radius: 50%; opacity: .8; background: conic-gradient(from -120deg, var(--teal) 0deg, var(--gold) 170deg, var(--pink) 240deg, transparent 240deg); -webkit-mask: radial-gradient(circle, transparent 53px, #000 54px); mask: radial-gradient(circle, transparent 53px, #000 54px); }
.dial i { position: absolute; left: 50%; top: 14px; width: 3px; height: 52px; margin-left: -1.5px; background: var(--fg); border-radius: 2px; transform-origin: 50% 52px; box-shadow: 0 0 6px var(--cyan); }
.dial div { line-height: 1; text-align: center; } .dial b { font-size: 34px; text-shadow: 0 1px 4px #000; }
.dial small { display: block; margin-top: 3px; font-size: 11px; color: var(--muted); } .dial span { position: absolute; bottom: 14px; font-size: 14px; color: var(--gold); }

.drift { position: absolute; top: 18%; left: 0; right: 0; text-align: center; font-size: 22px; color: var(--orange); text-shadow: 0 0 14px rgba(255, 138, 61, .7), 0 2px 0 #0c0918; }
.drift b { display: block; font-size: 42px; line-height: 1.1; color: var(--fg); } .drift span { color: var(--gold); }
.drift small { display: block; font: 600 16px system-ui, sans-serif; color: var(--fg); }
.lights { position: absolute; top: 30%; left: 50%; display: flex; gap: 14px; padding: 12px 16px; transform: translateX(-50%); background: var(--panel); border: 1px solid var(--line); border-radius: 40px; }
.lights i { width: 40px; height: 40px; background: #2a2438; border: 2px solid #4a4160; border-radius: 50%; }
.lights .red { background: #ff2a4d; border-color: #ff8a9c; box-shadow: 0 0 18px #ff2a4d; } .lights .green { background: #36f08a; border-color: #a6ffcb; box-shadow: 0 0 18px #36f08a; }
.flash { position: absolute; top: 44%; left: 0; right: 0; text-align: center; font-size: 24px; color: var(--gold); text-shadow: 0 0 14px rgba(255, 210, 63, .6), 0 2px 0 #0c0918; }
.flash b { margin: 0 6px; font-size: 38px; color: var(--fg); } .flash small { color: var(--cyan); }

.touch div { touch-action: none; pointer-events: auto; }
.wheel { position: absolute; left: 0; bottom: 0; width: 45%; height: 62%; }
.wheel .pad { position: absolute; left: 18px; bottom: 22px; width: 168px; height: 70px; display: grid; place-items: center; font-size: 22px; color: var(--muted); word-spacing: 60px; pointer-events: none; background: var(--panel); border: 2px solid var(--line); border-radius: 35px; }
.wheel.down .pad { opacity: 0; } .knob { position: absolute; display: none; pointer-events: none !important; } .wheel.down .knob { display: block; }
.knob::after { content: ""; position: absolute; left: calc(var(--turn, 0px) - 26px); top: -26px; width: 52px; height: 52px; background: rgba(45, 226, 255, .3); border: 2px solid var(--cyan); border-radius: 50%; }
.touch .brake, .touch .drift { position: absolute; top: auto; left: auto; display: grid; place-items: center; background: var(--panel); border: 2px solid; border-radius: 50%; text-shadow: none; }
.touch .drift { right: 165px; bottom: 24px; width: 104px; height: 104px; font-size: 18px; color: var(--orange); }
.touch .brake { right: 184px; bottom: 140px; width: 66px; height: 66px; font-size: 12px; color: var(--pink); }
.touch .down { background: rgba(255, 255, 255, .22); }

.screen { position: absolute; inset: 0; display: grid; padding: 16px; overflow-y: auto; pointer-events: auto; background: rgba(7, 5, 13, .6); }
.card { width: min(100%, 380px); margin: auto; padding: 20px 18px; text-align: center; background: var(--panel); border: 1px solid rgba(255, 138, 61, .5); border-radius: 16px; box-shadow: 0 0 24px rgba(255, 138, 61, .18); backdrop-filter: blur(4px); }
.logo { margin: 0 0 14px; font-size: 34px; line-height: 1; color: var(--orange); text-shadow: 0 0 10px rgba(255, 138, 61, .8), 0 0 26px rgba(255, 138, 61, .4); }
.logo span { display: block; font-size: 22px; letter-spacing: .12em; color: var(--cyan); text-shadow: 0 0 10px rgba(45, 226, 255, .9); }
.card h2 { margin: 0 0 14px; font-size: 26px; color: var(--gold); }
.label { display: block; margin: 14px 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.choice { display: flex; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
.choice button { flex: 1; padding: 9px 4px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 0; border-left: 1px solid var(--line); }
.choice button:first-child { border-left: 0; }
.choice button.on { color: #07050d; background: var(--orange); }
.choice button:disabled { opacity: .3; }
.about { min-height: 2.8em; margin: 8px 0 0; font-size: 13px; color: var(--muted); }
.main { display: block; width: 100%; margin-top: 18px; padding: 13px; font-size: 20px; font-weight: 800; color: #07050d; background: linear-gradient(90deg, var(--orange), var(--pink)); border: 0; border-radius: 14px; }
.ghost { display: block; width: 100%; margin-top: 10px; padding: 11px; font-weight: 700; background: transparent; border: 1px solid var(--line); border-radius: 14px; }
.toggles { display: flex; gap: 8px; margin-top: 16px; }
.toggles button { flex: 1; padding: 9px; font-size: 14px; font-weight: 600; color: var(--muted); background: transparent; border: 1px solid var(--line); border-radius: 12px; }
.toggles button.on { color: var(--cyan); border-color: var(--cyan); }
.rank { display: flex; align-items: center; padding: 8px 0; font-size: 17px; font-weight: 700; border-bottom: 1px solid var(--line); }
.rank em { margin-left: 8px; font-size: 12px; font-style: normal; color: var(--muted); }
.rank b { margin-left: auto; font-size: 22px; color: var(--gold); }
.record { margin: 10px 0 0; font-size: 14px; font-weight: 600; color: var(--cyan); }
.screen { scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
.screen.loading { font-size: 44px; color: var(--orange); background: #0c0918; }
.card.menu { width: min(100%, 560px); } .menu .logo span { display: inline; }
.picks { display: grid; grid-template-columns: repeat(var(--columns, 3), 1fr); gap: 6px; margin-bottom: 8px; }
.picks button { padding: 7px 10px; text-align: left; font-size: 13px; line-height: 1.3; background: rgba(12, 9, 24, .6); border: 1px solid var(--line); border-radius: 12px; }
.picks b, .picks small, .medals { display: block; } .picks small, .medals { font-size: 11px; color: var(--muted); }
.picks .on { background: rgba(255, 138, 61, .2); border-color: var(--orange); } .picks :disabled { opacity: .45; cursor: default; }
.swatch { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 50%; }
.medal { display: inline-block; width: 11px; height: 11px; vertical-align: -1px; background: #3a3350; border-radius: 50%; }
.m1 { background: #cd7f32; } .m2 { background: #c9d1dc; } .m3 { background: var(--gold); box-shadow: 0 0 5px var(--gold); }
.card.wide { width: min(100%, 600px); } .wide .tables { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.results p { margin: 5px 0; font-size: 14px; text-align: center; color: var(--muted); } .results .won { font-weight: 700; color: var(--gold); } .results .total { font-size: 42px; color: var(--fg); }
.results .rank { padding: 3px 6px; font-size: 14px; } .results .rank b { font-size: 15px; } .mine { background: rgba(255, 138, 61, .18); border-radius: 8px; }
@container (max-height: 520px) {
  .card { width: min(100%, 520px); padding: 12px 16px; }
  .logo { margin-bottom: 6px; font-size: 24px; }
  .label { margin: 8px 0 4px; }
  .about { min-height: 0; }
  .main { margin-top: 10px; padding: 10px; }
  .card.menu { width: min(100%, 620px); }
  .card h2 { margin-bottom: 6px; } .results p { margin: 2px 0; } .ghost { margin-top: 6px; padding: 7px; }
  .picks { margin-bottom: 4px; }
  .picks button { padding: 4px 9px; }
}
`;
