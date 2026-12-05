// =====================================================================
// PRESETS -- ready-made setups, each with one line on what to notice. The
// numbers in the notes are checked by test/t-presets.js against the physics.
// No derived number a student works out lands on exactly 1.
// =====================================================================
const P_ = (key, label, note, setup, extra) => ({ key, label, note, setup: { v: 1, liquid: 'water', planet: 'earth', ...setup }, ...(extra || {}) });
const PRESETS = [
  // ---- pressure ----
  P_('depth', 'Pressure and depth', 'Drag the probe down: every 10 cm of water adds 0.980 kPa. At 45 cm down, p = 101.3 + 4.41 = 105.7 kPa.',
    { scene: 'tank', tank: { connected: false, vessels: [{ id: 'v1', shape: 'straight', x: 0.35, w: 0.5, H: 0.75, fill: 0.6 }], probes: [{ id: 'p1', x: 0.35, y: 0.15 }] } }),
  P_('shapes', 'Only h matters', 'Four shapes, one depth (35 cm): the pressure at every bottom is the same, 104.8 kPa. The liquid’s weight is not.',
    { scene: 'tank', tank: { connected: false, vessels: [{ id: 'v1', shape: 'straight', x: 0, w: 0.16, H: 0.5, fill: 0.35 }, { id: 'v2', shape: 'funnel', x: 0.5, w: 0.16, H: 0.5, fill: 0.35 }, { id: 'v3', shape: 'bottle', x: 1.0, w: 0.24, H: 0.5, fill: 0.35 }, { id: 'v4', shape: 'slant', x: 1.38, w: 0.12, H: 0.5, fill: 0.35 }],
      probes: [{ id: 'p1', x: 0, y: 0.02 }, { id: 'p2', x: 1.0, y: 0.02 }] } }),
  P_('connected', 'Connected vessels', 'Joined at the bottom, the liquid stands at one level in every vessel, whatever its shape: drag one surface and they all follow.',
    { scene: 'tank', tank: { connected: true, vessels: [{ id: 'v1', shape: 'straight', x: 0, w: 0.16, H: 0.5, fill: 0.32 }, { id: 'v2', shape: 'funnel', x: 0.5, w: 0.16, H: 0.5, fill: 0.32 }, { id: 'v3', shape: 'bottle', x: 1.0, w: 0.24, H: 0.5, fill: 0.32 }, { id: 'v4', shape: 'slant', x: 1.38, w: 0.12, H: 0.5, fill: 0.32 }],
      probes: [{ id: 'p1', x: 0.5, y: 0.12 }] } }),
  P_('manometer', 'U-tube manometer', 'Gas at 2.94 kPa above the air pushes the left level down: the levels differ by Δh = p_gauge / (ρ g) = 30.0 cm.',
    { scene: 'tank', tank: { connected: false, vessels: [{ id: 'v1', shape: 'utube', x: 0.3, w: 0.05, H: 0.9, fill: 0.45, gas: 2940, oil: 0 }], probes: [{ id: 'p1', x: 0.3 - 0.0625, y: 0.2 }] } }),
  P_('oilwater', 'Oil on water', 'A 12 cm column of oil balances 11.0 cm of water: ρ_oil h_oil = ρ_water h_water, so the oil stands 0.96 cm higher.',
    { scene: 'tank', tank: { connected: false, vessels: [{ id: 'v1', shape: 'utube', x: 0.3, w: 0.05, H: 0.6, fill: 0.3, gas: null, oil: 0.12 }], probes: [{ id: 'p1', x: 0.3 + 0.0625, y: 0.12 }] } }),
  P_('barometer', 'Mercury barometer', 'Nothing (a vacuum) above the left arm: the air holds the mercury 76.0 cm higher there, p₀ = ρ g h.',
    { scene: 'tank', liquid: 'mercury', tank: { connected: false, vessels: [{ id: 'v1', shape: 'utube', x: 0.3, w: 0.04, H: 1.0, fill: 0.5, gas: -ATM, oil: 0 }], probes: [{ id: 'p1', x: 0.3 + 0.05, y: 0.1 }] } }),
  P_('deep', 'Deep sea', '15 m down in salt water: p = 101.3 + 150.7 = 252.0 kPa, about 2.49 atmospheres.',
    { scene: 'tank', liquid: 'salt', tank: { connected: false, vessels: [{ id: 'v1', shape: 'straight', x: 2, w: 4, H: 18, fill: 17 }], probes: [{ id: 'p1', x: 2, y: 2 }] } }),
  // ---- buoyancy ----
  P_('float', 'What floats', 'Each block floats with ρ_block / ρ_liquid of it under: pine 50.0%, ice 91.7%. Steel is denser than water and sinks.',
    { scene: 'float', float: { W: 0.9, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'pine', rho: 500, w: 0.12, h: 0.12, d: 0.12, x: 0.17, y: null }, { id: 'b2', mat: 'ice', rho: 917, w: 0.12, h: 0.12, d: 0.12, x: 0.45, y: null }, { id: 'b3', mat: 'steel', rho: 7850, w: 0.06, h: 0.06, d: 0.06, x: 0.74, y: null }] } }),
  P_('scale', 'Weighing in water', 'The scale reads F_G − F_B: 13.5 N in air, 8.53 N all the way under. Drag the block down and watch the reading fall.',
    { scene: 'float', float: { W: 0.6, H: 0.45, D: 0.2, fill: 0.25, blocks: [{ id: 'b1', mat: 'aluminum', rho: 2700, w: 0.08, h: 0.08, d: 0.08, x: 0.3, y: 0.3, hang: true }] } }, { graph: 'depthF' }),
  P_('bob', 'Let go under water', 'Held under, F_B is bigger than F_G: press Run and it shoots up, bobs, and settles where F_B = F_G.',
    { scene: 'float', float: { W: 0.9, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'pine', rho: 500, w: 0.14, h: 0.14, d: 0.14, x: 0.45, y: 0.08 }] } }),
  P_('iceberg', 'Tip of the iceberg', 'Ice in salt water: 917 / 1025 = 89.5% of it is under, only 10.5% above.',
    { scene: 'float', liquid: 'salt', float: { W: 0.8, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'ice', rho: 917, w: 0.16, h: 0.2, d: 0.16, x: 0.4, y: null }] } }),
  P_('mercury', 'Steel on mercury', 'Mercury is denser than steel: steel floats with 57.7% of it under. Gold (19 300 kg/m³) still sinks.',
    { scene: 'float', liquid: 'mercury', float: { W: 0.7, H: 0.35, D: 0.2, fill: 0.2, blocks: [{ id: 'b1', mat: 'steel', rho: 7850, w: 0.1, h: 0.1, d: 0.1, x: 0.22, y: null }, { id: 'b2', mat: 'gold', rho: 19300, w: 0.05, h: 0.05, d: 0.05, x: 0.5, y: null }] } }),
  // ---- flow ----
  P_('venturi', 'A narrowing', 'Half the diameter, a quarter of the area: 4 times the speed (0.955 → 3.82 m/s) and the pressure 6.84 kPa lower.',
    { scene: 'flow', flow: { kind: 'pipe', pipe: { Q: 0.03, p1: 150000, L: 0.8, sections: [{ id: 's1', d: 0.2, y: 0.5 }, { id: 's2', d: 0.2, y: 0.5 }, { id: 's3', d: 0.1, y: 0.5 }, { id: 's4', d: 0.2, y: 0.5 }], gauges: [{ id: 'g1', x: 0.4 }, { id: 'g2', x: 2.0 }] } } }, { graph: 'along' }),
  P_('hill', 'Up and over', 'The same pipe, raised 1.5 m: same speed, but the pressure up there is ρ g Δy = 14.7 kPa lower.',
    { scene: 'flow', flow: { kind: 'pipe', pipe: { Q: 0.025, p1: 180000, L: 0.8, sections: [{ id: 's1', d: 0.16, y: 0.3 }, { id: 's2', d: 0.16, y: 0.3 }, { id: 's3', d: 0.16, y: 1.8 }, { id: 's4', d: 0.16, y: 1.8 }, { id: 's5', d: 0.16, y: 0.3 }], gauges: [{ id: 'g1', x: 0.4 }, { id: 'g2', x: 2.0 }] } } }, { graph: 'along' }),
  P_('hose', 'A hose nozzle', 'From 10 cm to 4 cm the area is 6.25 times smaller, so the water leaves 6.25 times faster: 7.96 m/s, at about air pressure.',
    { scene: 'flow', flow: { kind: 'pipe', pipe: { Q: 0.01, p1: 132200, L: 0.8, sections: [{ id: 's1', d: 0.1, y: 0.4 }, { id: 's2', d: 0.1, y: 0.4 }, { id: 's3', d: 0.1, y: 0.4 }, { id: 's4', d: 0.04, y: 0.4 }], gauges: [{ id: 'g1', x: 0.4 }, { id: 'g2', x: 2.9 }] } } }, { graph: 'along' }),
  P_('torricelli', 'A leaky tank', 'v = √(2 g h): the lowest hole squirts fastest (3.96 m/s); how far each lands also depends on how high it is.',
    { scene: 'flow', flow: { kind: 'leak', leak: { W: 0.5, D: 0.4, H: 1.2, stand: 0.6, h: 1.0, keep: true, holes: [{ id: 'h1', y: 0.2, d: 0.012 }, { id: 'h2', y: 0.5, d: 0.012 }, { id: 'h3', y: 0.8, d: 0.012 }] } } }, { graph: 'level' }),
  P_('drain', 'Draining', 'Left to drain, the level falls fast at first, then slower and slower: the speed √(2 g h) shrinks with the depth.',
    { scene: 'flow', flow: { kind: 'leak', leak: { W: 0.25, D: 0.25, H: 1.2, stand: 0.6, h: 1.1, keep: false, holes: [{ id: 'h1', y: 0.05, d: 0.03 }] } } }, { graph: 'level' }),
  P_('roof', 'Wind over a roof', 'Wind at 32 m/s: the air above pushes 614 Pa less than the still air inside, 73.7 kN up on the roof, more than its F_G.',
    { scene: 'flow', flow: { kind: 'roof', roof: { v: 32, A: 120, m: 3500 } } }, { graph: 'lift' }),
  // ---- gas ----
  P_('gas', 'Temperature is jiggling', '100 nitrogen molecules at 300 K: mean ½ m v² = (3/2) k_B T = 6.21 × 10⁻²¹ J. Heat it and they hit the walls harder.',
    { scene: 'gas', gas: { gas: 'n2', N: 100, T: 300, Lx: 20e-9, seed: 7 } }, { graph: 'pressure' }),
  P_('helium', 'Light and fast', 'Helium at the same 300 K: the same mean kinetic energy and pressure, but each molecule moves 2.65 times faster.',
    { scene: 'gas', gas: { gas: 'he', N: 100, T: 300, Lx: 20e-9, seed: 7 } }, { graph: 'speeds' }),
];
const PRESET = (key) => PRESETS.find((p) => p.key === key) || null;
const DEFAULT_PRESET = 'float';
