(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // WEAK SPOT — low-poly three.js wave shooter.
  // Gameplay runs on the XZ ground plane; the camera is a fixed 3/4 ortho view.
  // No cards, no power-ups: aim at the glowing cores, dodge everything.
  // ---------------------------------------------------------------------------

  const W = 1000;
  const H = 600;
  const HALF_W = 100;
  const HALF_D = 760;
  const TAU = Math.PI * 2;
  const BULLET_Y = 0.9;
  const WEAK_Y = 0.95;
  const PLAYER_SCALE = 0.8;
  const PLAYER_SPEED_SCALE = 0.85;
  const ENEMY_SCALE = 0.8;
  const ENEMY_SPEED_SCALE = 0.85;
  const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const BUILD = "20261203r409";

  // Wave-15 boss ("boss1"). Deliberately absent from ENEMY_INDEX; it is
  // summoned by startWave(15) or by typing its id into the sandbox console.
  const BOSS_TYPE = "boss1";
  const BOSS_HP = 260;
  const BOSS_SPEED = 2.3;
  const BOSS_RUSH_SPEED = 11;
  const BOSS_RUSH_FRACTION = 0.1;
  const BOSS_ABILITY_GAP = 3.4;
  const BOSS_LASER_WINDUP = 2;
  // The beam sweeps the whole arena; only a wall blocks it.
  const BOSS_LASER_DURATION = 7;
  // Contact time before the beam kills; the screen reddens over this window.
  const BOSS_LASER_KILL_TIME = 1;
  const BOSS_LASER_MAX_REACH = 80;
  const AGGRO_RANGE = 24;
  const AGGRO_LEASH = AGGRO_RANGE * 1.5;
  let chargeSeq = 0;
  const BOSS_SHOCK_SPEED = 12.5; // was 38: 67% slower
  const BOSS_SHOCK_STUN = 0.5;
  // A shield ride: the wave shoves the player until they hit something.
  const BOSS_SHOCK_PUSH_SPEED = 24;
  const BOSS_SHOCK_WALL_STUN = 2;
  const BOSS_SHOCK_SLOW_MUL = 0.25;
  const BOSS_SHOCK_SLOW_TIME = 4;
  // Dash: proximity-gated charge with a one-second telegraph.
  const BOSS_DASH_RANGE = 26;
  const BOSS_DASH_WINDUP = 1;
  const BOSS_DASH_SPEED = 21;
  const BOSS_DASH_TIME = 0.6;
  const BOSS_DASH_CD = 5;

  const C = {
    text: "#e8f3ff",
    dim: "#7e8ea6",
    alert: "#ff6b7d",
    gold: "#ffd95e",
    bullet: "#bfe9ff",
    ebullet: "#ff5a5a",
  };

  const TYPES = {
    grunt: { r: 1.1, speed: 4.5, weakR: 0.4, orbit: 1.65, orbitSpd: 1.8, color: "#6b5bd6", score: 100, spin: 0.8, hp: 6, barY: 2.05 },
    runner: { r: 0.72, speed: 8.8, weakR: 0.3, orbit: 1.17, orbitSpd: 3.3, color: "#d94f74", score: 120, spin: 2.2, hp: 3, barY: 1.8 },
    spitter: { r: 1.02, speed: 3.9, weakR: 0.36, orbit: 1.53, orbitSpd: 1.3, color: "#d99a3a", score: 150, spin: 0.5, hp: 6, barY: 2.05 },
    brute: { r: 1.8, speed: 2.7, weakR: 0.52, orbit: 2.47, orbitSpd: 1.0, color: "#3fae9a", score: 220, spin: 0.35, hp: 24, barY: 2.6 },
    charger: { r: 0.9, speed: 3.6, weakR: 0.33, orbit: 1.38, orbitSpd: 2.5, color: "#b44fd9", score: 160, spin: 0, hp: 5, barY: 1.75 },
    warden: { r: 1.3, speed: 2.2, weakR: 0.42, orbit: 1.9, orbitSpd: 0.7, color: "#2fb6d9", score: 300, spin: 0.4, hp: 12, barY: 2.7, shieldHp: 5 },
    shield: { r: 1.2, speed: 3.0, weakR: 0.38, orbit: 1.6, orbitSpd: 1.2, color: "#6f8fa8", score: 320, spin: 0, hp: 8, barY: 2.35, shieldHp: 30 },
    lead: { r: 1.15, speed: 3.4, weakR: 0.4, orbit: 1.7, orbitSpd: 1.4, color: "#a7b4bf", score: 260, spin: 0.7, hp: 9, barY: 2.15, resist: { bullet: 0 } },
    armored: { r: 1.5, speed: 2.5, weakR: 0.46, orbit: 2.15, orbitSpd: 0.9, color: "#5f6d78", score: 360, spin: 0.3, hp: 16, barY: 2.5, shieldHp: 12, resist: { bullet: 0.25, fire: 0.5 } },
    necromancer: { r: 1.25, speed: 1.8, weakR: 0.44, orbit: 2.0, orbitSpd: 0.6, color: "#9a5cf0", score: 400, spin: 0, hp: 10, barY: 2.6 },
    gunner: { r: 1.0, speed: 2.9, weakR: 0.36, orbit: 1.5, orbitSpd: 1.3, color: "#c95d4c", score: 280, spin: 0, hp: 8, barY: 2.1 },
    rusher: { r: 0.9, speed: 10, weakR: 0.34, orbit: 1.4, orbitSpd: 3.0, color: "#ffd23c", score: 240, spin: 1.5, hp: 4, barY: 1.9, shieldHp: 0.1 },
    elitelead: { r: 1.35, speed: 2, weakR: 0.46, orbit: 2.1, orbitSpd: 0.8, color: "#a7b4bf", score: 500, spin: 0.4, hp: 18, barY: 2.8, shieldHp: 20 },
    ravager: { r: 1.0, speed: 13, weakR: 0.36, orbit: 1.5, orbitSpd: 2.6, color: "#ffd23c", score: 420, spin: 0, hp: 8, barY: 2.0, shieldHp: 2 },
    healer: { r: 1.15, speed: 4, weakR: 0.4, orbit: 1.7, orbitSpd: 1.2, color: "#6ee7a0", score: 300, spin: 0, hp: 10, barY: 2.2 },
    siren: { r: 0.95, speed: 3.4, weakR: 0.4, orbit: 1.6, orbitSpd: 1.4, color: "#e8c95e", score: 340, spin: 0.6, hp: 6, barY: 2.2 },
    bulwark: { r: 1.6, speed: 2.0, weakR: 0.5, orbit: 2.3, orbitSpd: 0.6, color: "#6f8fa8", score: 550, spin: 0.2, hp: 20, barY: 2.9, shieldHp: 40 },
    general: { r: 1.1, speed: 4, weakR: 0.38, orbit: 1.55, orbitSpd: 1.4, color: "#c95d4c", score: 600, spin: 0, hp: 5, barY: 2.4 },
    ghost: { r: 0.95, speed: 4.2, weakR: 0.38, orbit: 1.5, orbitSpd: 1.6, color: "#b8c9dd", score: 250, spin: 0, hp: 6, barY: 2.0 },
    splitter: { r: 1.15, speed: 3.6, weakR: 0.4, orbit: 1.7, orbitSpd: 1.3, color: "#5a3f26", score: 260, spin: 0.7, hp: 10, barY: 2.2 },
    breaker: { r: 1.6, speed: 2.9, weakR: 0.5, orbit: 2.3, orbitSpd: 0.9, color: "#ff8fc4", score: 620, spin: 0.5, hp: 26, barY: 2.75, resist: { bullet: 0.85 } },
    boss1: { r: 3.0, speed: BOSS_SPEED, weakR: 0.9, orbit: 2.9, orbitSpd: 0.5, color: "#4f8fff", score: 2500, spin: 0.15, hp: BOSS_HP, barY: 6.4 },
  };

  const LOW_HP_TYPES = new Set(
    Object.keys(TYPES)
      .sort((a, b) => TYPES[a].hp - TYPES[b].hp)
      .slice(0, 2)
  );

  const ENEMY_INDEX_CATS = ["NONE", "SWARM", "TANK", "SUPPORT", "ELITE"];
  const SWARM_TYPES = { runner: 1, charger: 1, rusher: 1 };
  const ENEMY_INDEX = [
    { type: "grunt", role: "NONE", desc: "Steady chaser with no special tricks." },
    { type: "spitter", role: "NONE", desc: "Keeps its distance and spits projectiles." },
    { type: "warden", role: "SUPPORT", desc: "Baton cone; off-cooldown hits are lethal." },
    { type: "gunner", role: "NONE", desc: "Sweeping 5-shot bursts. Its bullets stun." },
    {
      type: "ghost",
      role: "NONE",
      desc: [
        "Invisible until it closes to 75% flamethrower range.",
        "A hit reveals it for 1s. Its core can't be hit while hidden.",
      ],
    },
    { type: "splitter", role: "NONE", desc: "Splits into a grunt when it dies." },
    { type: "runner", role: "SWARM", desc: "Very fast and fragile; rushes straight in." },
    { type: "charger", role: "SWARM", desc: "Winds up, then charges across the arena." },
    { type: "rusher", role: "SWARM", desc: "One-shot shield. Very fast until it pops, then slows." },
    { type: "brute", role: "TANK", desc: "Slow tank; splits into two runners on death." },
    { type: "shield", role: "TANK", desc: "Front shield blocks bullets. Flank or pierce it." },
    { type: "lead", role: "TANK", desc: "Metal armour: immune to bullets. Weak spots still kill." },
    { type: "armored", role: "TANK", desc: "Shield tank; when broken: faster, 25% bullet resist." },
    { type: "general", role: "ELITE", desc: "Elite gunner: double volleys or airstrikes. Keeps its distance." },
    { type: "bulwark", role: "ELITE", desc: "40 shield, 50% laser resist; regenerates if left alone." },
    { type: "necromancer", role: "SUPPORT", desc: "Channels 2s, then summons 2 minions. Max 1 per wave." },
    { type: "healer", role: "SUPPORT", desc: "Heals nearby damaged enemies. Flees from you. Max 1 per wave." },
    {
      type: "siren",
      role: "SUPPORT",
      desc: "Alerts nearby enemies to you. Sees you from twice as far.",
    },
    { type: "elitelead", role: "ELITE", desc: "20 shield; resist scales with shield HP. Core protected until broken." },
    { type: "ravager", role: "ELITE", desc: "Elite rusher: 2 HP shield. Breaks into a stunned, slower form." },
    { type: "breaker", role: "ELITE", desc: "Elite splitter: breaks into 3 splitters. 15% bullet resist." },
  ];

  // Tanks and elites plant their feet: a shield bash does not move them.
  const NO_KNOCKBACK_TYPES = new Set(
    ENEMY_INDEX.filter((x) => x.role === "TANK" || x.role === "ELITE").map(
      (x) => x.type
    )
  );
  NO_KNOCKBACK_TYPES.add(BOSS_TYPE);

  const HEAT_COOL = 0.5;
  const OVERHEAT_COOL = 0.3;
  const OVERHEAT_RESET = 0.2;
  const RAMPAGE_DURATION = 6;
  const RAMPAGE_COOLDOWN = 18;
  const RAMPAGE_HEAT_GAIN = 0.25;
  const RAMPAGE_HEAT_DRAIN = 2;
  const BURN_DAMAGE = 0.1;
  const BURN_TICK = 0.15;
  const CHILL_PER_TICK = 0.025;
  const CHILL_FREEZE = 0.6;
  // 1% chill bleeds off every 0.15s once a second has passed without new chill.
  const CHILL_DECAY = 0.01 / 0.15;
  const FREEZE_DURATION = 3;

  const WEAPONS = {
    rifle: {
      name: "RIFLE",
      blurb: "Bullet · fast · wide spread",
      stats: ["BULLET · DMG 1", "AUTO", "WIDE SPREAD"],
      sfx: "shoot",
      fireRate: 0.15,
      heat: 0.075,
      pellets: 1,
      spread: 0.12,
      speed: 49,
      damage: 1,
      bulletR: 0.17,
      life: 1.4,
    },
    gatling: {
      name: "MACHINE GUN",
      blurb: "Bullet · spinning barrels · needs spin-up",
      stats: ["LASER DMG · DMG 0.5", "0.08s SPIN-UP 1.5s", "SLOWS YOU"],
      category: "two-hand",
      sfx: "shoot",
      fireRate: 0.08,
      heat: 0.075 * 0.3 * 1.1 * 0.5 * 1.1,
      pellets: 1,
      spread: 0.14,
      speed: 49,
      damage: 0.5,
      bulletR: 0.15,
      life: 1.4,
      gatling: true,
    },
    usp: {
      name: "USP",
      blurb: "Bullet · semi-auto pistol",
      stats: ["BULLET · DMG 1", "SEMI-AUTO · 0.19s", "RIFLE ACCURACY"],
      category: "mainhand",
      categories: ["mainhand", "offhand"],
      semi: true,
      sfx: "shoot",
      fireRate: 0.225 * 0.85,
      heat: 0.075,
      pellets: 1,
      spread: 0.12,
      speed: 49,
      damage: 1,
      bulletR: 0.17,
      life: 1.4,
    },
    uzi: {
      name: "UZI",
      blurb: "Bullet · fast SMG",
      stats: ["BULLET · DMG 0.5", "AUTO · 0.10s", "WIDE SPREAD"],
      category: "mainhand",
      sfx: "shoot",
      fireRate: 0.1,
      heat: 0.075 * 0.75,
      pellets: 1,
      spread: 0.12,
      speed: 49,
      damage: 0.5,
      bulletR: 0.17,
      life: 1.4,
    },
    shotgun: {
      name: "SHOTGUN",
      blurb: "Bullet · full-hit one-shot",
      stats: ["BULLET · DMG 1 x7", "SEMI-AUTO", "FULL-HIT KILL"],
      semi: true,
      sfx: "shotgun",
      fireRate: 0.75,
      heat: 0.34,
      pellets: 7,
      spread: 0.62,
      speed: 36,
      damage: 1,
      bulletR: 0.14,
      life: 0.45,
    },
    sniper: {
      name: "SNIPER",
      blurb: "Bullet · perfect accuracy",
      stats: ["BULLET · DMG 3.75", "SEMI-AUTO", "100% ACC"],
      semi: true,
      cooldownBar: true,
      sfx: "sniper",
      fireRate: 0.95,
      heat: 0.4,
      pellets: 1,
      spread: 0,
      speed: 68,
      damage: 3.75,
      bulletR: 0.15,
      life: 1.6,
    },
    railgun: {
      name: "RAILGUN",
      blurb: "Bullet · pierces one enemy",
      stats: ["BULLET · PIERCE 1", "SEMI 2-BURST", "NO WALLS"],
      semi: true,
      burst: 2,
      burstDelay: 0.12,
      sfx: "railgun",
      fireRate: 1.1,
      heat: 0.25,
      pellets: 1,
      spread: 0.02,
      speed: 70,
      damage: 2,
      bulletR: 0.12,
      life: 1.6,
      rail: true,
    },
    sword: {
      name: "SWORD",
      blurb: "Laser · semi-auto cone sweep",
      stats: ["LASER · DMG 3.75", "SEMI-AUTO · 0.5s", "150° · 8.4 · NO HEAT"],
      sfx: "sword",
      melee: true,
      semi: true,
      cooldownBar: true,
      fireRate: 0.5,
      damage: 3.75,
      range: 8.4,
      cone: (150 * Math.PI) / 180,
    },
    ballisticshield: {
      name: "BALLISTIC SHIELD",
      blurb: "Melee · 100° bash · blocks bullets",
      stats: [
        "MELEE · DMG " + (3.75 * 0.5).toFixed(2),
        "100° · 8.4 · 0.5s",
        "KNOCKBACK · 25% SLOW",
      ],
      sfx: "sword",
      melee: true,
      semi: true,
      cooldownBar: true,
      fireRate: 0.5,
      damage: 3.75 * 0.5,
      range: 8.4,
      cone: (100 * Math.PI) / 180,
      category: "offhand",
      ballistic: true,
      knockback: 1.125,
      slowMul: 0.75,
      slowDur: 2,
    },
    laser: {
      name: "LASER",
      blurb: "Laser · hitscan · one target",
      stats: ["LASER · DMG 0.75", "100% ACC", "0.2s · HEAT .10"],
      sfx: "laser",
      fireRate: 0.2,
      heat: 0.1,
      damage: 0.75,
      hitscan: true,
      laser: true,
      pierce: 0,
      range: 120,
    },
    grenade: {
      name: "GRENADE",
      blurb: "Fire · slow lob · explodes on impact",
      stats: ["FIRE · DMG 3.75", "SPLASH 3.3 · COOLDOWN", "NO WEAK SPOT"],
      sfx: "grenade",
      semi: true,
      cooldownBar: true,
      fireRate: 1.1,
      damage: 3.75,
      grenade: true,
      grenadeSpeed: 16,
      grenadeRadius: 3.3,
      grenadeR: 0.28,
    },
    flame: {
      name: "FLAMETHROWER",
      blurb: "Fire · closer = hotter · no weak spots",
      stats: ["FIRE · 0.25–0.9 DMG", "30° CONE · PIERCES ALL", "NO WEAK · NO WALLS"],
      sfx: "flame",
      fireRate: 0.1,
      heat: 0.04,
      damage: 0.5,
      flame: true,
      range: 12.15,
      cone: Math.PI / 6,
      burnDur: 2.0,
    },
    staff: {
      name: "STAFF",
      blurb: "Laser · slow homing bolts",
      stats: ["LASER · HOMING", "4 BOLTS · DMG 1.5", "SLOW · NO WEAK"],
      sfx: "laser",
      fireRate: 0.85,
      heat: 0.16,
      pellets: 4,
      spread: 0.12,
      speed: 13,
      damage: 1.5,
      bulletR: 0.22,
      life: 6,
      staff: true,
      homing: true,
      homeTurn: 6,
      noWeak: true,
      noFullBlast: true,
    },
    tome: {
      name: "TOME",
      blurb: "Necromancy · summon skeletons",
      stats: ["SUMMON 2 SKELETONS", "101 HP · CAP 4", "20s COOLDOWN"],
      sfx: "summon",
      cooldownBar: true,
      semi: true,
      fireRate: 20,
      damage: 0,
      tome: true,
    },
  };

  const SHOCKWAVE_RADIUS = WEAPONS.sword.range * 1.5;
  const SHOCKWAVE_DAMAGE = WEAPONS.grenade.damage * 1.75;
  const SHOCKWAVE_COOLDOWN = 6;
  const TURRET_HP = 100;
  const TURRET_LIFETIME = 40;
  const TURRET_COOLDOWN = 30;
  const TURRET_IFRAME = 0.5;
  const TURRET_HIT_DAMAGE = 10;
  const AIRSTRIKE_CD = 12;
  const AIRSTRIKE_BOMBS = 10;
  const HEAL_RADIUS = 8;
  const HEAL_INTERVAL = 2;

  // Ghosts stay invisible until they are this close, and a hit reveals them.
  const GHOST_REVEAL_RANGE = WEAPONS.flame.range * 0.75;
  const GHOST_REVEAL_TIME = 1;
  // At most this many ghosts per wave, however often the type is rolled.
  const GHOST_WAVE_CAP = 2;

  // Molotov ability: a thrown flask that shatters into a burning pool.
  const MOLOTOV_CD = 6;
  const MOLOTOV_SPEED = 60;
  const MOLOTOV_RADIUS = 4;
  const MOLOTOV_LIFE = 4;
  const MOLOTOV_TICK = 0.3;
  const MOLOTOV_DMG = 0.5;
  const MOLOTOV_BURN = 2;

  // Napalm strike: a cluster of small incendiary bombs, each leaving a
  // short-lived pool that behaves like a miniature molotov.
  const NAPALM_CD = 12;
  const NAPALM_BOMBS = 5;
  const NAPALM_DMG = 0.2;
  const NAPALM_BLAST = 2.2;
  const NAPALM_SCATTER = 7;
  // Minimum gap between the bombs' landing points, so one strike cannot stack
  // its fire pools on the same square of ground.
  const NAPALM_MIN_GAP = 3.2;
  const NAPALM_FIRE_R = 2.2;
  const NAPALM_FIRE_LIFE = 2.6;
  const NAPALM_TICK_DMG = 0.35;
  const NAPALM_BURN = 2;

  const ABILITIES = {
    none: {
      name: "NONE",
      blurb: "No passive ability",
      stats: ["NO EFFECT", "", ""],
      coolBonus: 1,
    },
    cooldown: {
      name: "COOLDOWN",
      blurb: "Heat + cooldowns recover 30% faster",
      stats: ["HEAT LOSS +30%", "CD WEAPONS +30%", ""],
      coolBonus: 1.3,
    },
    emergency: {
      name: "EMERGENCY ORDER!",
      blurb: "An APC parachutes in · drive it · 60s",
      stats: ["ABILITY", "60s · ANY HIT KILLS", "EXPLOSIVE ROUNDS"],
      coolBonus: 1,
    },
    turretgun: {
      name: "GATLING GUN",
      blurb: "Deploy a gatling turret · man it to fire",
      stats: ["ABILITY", "MANNED · NO HEAT", "BLOCKS A 150° CONE"],
      coolBonus: 1,
    },
    dash: {
      name: "DASH",
      blurb: "Dash · brief i-frames",
      stats: ["ABILITY", "0.15s", "1.1s CD"],
      coolBonus: 1,
    },
    rampage: {
      name: "RAMPAGE",
      blurb: "2x fire · fire aura",
      stats: ["ABILITY", "6s DUR", "18s CD"],
      coolBonus: 1,
    },
    mods: {
      name: "WEAPON MODS",
      blurb: "Reworks your arsenal",
      stats: ["AUTO SHOT", "3-BURST RIFLE", "HITSCAN/RAIL"],
      coolBonus: 1,
    },
    magazine: {
      name: "BIGGER MAGAZINE",
      blurb: "2x heat capacity · 2 cooldown shots",
      stats: ["HEAT CAP 2x", "CD WEAPONS: 2 SHOTS", "EACH RELOADS ALONE"],
      coolBonus: 1,
      heatCap: 2,
    },
    shockwave: {
      name: "SHOCKWAVE",
      blurb: "360° burst · pierces shields & walls",
      stats: [
        "ABILITY",
        "360° · R " + SHOCKWAVE_RADIUS.toFixed(1),
        "DMG " + SHOCKWAVE_DAMAGE.toFixed(2) + " · " + SHOCKWAVE_COOLDOWN + "s CD",
      ],
      coolBonus: 1,
    },
    secondwind: {
      name: "SECOND WIND",
      blurb: "Survive one hit, then nuke the map",
      stats: ["2 HP", "ON FIRST HIT", "CLEARS ENEMIES + BULLETS"],
      coolBonus: 1,
    },
    turret: {
      name: "TURRET",
      blurb: "Deploy a 100 HP rifle turret",
      stats: ["ABILITY", "100 HP · 40s", "30s CD"],
      coolBonus: 1,
    },
    grenadeturret: {
      name: "GRENADE TURRET",
      blurb: "Deploy a 100 HP grenade turret",
      stats: ["ABILITY", "100 HP · 40s", "30s CD"],
      coolBonus: 1,
    },
    airstrike: {
      name: "AIRSTRIKE",
      blurb: "Bomb the cursor · " + AIRSTRIKE_BOMBS + " bombs",
      stats: ["ABILITY", AIRSTRIKE_BOMBS + " BOMBS · DMG 1", "R 4.8 · " + AIRSTRIKE_CD + "s CD"],
      coolBonus: 1,
    },
    molotov: {
      name: "MOLOTOV",
      blurb: "Fire · burning pool on the ground",
      stats: [
        "FIRE · POOL R " + MOLOTOV_RADIUS.toFixed(1),
        "BURN " + MOLOTOV_BURN + "s",
        "PIERCES HELD SHIELDS",
      ],
      coolBonus: 1,
    },
    napalm: {
      name: "NAPALM STRIKE",
      blurb: NAPALM_BOMBS + " incendiary bombs · fire pools",
      stats: [
        NAPALM_BOMBS + " BOMBS · DMG " + NAPALM_DMG,
        "POOLS R " + NAPALM_FIRE_R.toFixed(1) + " · " + NAPALM_FIRE_LIFE + "s",
        NAPALM_CD + "s CD",
      ],
      coolBonus: 1,
    },
  };

  const WEAPON_ORDER = ["rifle", "gatling", "usp", "uzi", "shotgun", "sniper", "railgun", "sword", "ballisticshield", "laser", "grenade", "flame", "staff", "tome"];

  // Weapon loadout categories. Everything currently lives in TWO-HAND; the
  // other two tabs are wired up and simply empty for now.
  const WEAPON_CATS = [
    { id: "two-hand", label: "TWO-HAND" },
    { id: "mainhand", label: "MAIN HAND" },
    { id: "offhand", label: "OFFHAND" },
  ];
  let weaponCat = "two-hand";

  function weaponCategoriesOf(key) {
    const w = WEAPONS[key];
    if (w && Array.isArray(w.categories)) return w.categories;
    return [(w && w.category) || "two-hand"];
  }

  function weaponCategory(key) {
    return weaponCategoriesOf(key)[0];
  }

  function weaponList() {
    return WEAPON_ORDER.filter((k) => weaponCategoriesOf(k).indexOf(weaponCat) >= 0);
  }

  function weaponCatRects() {
    const bw = 160;
    const gap = 14;
    const total = WEAPON_CATS.length * bw + (WEAPON_CATS.length - 1) * gap;
    const x0 = W / 2 - total / 2;
    const out = [];
    for (let i = 0; i < WEAPON_CATS.length; i++) {
      out.push({ x: x0 + i * (bw + gap), y: 130, w: bw, h: 28 });
    }
    return out;
  }
  const ABILITY_ORDER = ["emergency", "turretgun", "none", "turret", "grenadeturret", "cooldown", "dash", "rampage", "mods", "magazine", "shockwave", "secondwind", "airstrike", "molotov", "napalm"];
  const MINION_KINDS = [
    { kind: "normal", name: "SWORD SKELETON" },
    { kind: "basic", name: "SKELETON" },
    { kind: "giant", name: "GIANT SKELETON" },
    { kind: "calcium", name: "CALCIUM THROWER" },
  ];

  const CARD_DEFS = {
    firerate: { name: "QUICK HANDS", desc: "+10% fire rate", color: "#ffd23c" },
    damage: { name: "HEAVY ROUNDS", desc: "+15% damage", color: "#ff6b7d" },
    speed: { name: "LIGHT FEET", desc: "+10% move speed (max 2)", color: "#7be6ff" },
    ability: { name: "GIFT", desc: "Gain a random ability", color: "#c08bff" },
    pierce: { name: "PIERCE", desc: "Ignore all resistances", color: "#ffb24a" },
    weapon: { name: "ARSENAL", desc: "Weapon slot (1-0 swap)", color: "#6fd0ff" },
    shield: { name: "WARD", desc: "+1 shield HP; 1s i-frames", color: "#8fe6ff" },
    turret: { name: "TURRET", desc: "Rifle turret (max 1)", color: "#9fe8a8" },
  };
  const CARD_IDS = Object.keys(CARD_DEFS);
  const CARD_ABILITIES = [
    "cooldown",
    "dash",
    "rampage",
    "mods",
    "magazine",
    "shockwave",
    "turret",
    "grenadeturret",
    "airstrike",
  ];
  const GARAGE_BTN = { x: W - 190, y: 18, w: 172, h: 38 };
  const ABILITY_BTN = { x: W - 390, y: 18, w: 172, h: 38 };
  const ONLINE_BTN = { x: W - 190, y: 62, w: 172, h: 38 };
  const CONTROLS_BTN = { x: 18, y: 18, w: 172, h: 38 };
  const ENEMY_INDEX_BTN = { x: 18, y: 62, w: 172, h: 38 };
  const SETTINGS_BTN = { x: 18, y: 106, w: 172, h: 38 };
  const CARDS_BTN = { x: W / 2 - 200, y: 526, w: 190, h: 38 };
  const SANDBOX_BTN = { x: W / 2 + 10, y: 526, w: 190, h: 38 };
  const CONTROLS_ROW_X = 300;
  const CONTROLS_ROW_W = 400;
  const CONTROLS_ROW_H = 34;
  const CONTROLS_ROW_GAP = 8;
  const CONTROLS_ROW_Y0 = 160;
  const BINDING_ROWS = [
    ["up", "MOVE UP"],
    ["down", "MOVE DOWN"],
    ["left", "MOVE LEFT"],
    ["right", "MOVE RIGHT"],
    ["ability", "ABILITY"],
    ["pause", "PAUSE"],
    ["menu", "MENU"],
    ["interact", "INTERACT"],
  ];
  const DEFAULT_BINDINGS = {
    up: "KeyW",
    down: "KeyS",
    left: "KeyA",
    right: "KeyD",
    ability: "KeyF",
    pause: "KeyP",
    menu: "KeyM",
    interact: "KeyE",
  };
  let bindings = Object.assign({}, DEFAULT_BINDINGS);
  let bindingEdit = null;
  const MODE_PVP_BTN = { x: 360, y: 172, w: 132, h: 34 };
  const MODE_COOP_BTN = { x: 508, y: 172, w: 132, h: 34 };
  const HOST_BTN = { x: 200, y: 224, w: 260, h: 46 };
  const CODE_INPUT = { x: 500, y: 224, w: 210, h: 46 };
  const JOIN_BTN = { x: 730, y: 224, w: 120, h: 46 };
  const PVP_START_BTN = { x: W / 2 - 100, y: 430, w: 200, h: 42 };
  const PVP_HP = 10;
  const PVP_WEAK_R = 0.34;
  const PVP_WEAK_ORBIT = 0.95;
  const PVP_BODY_R = 0.56;
  const PVP_RESPAWN = 3;
  const COOP_RESPAWN = 3;
  const COOP_BASE_LIVES = 4;
  const COOP_LIVES_PER_PLAYER = 2;
  const COOP_MAX_ENEMIES = 42;
  const NET_SNAP = 0.06;
  const WARDEN_RANGE = 4.8;
  const WARDEN_CONE = (90 * Math.PI) / 180;
  const WARDEN_WINDUP = 0.85;
  const WARDEN_STUN = 0.2;
  const SWORD_FX_DURATION = 0.1;
  const SHIELD_TURN_RATE = 1.5;
  const ONLINE_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const ONLINE_CODE_LEN = 6;
  const PVP_SPAWNS = [
    [-16, 78], [16, 78], [-16, 90], [16, 90], [0, 84],
  ];
  const GARAGE_ROW_X = 200;
  const GARAGE_ROW_W = 600;
  const GARAGE_ROW_H = 56;
  const GARAGE_ROW_GAP = 8;
  const GARAGE_ROW_Y0 = 176;
  const GARAGE_BACK_RECT = { x: W / 2 - 90, y: 515, w: 180, h: 38 };
  const ATTACH_BTN = { x: W / 2 - 290, y: 515, w: 180, h: 38 };
  const ATTACH_BACK_RECT = { x: W / 2 - 90, y: 515, w: 180, h: 38 };
  // Two attachments exist so far: a flashlight (visual only, no effect yet) and
  // a red laser sight. Both fit every firearm in ATTACH_WEAPONS.
  const ATTACH_WEAPONS = [
    "rifle",
    "shotgun",
    "railgun",
    "laser",
    "usp",
    "uzi",
  ];
  const ATTACHMENT_DEFS = [
    { id: "flashlight", name: "FLASHLIGHT", desc: "" },
    { id: "laser", name: "LASER", desc: "RED AIM LINE" },
    { id: "barrel", name: "EXTENDED BARREL", desc: "+15% DAMAGE" },
    {
      id: "suppressor",
      name: "SUPPRESSOR",
      desc: "SHOTS NO LONGER ALERT ENEMIES FURTHER AWAY",
    },
  ];
  const WEAPON_ATTACHMENTS = {};
  for (let ai = 0; ai < ATTACH_WEAPONS.length; ai++) {
    WEAPON_ATTACHMENTS[ATTACH_WEAPONS[ai]] = ["flashlight", "laser"];
  }
  // The sniper and the laser weapon do not take the laser attachment.
  WEAPON_ATTACHMENTS.sniper = [];
  // Every weapon that can mount the laser can also mount the extended barrel.
  for (let wi = 0; wi < ATTACH_WEAPONS.length; wi++) {
    WEAPON_ATTACHMENTS[ATTACH_WEAPONS[wi]].push("barrel");
  }
  WEAPON_ATTACHMENTS.sniper = ["barrel"];
  for (const wk in WEAPON_ATTACHMENTS) {
    if (wk === "tome" || wk === "staff") continue;
    WEAPON_ATTACHMENTS[wk].push("suppressor");
  }
  for (const fw of ["flame", "grenade"]) {
    if (!WEAPON_ATTACHMENTS[fw]) WEAPON_ATTACHMENTS[fw] = [];
    if (WEAPON_ATTACHMENTS[fw].indexOf("flashlight") < 0) {
      WEAPON_ATTACHMENTS[fw].push("flashlight");
    }
    WEAPON_ATTACHMENTS[fw] = WEAPON_ATTACHMENTS[fw].filter(
      (a) => a !== "suppressor"
    );
  }
  // The minigun takes mods like any other gun; the plain one is the base version.
  WEAPON_ATTACHMENTS.gatling = [
    "laser",
    "barrel",
    "flashlight",
    "suppressor",
  ];
  // The laser mod goes on every weapon: 50% tighter spread.
  for (const ak in WEAPON_ATTACHMENTS) {
    if (ak === "laser" || ak === "barrel" || ak === "flashlight") continue;
    if (WEAPON_ATTACHMENTS[ak].indexOf("laser") < 0) {
      WEAPON_ATTACHMENTS[ak].push("laser");
    }
  }
  const laserList = WEAPON_ATTACHMENTS.laser || [];
  WEAPON_ATTACHMENTS.laser = laserList.filter((a) => a !== "laser");
  const ATTACH_ROW_RECTS = [];
  let equippedAttach = {};
  try {
    equippedAttach =
      JSON.parse(localStorage.getItem("weakspot3d_attach") || "{}") || {};
  } catch (err) {
    equippedAttach = {};
  }
  function attachmentOn(weapon, id) {
    return !!(equippedAttach[weapon] && equippedAttach[weapon][id]);
  }

  function hasAnyMod(weapon) {
    const list = equippedAttach[weapon];
    if (!list) return false;
    for (const k in list) if (list[k]) return true;
    return false;
  }
  const WEAPON_PRICE = 100;
  const ABILITY_PRICE = 100;
  const ATTACH_PRICE = 0; // attachments are free
  const FREE_WEAPONS = { rifle: true, ballisticshield: true };
  const GATLING_PRICE = 150;
  // One-handed weapons are cheaper and never need anything in the off hand.
  const ONE_HANDED = { usp: true, uzi: true, sword: true };

  function weaponPrice(key) {
    if (FREE_WEAPONS[key]) return 0;
    if (key === "gatling") return GATLING_PRICE;
    return ONE_HANDED[key] ? 50 : WEAPON_PRICE;
  }

  function loadOwned() {
    try {
      return JSON.parse(localStorage.getItem("weakspot3d_owned") || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  function saveOwned(o) {
    try {
      localStorage.setItem("weakspot3d_owned", JSON.stringify(o));
    } catch (e) {}
  }
  function owns(kind, key) {
    if (kind === "weapon" && FREE_WEAPONS[key]) return true;
    // NONE is the default ability: always unlocked.
    if (kind === "ability" && key === "none") return true;
    const o = loadOwned();
    return !!(o[kind] && o[kind][key]);
  }
  function buyOwned(kind, key, price, label) {
    if (owns(kind, key)) return true;
    if (shards < price) {
      banner = { text: "NEED " + price + " SHARDS", timer: 1.8, color: "#ff8a8a" };
      tone("hurt");
      return false;
    }
    shards -= price;
    const o = loadOwned();
    if (!o[kind]) o[kind] = {};
    o[kind][key] = true;
    saveOwned(o);
    persistBest();
    banner = { text: label + " UNLOCKED", timer: 1.8, color: "#ff9ae6" };
    tone("cool");
    return true;
  }

  function toggleAttachment(weapon, id) {
    // One attachment slot per weapon: equipping one clears the others, and
    // clicking the equipped one removes it.
    const on = attachmentOn(weapon, id);
    if (!on && !owns("attach", weapon + ":" + id)) {
      if (!buyOwned("attach", weapon + ":" + id, ATTACH_PRICE, "ATTACHMENT")) return;
    }
    equippedAttach[weapon] = {};
    if (!on) equippedAttach[weapon][id] = true;
    try {
      localStorage.setItem("weakspot3d_attach", JSON.stringify(equippedAttach));
    } catch (err) {}
  }
  const ABILITY_VIEW_X = 150;
  const ABILITY_VIEW_Y = 168;
  const ABILITY_VIEW_W = 700;
  const ABILITY_VIEW_H = 332;
  const ABILITY_ROW_X = 160;
  const ABILITY_ROW_W = 680;
  const ABILITY_ROW_H = 92;
  const ABILITY_ROW_GAP = 12;
  const ABILITY_ROW_Y0 = 168;
  let abilityScroll = 0;
  let garageScroll = 0;
  let attachWeapon = "rifle";
  let indexScroll = 0;
  let enemyIndexCategory = "NONE";
  const START_RECT = { x: W / 2 - 100, y: 478, w: 200, h: 38 };
  const CONSUM_BTN = { x: W - 190, y: 64, w: 172, h: 34 };
  const CONSUM_BACK = { x: W / 2 - 90, y: 470, w: 180, h: 38 };
  const LVL1_RECT = { x: W / 2 - 150, y: 250, w: 300, h: 56 };
  const LVL2_RECT = { x: W / 2 - 150, y: 324, w: 300, h: 56 };
  const LVL_BACK = { x: W / 2 - 90, y: 440, w: 180, h: 38 };

  // ---------------------------------------------------------------------------
  // DOM / three.js setup
  // ---------------------------------------------------------------------------

  const view = document.getElementById("view");
  const overlay = document.getElementById("overlay");
  overlay.width = W;
  overlay.height = H;
  const octx = overlay.getContext("2d");
  // Level-2 darkness is composed offscreen so the lights can cut soft holes.
  const darkCv = document.createElement("canvas");
  darkCv.width = W;
  darkCv.height = H;
  const darkCtx = darkCv.getContext("2d");

  function showFatal(msg) {
    octx.fillStyle = "#0b0f16";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = "#ff6b7d";
    octx.font = "bold 20px " + FONT;
    octx.fillText(msg, W / 2, H / 2);
    octx.fillStyle = "#7e8ea6";
    octx.font = "13px " + FONT;
    octx.fillText("Try another browser or enable hardware acceleration.", W / 2, H / 2 + 30);
    octx.textAlign = "left";
  }

  if (typeof THREE === "undefined") {
    showFatal("three.js failed to load.");
    return;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f16);
  scene.fog = new THREE.Fog(0x0b0f16, 95, 190);

  const CAM_HALF_W = 44;
  const CAM_HALF_H = CAM_HALF_W * (H / W);
  const camera = new THREE.OrthographicCamera(-CAM_HALF_W, CAM_HALF_W, CAM_HALF_H, -CAM_HALF_H, 0.1, 300);
  camera.position.set(0, 64, -82);
  camera.lookAt(0, 0, -112);
  camera.updateMatrixWorld(true);
  let camX = 0;
  let camZ = -112;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: view,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch (err) {
    showFatal("WebGL could not start.");
    return;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x0b0f16, 1);

  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x10151f, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(12, 30, 8);
  scene.add(sun);

  // ---------------------------------------------------------------------------
  // Arena
  // ---------------------------------------------------------------------------

  function makeGridTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#0e141d";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#1b2736";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 2, 1 / 2);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 1;
    return t;
  }

  // Grass field — the alternate "map" theme. Only shown on graphics 2 and 3.
  function makeGrassTexture() {
    const S = 256;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");
    g.fillStyle = "#2f6b26";
    g.fillRect(0, 0, S, S);

    // Wrapped copies keep the tile seamless on its four edges.
    function wrapDot(x, y, r, fill) {
      g.fillStyle = fill;
      for (let ox = -1; ox <= 1; ox++) {
        const px = x + ox * S;
        if (px < -r || px > S + r) continue;
        for (let oy = -1; oy <= 1; oy++) {
          const py = y + oy * S;
          if (py < -r || py > S + r) continue;
          g.beginPath();
          g.arc(px, py, r, 0, TAU);
          g.fill();
        }
      }
    }

    // Broad tonal patches.
    for (let i = 0; i < 168; i++) {
      wrapDot(
        Math.random() * S,
        Math.random() * S,
        6 + Math.random() * 13,
        Math.random() < 0.5 ? "#357430" : "#2a5f22"
      );
    }
    // Fine speckle.
    const speck = ["#3f8036", "#488f3c", "#367a2c", "#295a20", "#54a044"];
    for (let i = 0; i < 2400; i++) {
      wrapDot(
        Math.random() * S,
        Math.random() * S,
        0.6 + Math.random() * 1.1,
        speck[(Math.random() * speck.length) | 0]
      );
    }
    // Blades, kept off the tile edge so the repeat does not tear.
    g.lineWidth = 1;
    for (let i = 0; i < 940; i++) {
      const x = 5 + Math.random() * (S - 10);
      const y = 7 + Math.random() * (S - 14);
      const h = 3 + Math.random() * 5;
      const lean = (Math.random() - 0.5) * 3;
      g.strokeStyle = Math.random() < 0.5 ? "#5aab48" : "#3d8a32";
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + lean * 0.5, y - h * 0.6, x + lean, y - h);
      g.stroke();
    }

    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 8, 1 / 8);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 1;
    return t;
  }

  const floorMatGrid = new THREE.MeshLambertMaterial({
    map: makeGridTexture(),
  });
  const floorMatGrass = new THREE.MeshLambertMaterial({
    map: makeGrassTexture(),
  });
  let floor = null;

  const wallMat = new THREE.MeshLambertMaterial({ color: 0x1a2433 });
  const wallMatGrass = new THREE.MeshLambertMaterial({ color: 0x74c247 });
  const wallMeshes = [];
  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0x2a3a52 });
  const innerWallMatGrass = new THREE.MeshLambertMaterial({ color: 0x9ade63 });
  const wallGrassTex = makeGrassTexture();
  wallGrassTex.repeat.set(3, 1);
  const wallMatTextured = new THREE.MeshLambertMaterial({ map: wallGrassTex });
  const innerWallMatTextured = new THREE.MeshLambertMaterial({
    map: wallGrassTex,
  });
  let wallInst = null;

  // ---------------------------------------------------------------------------
  // Level: a Minecraft-Dungeons-style route. Rooms are linked by corridors, a
  // dead-end branch hangs off every combat room, and a portcullis gates each
  // room's exit until its wave set is cleared.
  // ---------------------------------------------------------------------------

  const ROOM_NAMES = [
    "THE GALLERY",
    "THE CISTERN",
    "THE FORGE",
    "THE HOLLOW",
    "THE VAULT",
    "THE KILN",
    "THE FOUNDRY",
    "THE DEEP",
    "THE CRYPT",
    "THE SPIRE",
    "THE GATE",
    "THE PIT",
    "THE ALTAR",
    "THE CRUCIBLE",
    "THE LAST HALL",
  ];
  const ROOM_COUNT = 15;
  // Wave 3 is the arena-lock fight at the exit of room 3, so it is not in this
  // list: the gate event calls startWave(3) itself.
  const SPAWN_WAVES = [5, 8, 11];
  const ROOM_TOP0 = -93;
  const ROOM_W = 44;
  const ROOM_D = 24;
  // Gap between one room and the next: short links and long approaches.
  const ROOM_GAPS = [
    14, 30, 14, 30, 14, 30, 14, 30, 40, 30, 30, 30, 14, 30, 30,
  ];
  const RIVER_CONNECTORS = [2, 6, 10];
  const FORK_CONNECTORS = [4, 8];
  const NARROW_CONNECTORS = [1, 5];
  const RIVERS = [];
  const ROOM_TOPS = [];
  const BOSS_POS = { x: 0, z: 0 };

  const LEVEL_ROOMS = [
    { id: "entry", name: "ENTRANCE", x: 0, z: -112, w: 26, d: 18 },
    { id: "ec", x: 0, z: -98, w: 12, d: 10 },
  ];
  const LEVEL_AREAS = [{ name: "ENTRANCE", room: "entry", waves: null }];
  const LEVEL_BRANCHES = [];
  const LEVEL_GATES = [];

  let zCursor = ROOM_TOP0;
  for (let i = 0; i < ROOM_COUNT; i++) {
    const idx = i + 1;
    const top = zCursor;
    ROOM_TOPS[idx] = top;
    const cx = i % 2 === 0 ? -8 : 8;
    const id = "r" + idx;
    LEVEL_ROOMS.push({
      id: id,
      name: ROOM_NAMES[i],
      x: cx,
      z: top + ROOM_D / 2,
      w: ROOM_W,
      d: ROOM_D,
    });
    LEVEL_AREAS.push({ name: ROOM_NAMES[i], room: id, waves: [idx, idx] });
    if (SPAWN_WAVES.indexOf(idx) !== -1) {
      LEVEL_GATES.push(
        { x: cx, z: top - 1, w: 46, d: 1.6, area: idx, hordeGate: idx },
        { x: cx, z: top + ROOM_D + 1, w: 46, d: 1.6, area: idx, hordeGate: idx }
      );
    }

    // Approach corridor to the next room (or the boss hall).
    const gap = ROOM_GAPS[i];
    const nextX = i + 1 < ROOM_COUNT ? ((i + 1) % 2 === 0 ? -8 : 8) : 0;
    const lo = Math.min(cx, nextX) - 6;
    const hi = Math.max(cx, nextX) + 6;
    if (FORK_CONNECTORS.indexOf(idx) !== -1) {
      // A split road: two passages with a solid block between them.
      const z0 = top + ROOM_D;
      LEVEL_ROOMS.push({
        id: "c" + idx,
        x: (lo + hi) / 2,
        z: z0 + 3,
        w: hi - lo,
        d: 6,
      });
      LEVEL_ROOMS.push({
        id: "c" + idx + "l",
        x: lo + 5,
        z: z0 + 15,
        w: 10,
        d: 18,
      });
      LEVEL_ROOMS.push({
        id: "c" + idx + "r",
        x: hi - 5,
        z: z0 + 15,
        w: 10,
        d: 18,
      });
      LEVEL_ROOMS.push({
        id: "c" + idx + "m",
        x: (lo + hi) / 2,
        z: z0 + 27,
        w: hi - lo,
        d: 6,
      });
    } else if (NARROW_CONNECTORS.indexOf(idx) !== -1) {
      LEVEL_ROOMS.push({
        id: "c" + idx,
        x: 0,
        z: top + ROOM_D + gap / 2,
        w: 12,
        d: gap,
      });
    } else {
      LEVEL_ROOMS.push({
        id: "c" + idx,
        x: (lo + hi) / 2,
        z: top + ROOM_D + gap / 2,
        w: hi - lo,
        d: gap,
      });
    }
    // Gates are gone except for the wave-3 arena lock at this room's exit.
    if (idx === 3) {
      LEVEL_GATES.push({
        x: 0,
        z: top + ROOM_D + 4,
        w: 34,
        d: 1.6,
        area: 3,
        arenaGate: true,
      });
    }
    if (idx === 14 || idx === 15) {
      LEVEL_GATES.push({
        x: 0,
        z: top + ROOM_D + gap / 2,
        w: 34,
        d: 1.6,
        area: 0,
        arenaSeal: true,
      });
    }
    // The approach between rooms 9 and 10 is a wide chasm with a bridge.
    if (idx === 9) {
      const cz0 = top + ROOM_D + 8;
      const cz1 = top + ROOM_D + 32;
      RIVERS.push({
        connector: 9,
        x: (lo + hi) / 2,
        w: hi - lo,
        z0: cz0,
        z1: cz1,
        bridgeX: 0,
        bridgeW: 12,
        chasm: true,
      });
    }
    // Some of the long approaches are crossed by a wide river and a bridge.
    if (RIVER_CONNECTORS.indexOf(idx) !== -1) {
      RIVERS.push({
        connector: idx,
        x: (lo + hi) / 2,
        w: hi - lo,
        z0: top + ROOM_D + 8,
        z1: top + ROOM_D + 20,
        bridgeX: 0,
        bridgeW: 12,
      });
    }
    zCursor = top + ROOM_D + gap;
  }
  BOSS_POS.z = zCursor + 15;

  // Four side paths, as wide as the main route. Each narrows to a doorway with
  // a portal door that leads to a detached stone dungeon.
  for (let b = 0; b < 4; b++) {
    const idx = 2 + b * 3;
    const i = idx - 1;
    const top = ROOM_TOPS[idx];
    const cx = i % 2 === 0 ? -8 : 8;
    const side = i % 2 === 0 ? 1 : -1;
    const edge = cx + side * (ROOM_W / 2);
    const cz = top + ROOM_D / 2;
    // Detours run sideways out of the room; half of them open into a loop
    // around a central block before the door.
    const isLoop = b % 2 === 1;
    const outLen = isLoop ? 20 : 16;
    const outX = edge + side * (outLen / 2);
    const subX = side * 74;
    const subZ = cz + 60;

    LEVEL_ROOMS.push({
      id: "b" + idx + "a",
      x: outX,
      z: cz,
      w: outLen,
      d: 24,
    });

    let doorX;
    let doorZ;
    let doorW;
    let doorD;
    let backX;
    let backZ = cz;

    if (isLoop) {
      const near = edge + side * outLen;
      const far = near + side * 36;
      const mid = near + side * 18;
      LEVEL_ROOMS.push({
        id: "b" + idx + "u",
        x: mid,
        z: cz - 11,
        w: 36,
        d: 10,
      });
      LEVEL_ROOMS.push({
        id: "b" + idx + "s",
        x: mid,
        z: cz + 11,
        w: 36,
        d: 10,
      });
      LEVEL_ROOMS.push({
        id: "b" + idx + "n",
        x: near + side * 6,
        z: cz,
        w: 12,
        d: 12,
      });
      LEVEL_ROOMS.push({
        id: "b" + idx + "f",
        x: far - side * 6,
        z: cz,
        w: 12,
        d: 12,
      });
      doorX = far;
      doorZ = cz;
      doorW = 1.6;
      doorD = 12;
      backX = far - side * 3;
    } else {
      // Two bends: out, north, out again.
      LEVEL_ROOMS.push({
        id: "b" + idx + "b2",
        x: edge + side * 24,
        z: cz - 10,
        w: 16,
        d: 20,
      });
      LEVEL_ROOMS.push({
        id: "b" + idx + "c2",
        x: edge + side * 40,
        z: cz - 20,
        w: 16,
        d: 20,
      });
      LEVEL_ROOMS.push({
        id: "b" + idx + "t",
        x: edge + side * 53,
        z: cz - 20,
        w: 10,
        d: 10,
      });
      doorX = edge + side * 58;
      doorZ = cz - 20;
      doorW = 1.6;
      doorD = 10;
      backX = edge + side * 55;
      backZ = cz - 20;
    }
    LEVEL_ROOMS.push({
      id: "b" + idx + "b",
      name: "SUB-DUNGEON",
      x: subX,
      z: subZ,
      w: 22,
      d: 18,
      stone: true,
    });
    LEVEL_ROOMS.push({
      id: "b" + idx + "c",
      x: subX,
      z: subZ + 13.5,
      w: 10,
      d: 9,
      stone: true,
    });
    LEVEL_ROOMS.push({
      id: "b" + idx + "d",
      name: "SUB-DUNGEON",
      x: subX,
      z: subZ + 29,
      w: 26,
      d: 22,
      stone: true,
    });

    const door = {
      x: doorX,
      z: doorZ,
      w: doorW,
      d: doorD,
      area: 0,
      door: true,
      portal: true,
      label: "ENTER",
      tx: subX,
      tz: subZ + 5,
    };
    const exitDoor = {
      x: subX,
      z: subZ - 8.2,
      w: 8,
      d: 1.6,
      area: 0,
      door: true,
      portal: true,
      alwaysPresent: true,
      label: "LEAVE",
      tx: backX,
      tz: backZ,
    };
    const ambushGate = {
      x: subX,
      z: subZ - 6,
      w: 24,
      d: 1.6,
      area: 0,
      branchGate: b,
    };
    LEVEL_GATES.push(door, exitDoor, ambushGate);
    LEVEL_BRANCHES.push({
      room: "b" + idx + "b",
      hall: "b" + idx + "d",
      area: idx,
      count: 3 + b,
      done: false,
      cleared: false,
      armed: false,
      onExit: false,
      door: door,
      gate: ambushGate,
    });
  }

  // The five-room dungeon behind the c8 door: stones, twists and a gate.
  const DUNGEON = [
    { id: "dc8", x: 22, z: 272, w: 16, d: 6 },
    { id: "d1", x: -83, z: 512, w: 24, d: 18, stone: true },
    { id: "dc1", x: -62, z: 515, w: 18, d: 12, stone: true },
    { id: "d2", x: -43, z: 515, w: 22, d: 22, stone: true },
    { id: "dc2", x: -43, z: 532, w: 12, d: 14, stone: true },
    { id: "d3", x: -43, z: 550, w: 24, d: 22, stone: true },
    { id: "dc3", x: -64, z: 551, w: 20, d: 12, stone: true },
    { id: "d4", x: -83, z: 551, w: 22, d: 20, stone: true },
    { id: "dc4", x: -83, z: 570, w: 10, d: 20, stone: true },
    { id: "d5", x: -83, z: 590, w: 26, d: 22, stone: true },
  ];
  for (let i = 0; i < DUNGEON.length; i++) {
    const d = DUNGEON[i];
    LEVEL_ROOMS.push({
      id: d.id,
      name: "DUNGEON",
      x: d.x,
      z: d.z,
      w: d.w,
      d: d.d,
      stone: true,
    });
  }
  LEVEL_GATES.push(
    {
      x: 30,
      z: 272,
      w: 1.6,
      d: 6,
      area: 0,
      door: true,
      portal: true,
      alwaysPresent: true,
      label: "ENTER",
      tx: -83,
      tz: 517,
    },
    {
      x: -71,
      z: 512,
      w: 1.6,
      d: 8,
      area: 0,
      door: true,
      portal: true,
      alwaysPresent: true,
      label: "LEAVE",
      tx: 22,
      tz: 272,
    },
    {
      x: -83,
      z: 600,
      w: 8,
      d: 1.6,
      area: 0,
      door: true,
      portal: true,
      alwaysPresent: true,
      label: "ENTER",
      tx: 8,
      tz: 351,
    },
    { x: -83, z: 592, w: 30, d: 1.6, area: 0, ambushGate: true }
  );

  LEVEL_ROOMS.push({
    id: "boss",
    name: "SENTINEL'S HALL",
    x: 0,
    z: BOSS_POS.z,
    w: 62,
    d: 30,
  });
  LEVEL_AREAS.push({ name: "SENTINEL'S HALL", room: "boss", waves: [12, 12] });

  const ROOM_BY_ID = Object.create(null);
  for (let i = 0; i < LEVEL_ROOMS.length; i++) {
    const r = LEVEL_ROOMS[i];
    r.minX = r.x - r.w / 2;
    r.maxX = r.x + r.w / 2;
    r.minZ = r.z - r.d / 2;
    r.maxZ = r.z + r.d / 2;
    ROOM_BY_ID[r.id] = r;
  }

  function roomContains(id, x, z) {
    const r = ROOM_BY_ID[id];
    return !!r && x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
  }

  // Walkable mask: 1-unit cells, the union of every room and corridor.
  const CELL = 1;
  const GRID_COLS = Math.round((HALF_W * 2) / CELL);
  const GRID_ROWS = Math.round((HALF_D * 2) / CELL);
  const WALK = new Uint8Array(GRID_COLS * GRID_ROWS);
  const cellIndex = (i, j) => j * GRID_COLS + i;
  const cellX = (i) => -HALF_W + (i + 0.5) * CELL;
  const cellZ = (j) => -HALF_D + (j + 0.5) * CELL;
  const gridI = (x) => Math.floor((x + HALF_W) / CELL);
  const gridJ = (z) => Math.floor((z + HALF_D) / CELL);

  for (let i = 0; i < LEVEL_ROOMS.length; i++) {
    const r = LEVEL_ROOMS[i];
    const i0 = Math.max(0, gridI(r.minX));
    const i1 = Math.min(GRID_COLS - 1, gridI(r.maxX - 1e-4));
    const j0 = Math.max(0, gridJ(r.minZ));
    const j1 = Math.min(GRID_ROWS - 1, gridJ(r.maxZ - 1e-4));
    for (let j = j0; j <= j1; j++) {
      for (let ii = i0; ii <= i1; ii++) WALK[cellIndex(ii, j)] = 1;
    }
  }

  // Two stone walls break up the Sentinel's hall.
  const BOSS_WALLS = [
    { x: -13, z: BOSS_POS.z - 4, w: 3, d: 14 },
    { x: 13, z: BOSS_POS.z + 4, w: 3, d: 14 },
  ];
  for (let bwi = 0; bwi < BOSS_WALLS.length; bwi++) {
    const bw = BOSS_WALLS[bwi];
    const bi0 = Math.max(0, gridI(bw.x - bw.w / 2));
    const bi1 = Math.min(GRID_COLS - 1, gridI(bw.x + bw.w / 2 - 1e-4));
    const bj0 = Math.max(0, gridJ(bw.z - bw.d / 2));
    const bj1 = Math.min(GRID_ROWS - 1, gridJ(bw.z + bw.d / 2 - 1e-4));
    for (let bj = bj0; bj <= bj1; bj++) {
      for (let bi = bi0; bi <= bi1; bi++) WALK[cellIndex(bi, bj)] = 0;
    }
  }

  // Rivers cut through the long approaches: everything in the river band is
  // water except the bridge strip.
  for (let r = 0; r < RIVERS.length; r++) {
    const rv = RIVERS[r];
    const j0 = Math.max(0, gridJ(rv.z0));
    const j1 = Math.min(GRID_ROWS - 1, gridJ(rv.z1 - 1e-4));
    const i0 = Math.max(0, gridI(rv.x - rv.w / 2));
    const i1 = Math.min(GRID_COLS - 1, gridI(rv.x + rv.w / 2 - 1e-4));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (rv.chasm || Math.abs(cellX(i) - rv.bridgeX) > rv.bridgeW / 2) {
          WALK[cellIndex(i, j)] = 0;
        }
      }
    }
  }

  function walkableAt(x, z) {
    const i = gridI(x);
    const j = gridJ(z);
    if (i < 0 || j < 0 || i >= GRID_COLS || j >= GRID_ROWS) return false;
    return WALK[cellIndex(i, j)] === 1;
  }

  // Walls are the boundary of the walkable mask, merged into runs so a room
  // costs a handful of boxes rather than one per cell.
  const INNER_WALLS = [];
  function pushWall(minX, minZ, maxX, maxZ) {
    INNER_WALLS.push({
      minX: minX,
      minZ: minZ,
      maxX: maxX,
      maxZ: maxZ,
      x: (minX + maxX) / 2,
      z: (minZ + maxZ) / 2,
      w: maxX - minX,
      d: maxZ - minZ,
    });
  }
  {
    const T = 0.9;
    const walk = (i, j) =>
      i >= 0 && j >= 0 && i < GRID_COLS && j < GRID_ROWS
        ? WALK[cellIndex(i, j)]
        : 0;
    for (let j = 0; j <= GRID_ROWS; j++) {
      for (let side = 0; side < 2; side++) {
        let run = -1;
        for (let i = 0; i <= GRID_COLS; i++) {
          const here =
            i < GRID_COLS &&
            walk(i, j) === 1 &&
            walk(i, side === 0 ? j - 1 : j + 1) === 0;
          if (here && run < 0) run = i;
          if ((!here || i === GRID_COLS) && run >= 0) {
            const xa = -HALF_W + run * CELL;
            const xb = -HALF_W + i * CELL;
            const z = -HALF_D + j * CELL;
            if (side === 0) pushWall(xa, z - T, xb, z);
            else pushWall(xa, z, xb, z + T);
            run = -1;
          }
        }
      }
    }
    for (let i = 0; i <= GRID_COLS; i++) {
      for (let side = 0; side < 2; side++) {
        let run = -1;
        for (let j = 0; j <= GRID_ROWS; j++) {
          const here =
            j < GRID_ROWS &&
            walk(i, j) === 1 &&
            walk(side === 0 ? i - 1 : i + 1, j) === 0;
          if (here && run < 0) run = j;
          if ((!here || j === GRID_ROWS) && run >= 0) {
            const za = -HALF_D + run * CELL;
            const zb = -HALF_D + j * CELL;
            const x = -HALF_W + i * CELL;
            if (side === 0) pushWall(x - T, za, x, zb);
            else pushWall(x, za, x + T, zb);
            run = -1;
          }
        }
      }
    }
  }

  const WALL_H = 1.8;

  // The dungeon rooms sit apart from the main route: they get their own meshes
  // so they can be hidden while the player is outside.
  const DBOX = { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
  for (let i = 0; i < LEVEL_ROOMS.length; i++) {
    const r = LEVEL_ROOMS[i];
    if (r.id.charAt(0) !== "d" && r.id.charAt(0) !== "b") continue;
    DBOX.minX = Math.min(DBOX.minX, r.minX);
    DBOX.maxX = Math.max(DBOX.maxX, r.maxX);
    DBOX.minZ = Math.min(DBOX.minZ, r.minZ);
    DBOX.maxZ = Math.max(DBOX.maxZ, r.maxZ);
  }
  const inDungeonBox = (x, z, pad) =>
    x > DBOX.minX - pad &&
    x < DBOX.maxX + pad &&
    z > DBOX.minZ - pad &&
    z < DBOX.maxZ + pad;
  let dungeonWallInst = null;
  let dungeonFloor = null;

  {
    const mainWalls = [];
    const dungeonWalls = [];
    for (let i = 0; i < INNER_WALLS.length; i++) {
      const wl = INNER_WALLS[i];
      (inDungeonBox(wl.x, wl.z, 3) ? dungeonWalls : mainWalls).push(wl);
    }
    const buildInst = (list, mat) => {
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        mat,
        Math.max(1, list.length)
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < list.length; i++) {
        const wl = list[i];
        dummy.position.set(wl.x, WALL_H / 2, wl.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(wl.w, WALL_H, wl.d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.count = list.length;
      scene.add(inst);
      return inst;
    };
    wallInst = buildInst(mainWalls, innerWallMat);
    dungeonWallInst = buildInst(dungeonWalls, innerWallMat);
    dungeonWallInst.visible = false;
  }

  // Path floor: one merged mesh built from the walkable cells, so the route is
  // the only ground and everything outside it reads as void.
  {
    const buildFloor = (dungeonPass) => {
      const pos = [];
      const uvs = [];
      const idx = [];
      for (let j = 0; j < GRID_ROWS; j++) {
        for (let i = 0; i < GRID_COLS; i++) {
          if (!WALK[cellIndex(i, j)]) continue;
          const x0 = -HALF_W + i * CELL;
          const x1 = x0 + CELL;
          const z0 = -HALF_D + j * CELL;
          const z1 = z0 + CELL;
          const inBox = inDungeonBox(x0 + 0.5, z0 + 0.5, 1);
          if (inBox !== dungeonPass) continue;
          const v = pos.length / 3;
          pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
          uvs.push(x0, z0, x1, z0, x1, z1, x0, z1);
          idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, floorMatGrid);
      scene.add(mesh);
      return mesh;
    };
    floor = buildFloor(false);
    dungeonFloor = buildFloor(true);
    dungeonFloor.visible = false;
  }

  // Stone floor for the detached sub-dungeons.
  function makeStoneTexture() {
    const S = 128;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");
    g.fillStyle = "#4a4f57";
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const off = (y % 2) * 16;
        const px = (x * 32 + off) % S;
        const py = y * 32;
        g.fillStyle = ["#545a63", "#4c525a", "#5a606a"][(x + y) % 3];
        g.fillRect(px + 1, py + 1, 30, 30);
        g.strokeStyle = "#31353b";
        g.lineWidth = 2;
        g.strokeRect(px + 1, py + 1, 30, 30);
      }
    }
    for (let i = 0; i < 240; i++) {
      g.fillStyle = Math.random() < 0.5 ? "#3d424a" : "#616772";
      g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const stoneMat = new THREE.MeshLambertMaterial({ map: makeStoneTexture() });
  for (let i = 0; i < LEVEL_ROOMS.length; i++) {
    const r = LEVEL_ROOMS[i];
    if (!r.stone) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), stoneMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(r.x, 0.03, r.z);
    scene.add(m);
  }

  // Water and bridges.
  let CHASM_BRIDGE = null;
  const waterMat = new THREE.MeshLambertMaterial({
    color: 0x1c4d78,
    emissive: 0x071a2b,
  });
  const bridgeMat = new THREE.MeshLambertMaterial({
    color: 0x6b4a2a,
    emissive: 0x140b04,
  });
  for (let r = 0; r < RIVERS.length; r++) {
    const rv = RIVERS[r];
    const wm = new THREE.Mesh(
      new THREE.PlaneGeometry(rv.w, rv.z1 - rv.z0),
      waterMat
    );
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(rv.x, 0.04, (rv.z0 + rv.z1) / 2);
    scene.add(wm);
    const bm = new THREE.Mesh(
      new THREE.BoxGeometry(rv.bridgeW, 0.16, rv.z1 - rv.z0 + 2),
      bridgeMat
    );
    bm.position.set(rv.bridgeX, 0.08, (rv.z0 + rv.z1) / 2);
    scene.add(bm);
    if (rv.chasm) CHASM_BRIDGE = bm;
  }

  // Scattered grass tufts, part of the same map theme. One instanced draw.
  const TUFT_COUNT = 200;
  const tuftGeo = new THREE.ConeGeometry(0.11, 0.5, 3);
  const tuftMat = new THREE.MeshLambertMaterial({ color: 0x3f8a2e });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, TUFT_COUNT);
  {
    const dummy = new THREE.Object3D();
    let placed = 0;
    let guard = 0;
    while (placed < TUFT_COUNT && guard < TUFT_COUNT * 80) {
      guard++;
      const i = (Math.random() * GRID_COLS) | 0;
      const j = (Math.random() * GRID_ROWS) | 0;
      if (!WALK[cellIndex(i, j)]) continue;
      const x = cellX(i) + rand(-0.35, 0.35);
      const z = cellZ(j) + rand(-0.35, 0.35);
      dummy.position.set(x, 0.2, z);
      dummy.rotation.set(0, Math.random() * TAU, 0);
      const s = rand(0.7, 1.35);
      dummy.scale.set(s, rand(0.8, 1.4), s);
      dummy.updateMatrix();
      tufts.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    tufts.count = placed;
    tufts.instanceMatrix.needsUpdate = true;
  }
  tufts.visible = false;
  scene.add(tufts);

  // Detour doors: a heavy wooden slab that lifts out of the way when you reach
  // it. It is only present on some runs.
  const gateMat = new THREE.MeshLambertMaterial({
    color: 0x7a4a26,
    emissive: 0x1a0c04,
  });
  const arenaGateMat = new THREE.MeshLambertMaterial({
    color: 0x3a465c,
    emissive: 0x101a2a,
  });
  const rubbleMat = new THREE.MeshLambertMaterial({
    color: 0x4a4038,
    emissive: 0x140f0a,
  });
  const GATES = LEVEL_GATES;
  for (let i = 0; i < GATES.length; i++) {
    const g = GATES[i];
    g.minX = g.x - g.w / 2;
    g.maxX = g.x + g.w / 2;
    g.minZ = g.z - g.d / 2;
    g.maxZ = g.z + g.d / 2;
    g.open = false;
    g.opening = false;
    g.t = 0;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(g.w, 3.2, g.d),
      g.bridgeGate ? rubbleMat : g.arenaGate ? arenaGateMat : gateMat
    );
    m.position.set(g.x, 1.6, g.z);
    g.mesh = m;
    scene.add(m);
  }
  let ARENA_GATE = null;
  for (let i = 0; i < GATES.length; i++) {
    if (GATES[i].arenaGate) ARENA_GATE = GATES[i];
  }

  const NAV_CS = 1;
  const NAV_COLS = GRID_COLS;
  const NAV_ROWS = GRID_ROWS;
  const NAV_SIZE = NAV_COLS * NAV_ROWS;
  const NAV_CLEARANCE = 1.8;
  const navBlocked = new Uint8Array(NAV_SIZE);
  const navDist = new Int32Array(NAV_SIZE);
  const navQueue = new Int32Array(NAV_SIZE);
  let navPlayerCell = -1;
  const coopNav = Object.create(null);

  function buildNav() {
    for (let j = 0; j < NAV_ROWS; j++) {
      for (let i = 0; i < NAV_COLS; i++) {
        let blocked = walkableAt(cellX(i), cellZ(j)) ? 0 : 1;
        if (!blocked) {
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * TAU;
            if (
              !walkableAt(
                cellX(i) + Math.cos(ang) * NAV_CLEARANCE,
                cellZ(j) + Math.sin(ang) * NAV_CLEARANCE
              )
            ) {
              blocked = 1;
              break;
            }
          }
        }
        navBlocked[cellIndex(i, j)] = blocked;
      }
    }
    for (let g = 0; g < GATES.length; g++) {
      const gate = GATES[g];
      if (gate.open) continue;
      const i0 = Math.max(0, gridI(gate.minX));
      const i1 = Math.min(NAV_COLS - 1, gridI(gate.maxX));
      const j0 = Math.max(0, gridJ(gate.minZ));
      const j1 = Math.min(NAV_ROWS - 1, gridJ(gate.maxZ));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) navBlocked[cellIndex(i, j)] = 1;
      }
    }
  }
  buildNav();

  // ---------------------------------------------------------------------------
  // Player model
  // ---------------------------------------------------------------------------

  const playerGroup = new THREE.Group();
  const gunMat = new THREE.MeshLambertMaterial({ color: 0x9fb6c9, emissive: 0x000000 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x2b8cff });
  let coreMesh;
  let shipMesh = null;
  let gunMesh = null;
  {
    // The player is a floating bulb: a dark faceted cage around a glowing core.
    shipMesh = new THREE.Group();
    const bulbY = 1.15;
    shipMesh.position.y = 0;
    // Flat pure blue, drawn on top so no cage strut shows across it.
    const bulbCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.38, 0),
      new THREE.MeshBasicMaterial({ color: 0x2fe3ea, depthTest: false })
    );
    bulbCore.renderOrder = 20;
    // Soft blue light so the bulb glows in the dark level.
    const bulbLight = new THREE.PointLight(0x4fb4ff, 1.6, 22, 2);
    shipMesh.add(bulbLight);
    bulbCore.position.y = 0;
    shipMesh.add(bulbCore);
    const bulbHalo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.48, 0),
      new THREE.MeshBasicMaterial({
        color: 0x49d8ff,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    bulbHalo.position.y = 0;
    shipMesh.add(bulbHalo);
    // Chunky struts forming the faceted cage.
    // Bright enough to read against the dark floor (it was invisible before).
    const strutMat = new THREE.MeshLambertMaterial({
      color: 0xd8e4ef,
      emissive: 0x44586c,
    });
    // Six-sided cage: six upright bars on a hexagon, plus three hex bands.
    for (let bi = 0; bi < 6; bi++) {
      const ang = (bi / 6) * Math.PI * 2;
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 1.32, 0.15),
        strutMat
      );
      strut.position.set(Math.cos(ang) * 0.52, 0, Math.sin(ang) * 0.52);
      shipMesh.add(strut);
    }
    for (let band = 0; band < 3; band++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.1, 4, 6),
        strutMat
      );
      ring.position.y = -0.42 + band * 0.42;
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = Math.PI / 6;
      shipMesh.add(ring);
    }

    playerGroup.add(shipMesh);

    gunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.95),
      gunMat
    );
    gunMesh.position.set(0, 0.95, 0.55);
    playerGroup.add(gunMesh);

    // Six-sided pyramid: the player's body.
  coreMesh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 6), coreMat);
    coreMesh.position.set(0, 1.5, 0.05);
    coreMesh.visible = false; // was showing as a stray blue dot
    playerGroup.add(coreMesh);
  }
  // Ballistic shield held in front; the SWET lettering is graphics-2/3 only.
  const ballisticGroup = new THREE.Group();
  const ballisticBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.6, 0.18),
    new THREE.MeshLambertMaterial({ color: 0x0b0d12, emissive: 0x030406 })
  );
  ballisticBoard.position.y = 0.1;
  ballisticGroup.add(ballisticBoard);
  const swetCanvas = document.createElement("canvas");
  swetCanvas.width = 256;
  swetCanvas.height = 256;
  const swetCtx = swetCanvas.getContext("2d");
  swetCtx.fillStyle = "#0b0d12";
  swetCtx.fillRect(0, 0, 256, 256);
  swetCtx.fillStyle = "#ffffff";
  swetCtx.font = "bold 72px ui-monospace, Consolas, monospace";
  swetCtx.textAlign = "center";
  swetCtx.textBaseline = "middle";
  swetCtx.fillText("SWET", 128, 128);
  const swetTex = new THREE.CanvasTexture(swetCanvas);
  const swetMat = new THREE.MeshBasicMaterial({
    map: swetTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const swetPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.4), swetMat);
  swetPlane.position.set(0, 0.1, 0.1);
  ballisticGroup.add(swetPlane);
  ballisticGroup.position.set(0, 0.7, 0.85);
  ballisticGroup.visible = false;
  playerGroup.add(ballisticGroup);

  // The block volume is deliberately larger than the board it belongs to.
  // The visible board is 2.2 x 2.6 x 0.18 local units (x PLAYER_SCALE 0.8, so
  // 1.76 wide and 0.14 thick in world space, centred 0.68 ahead of the player).
  // This slab is 2.6 wide and 1.2 deep: it covers the rim, keeps fast rounds
  // from tunnelling through the plane, and catches shots that clip the edge.
  const SHIELD_HB_HALF_W = 1.3;
  const SHIELD_HB_NEAR = 0.15;
  const SHIELD_HB_FAR = 1.35;

  playerGroup.scale.setScalar(PLAYER_SCALE);
  playerGroup.visible = false;
  scene.add(playerGroup);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x2b8cff,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const playerRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 24), ringMat);
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.02;
  playerRing.visible = false;
  scene.add(playerRing);

  const rampageMat = new THREE.MeshBasicMaterial({
    color: 0xff7a2a,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rampageRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.3, 24), rampageMat);
  rampageRing.rotation.x = -Math.PI / 2;
  rampageRing.position.y = 0.04;
  rampageRing.visible = false;
  scene.add(rampageRing);

  // ---------------------------------------------------------------------------
  // Enemy assets
  // ---------------------------------------------------------------------------

  const bruteGeo = new THREE.DodecahedronGeometry(1.8, 0);
  bruteGeo.scale(1, 0.55, 1);

  const runnerGeo = new THREE.OctahedronGeometry(0.9, 0);
  runnerGeo.scale(1, 0.7, 1);

  const leadGeo = new THREE.CylinderGeometry(1.05, 1.05, 1.2, 8);
  const rusherGeo = new THREE.OctahedronGeometry(0.95, 0);
  rusherGeo.scale(1, 0.8, 1);
  const ravagerGeo = new THREE.OctahedronGeometry(1.1, 0);
  ravagerGeo.scale(1, 0.85, 1);
  const eliteLeadGeo = new THREE.CylinderGeometry(1.25, 1.25, 1.5, 8);

  const bossGeo = new THREE.IcosahedronGeometry(2.5, 0);
  const bossMat = new THREE.MeshLambertMaterial({
    color: 0x2f6fe0,
    emissive: 0x0c2158,
  });
  function applyWarlordLook() {
    bossMat.color.setHex(0xff8a1f);
    bossMat.emissive.setHex(0x5a2600);
    BOSS_CROWN_MAT.color.setHex(0xffb347);
    BOSS_CROWN_MAT.emissive.setHex(0x5a3200);
  }
  const BOSS_CROWN_GEO = new THREE.TorusGeometry(2.0, 0.22, 6, 18);
  const BOSS_CROWN_MAT = new THREE.MeshLambertMaterial({
    color: 0x7fb4ff,
    emissive: 0x1c3f8f,
  });

  const ENEMY_GEO = {
    grunt: new THREE.BoxGeometry(1.7, 1.5, 1.7),
    runner: runnerGeo,
    spitter: new THREE.CylinderGeometry(0.65, 0.95, 1.5, 6),
    brute: bruteGeo,
    charger: new THREE.BoxGeometry(1.1, 1.1, 2.0),
    warden: new THREE.CylinderGeometry(0.45, 1.15, 2.2, 6),
    shield: new THREE.BoxGeometry(1.6, 1.6, 1.4),
    lead: leadGeo,
    armored: new THREE.BoxGeometry(1.8, 1.8, 1.8),
    necromancer: new THREE.ConeGeometry(1.05, 2.2, 6),
    gunner: new THREE.BoxGeometry(1.5, 1.3, 1.5),
    rusher: rusherGeo,
    elitelead: eliteLeadGeo,
    ravager: ravagerGeo,
    healer: new THREE.IcosahedronGeometry(1.0, 0),
    siren: new THREE.ConeGeometry(1.0, 1.6, 6),
    bulwark: new THREE.CylinderGeometry(1.4, 1.6, 1.8, 6),
    general: new THREE.BoxGeometry(1.3, 1.8, 1.1),
    ghost: new THREE.CylinderGeometry(0.5, 0.95, 1.9, 6),
    splitter: new THREE.OctahedronGeometry(1.1, 0),
    breaker: new THREE.OctahedronGeometry(1.45, 0),
    boss1: bossGeo,
  };

  const ENEMY_MAT = {
    grunt: new THREE.MeshLambertMaterial({ color: 0x6b5bd6 }),
    runner: new THREE.MeshLambertMaterial({ color: 0xd94f74 }),
    spitter: new THREE.MeshLambertMaterial({ color: 0xd99a3a }),
    brute: new THREE.MeshLambertMaterial({ color: 0x3fae9a }),
    charger: new THREE.MeshLambertMaterial({ color: 0xb44fd9 }),
    warden: new THREE.MeshLambertMaterial({ color: 0x2fb6d9 }),
    shield: new THREE.MeshLambertMaterial({ color: 0x6f8fa8 }),
    lead: new THREE.MeshLambertMaterial({ color: 0xa7b4bf, emissive: 0x1a232b }),
    armored: new THREE.MeshLambertMaterial({ color: 0x5f6d78, emissive: 0x0f151a }),
    necromancer: new THREE.MeshLambertMaterial({ color: 0x9a5cf0, emissive: 0x1b0b33 }),
    gunner: new THREE.MeshLambertMaterial({ color: 0xc95d4c, emissive: 0x2a0d09 }),
    rusher: new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x3a2a00 }),
    elitelead: new THREE.MeshLambertMaterial({ color: 0xa7b4bf, emissive: 0x1a232b }),
    ravager: new THREE.MeshLambertMaterial({ color: 0xffd23c, emissive: 0x3a2a00 }),
    healer: new THREE.MeshLambertMaterial({ color: 0x6ee7a0, emissive: 0x0c2a18 }),
    siren: new THREE.MeshLambertMaterial({ color: 0xe8c95e, emissive: 0x3a2c04 }),
    bulwark: new THREE.MeshLambertMaterial({ color: 0x6f8fa8 }),
    general: new THREE.MeshLambertMaterial({ color: 0xc95d4c, emissive: 0x2a0d09 }),
    ghost: new THREE.MeshLambertMaterial({
      color: 0xdce9ff,
      emissive: 0x2c3f5c,
      transparent: true,
      opacity: 0.78,
    }),
    splitter: new THREE.MeshLambertMaterial({
      color: 0x5a3f26,
      emissive: 0x1a1208,
    }),
    breaker: new THREE.MeshLambertMaterial({
      color: 0xff8fc4,
      emissive: 0x3a1024,
    }),
    boss1: bossMat,
  };
  const ELITE_LEAD_BROKEN_MAT = new THREE.MeshLambertMaterial({
    color: 0x8a4b33,
    emissive: 0x2a0d09,
  });

  const WARDEN_BATON_GEO = new THREE.BoxGeometry(0.16, 0.16, 2.0);
  const WARDEN_BATON_MAT = new THREE.MeshLambertMaterial({ color: 0xe0c46a });
  const SHIELD_GEO = new THREE.BoxGeometry(3.6, 2.2, 0.8);
  const SHIELD_MAT = new THREE.MeshLambertMaterial({
    color: 0xa9d4e8,
    emissive: 0x16384a,
  });
  const BULWARK_SHIELD_MAT = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0x3a4048,
  });
  const RAVAGER_SHIELD_GEO = (function () {
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.3);
    shape.lineTo(-1.2, -1.0);
    shape.lineTo(1.2, -1.0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.25,
      bevelEnabled: false,
    });
    geo.center();
    return geo;
  })();
  const GENERAL_BADGE_GEO = new THREE.BoxGeometry(0.24, 0.18, 0.06);
  const GENERAL_BADGE_MAT = new THREE.MeshLambertMaterial({
    color: 0xffd95e,
    emissive: 0x3a2a00,
  });
  const WALKIE_GEO = new THREE.BoxGeometry(0.16, 0.34, 0.12);
  const WALKIE_MAT = new THREE.MeshLambertMaterial({
    color: 0x2a2f36,
    emissive: 0x0a0d10,
  });
  const WALKIE_ANT_GEO = new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6);
  const WALKIE_ANT_MAT = new THREE.MeshLambertMaterial({ color: 0x11151a });
  const SKEL_BODY_GEO = new THREE.BoxGeometry(0.6, 1.2, 0.42);
  const SKEL_MAT = new THREE.MeshLambertMaterial({
    color: 0xe8e2d0,
    emissive: 0x2a2820,
  });
  const SKEL_CALCIUM_MAT = new THREE.MeshLambertMaterial({
    color: 0xbfe8a8,
    emissive: 0x1a2a10,
  });
  const GIANT_SHIELD_GEO = new THREE.BoxGeometry(1.4, 1.6, 0.18);
  const GIANT_SHIELD_MAT = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0x3a4048,
  });
  const ICE_CUBE_GEO = new THREE.BoxGeometry(1, 1, 1);
  const ICE_CUBE_MAT = new THREE.MeshLambertMaterial({
    color: 0x9fe8ff,
    emissive: 0x2a6f9f,
    transparent: true,
    opacity: 0.5,
  });
  const ARMOR_RING_GEO = new THREE.RingGeometry(0.95, 1.15, 24);
  const ARMOR_RING_MAT = new THREE.MeshBasicMaterial({
    color: 0xdfe9f2,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ARMOR_SHELL_GEO = new THREE.BoxGeometry(2.1, 2.1, 2.1);
  const ARMOR_SHELL_MAT = new THREE.MeshBasicMaterial({
    color: 0x9fd8ff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const BUBBLE_GEO = new THREE.SphereGeometry(1.0, 14, 10);
  const BUBBLE_MAT = new THREE.MeshBasicMaterial({
    color: 0x9fd8ff,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const TURRET_BASE_GEO = new THREE.CylinderGeometry(0.45, 0.55, 0.4, 8);
  const TURRET_BASE_MAT = new THREE.MeshLambertMaterial({ color: 0x9fb6c9 });
  const TURRET_BARREL_GEO = new THREE.BoxGeometry(0.18, 0.18, 0.9);
  const TURRET_BARREL_MAT = new THREE.MeshLambertMaterial({ color: 0xdfefff });

  const BODY_Y = { grunt: 0.75, runner: 0.65, spitter: 0.75, brute: 1.0, charger: 0.55, warden: 1.1, shield: 0.8, lead: 0.8, armored: 0.9, necromancer: 1.0, gunner: 0.7, rusher: 0.7, elitelead: 0.85, ravager: 0.75, healer: 0.8, siren: 0.8, bulwark: 0.9, general: 0.9, ghost: 0.95, splitter: 0.9, breaker: 1.1, boss1: 2.7 };

  const shadowGeo = new THREE.CircleGeometry(1, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  function makeWeakTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.22, "#fff3a6");
    grad.addColorStop(0.45, "#ffd23c");
    grad.addColorStop(0.62, "#ff5a2a");
    grad.addColorStop(0.8, "rgba(255,60,70,0.5)");
    grad.addColorStop(1, "rgba(255,60,70,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(32, 32, 31, 0, TAU);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeShieldedWeakTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.22, "#d6f6ff");
    grad.addColorStop(0.45, "#4fc3ff");
    grad.addColorStop(0.62, "#2b8cff");
    grad.addColorStop(0.8, "rgba(80,170,255,0.5)");
    grad.addColorStop(1, "rgba(80,170,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(32, 32, 31, 0, TAU);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const weakMat = new THREE.SpriteMaterial({
    map: makeWeakTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const weakMatShielded = new THREE.SpriteMaterial({
    map: makeShieldedWeakTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const localWeakSprite = new THREE.Sprite(weakMat);
  localWeakSprite.scale.setScalar(PVP_WEAK_R * 4.2);
  localWeakSprite.visible = false;
  scene.add(localWeakSprite);

  const remoteModels = {};
  const REMOTE_GEO = new THREE.ConeGeometry(0.72, 1.7, 6);
  const REMOTE_COLORS = [0x5ee0d8, 0xffd166, 0xc084fc, 0xfb923c, 0x5ee08a];

  let swordSlashGroup = null;
  let swordSlashMesh = null;
  let swordSlashFrom = 0;
  let swordSlashTo = 0;
  const swordConeGroup = new THREE.Group();
  {
    const range = WEAPONS.sword.range;
    const cone = WEAPONS.sword.cone;
    const half = cone / 2;
    const segs = 28;
    const verts = [0, 0, 0];
    const edgePts = [new THREE.Vector3(0, 0.01, 0)];
    for (let i = 0; i <= segs; i++) {
      const a = -half + (cone * i) / segs;
      const x = Math.sin(a) * range;
      const z = Math.cos(a) * range;
      verts.push(x, 0, z);
      edgePts.push(new THREE.Vector3(x, 0.01, z));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    const idx = [];
    for (let i = 0; i < segs; i++) idx.push(0, i + 1, i + 2);
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x9fe8ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xc8f2ff,
      transparent: true,
      opacity: 0.85,
    });
    const fill = new THREE.Mesh(geo, fillMat);
    const edge = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(edgePts),
      edgeMat
    );

    const cVerts = [0, 0, 0];
    const cEdgePts = [];
    const cSegs = 64;
    for (let i = 0; i < cSegs; i++) {
      const a = (Math.PI * 2 * i) / cSegs;
      const x = Math.sin(a) * range;
      const z = Math.cos(a) * range;
      cVerts.push(x, 0, z);
      cEdgePts.push(new THREE.Vector3(x, 0.01, z));
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute("position", new THREE.Float32BufferAttribute(cVerts, 3));
    const cIdx = [];
    for (let i = 0; i < cSegs; i++) {
      cIdx.push(0, i + 1, ((i + 1) % cSegs) + 1);
    }
    cGeo.setIndex(cIdx);
    cGeo.computeVertexNormals();
    const circleFill = new THREE.Mesh(cGeo, fillMat);
    const circleEdge = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(cEdgePts),
      edgeMat
    );
    fill.visible = false;
    circleFill.visible = false;
    circleEdge.visible = false;

    const slashSpan = Math.PI * 0.42;
    const sInner = range * 0.5;
    const sOuter = range * 0.94;
    const sSegs = 26;
    const sVerts = [];
    const sIdx = [];
    for (let i = 0; i <= sSegs; i++) {
      const a = -slashSpan / 2 + (slashSpan * i) / sSegs;
      const s = Math.sin(a);
      const c = Math.cos(a);
      sVerts.push(s * sInner, 0, c * sInner);
      sVerts.push(s * sOuter, 0, c * sOuter);
    }
    for (let i = 0; i < sSegs; i++) {
      const b = i * 2;
      sIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.Float32BufferAttribute(sVerts, 3));
    sGeo.setIndex(sIdx);
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    swordSlashMesh = new THREE.Mesh(sGeo, slashMat);
    swordSlashGroup = new THREE.Group();
    swordSlashGroup.add(swordSlashMesh);
    swordSlashGroup.position.y = 0.02;
    swordSlashGroup.visible = false;

    swordConeGroup.add(fill);
    swordConeGroup.add(edge);
    swordConeGroup.add(circleFill);
    swordConeGroup.add(circleEdge);
    swordConeGroup.add(swordSlashGroup);
    swordConeGroup.visible = false;
    swordConeGroup.position.y = 0.04;
    scene.add(swordConeGroup);
  }

  const flameGroup = new THREE.Group();
  const flameLayers = [];
  {
    const range = WEAPONS.flame.range;
    const cone = WEAPONS.flame.cone;
    const half = cone / 2;
    const segs = 28;
    const specs = [
      { f: 1.0, color: 0xff4a12, opacity: 0.2, y: 0.0 },
      { f: 0.76, color: 0xff9a2a, opacity: 0.28, y: 0.012 },
      { f: 0.48, color: 0xffe98a, opacity: 0.36, y: 0.024 },
    ];
    for (let s = 0; s < specs.length; s++) {
      const spec = specs[s];
      const r = range * spec.f;
      const verts = [0, 0, 0];
      for (let i = 0; i <= segs; i++) {
        const a = -half + (cone * i) / segs;
        verts.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      const idx = [];
      for (let i = 0; i < segs; i++) idx.push(0, i + 1, i + 2);
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: spec.opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = spec.y;
      flameGroup.add(mesh);
      flameLayers.push({ mesh: mesh, base: spec.opacity, phase: s * 1.7 });
    }
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffcf6a,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 18), glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.03;
    flameGroup.add(glow);
    flameLayers.push({ mesh: glow, base: 0.5, phase: 0.6 });
    flameGroup.visible = false;
    flameGroup.position.y = 0.06;
    scene.add(flameGroup);
  }

  // ---------------------------------------------------------------------------
  // Bullet pools
  // ---------------------------------------------------------------------------

  function makePool(geo, mat, count) {
    const free = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      free.push(m);
    }
    return {
      take() {
        return free.length ? free.pop() : null;
      },
      give(m) {
        m.visible = false;
        free.push(m);
      },
    };
  }

  const pPool = makePool(
    new THREE.SphereGeometry(0.17, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xbfe9ff }),
    80
  );
  const ePool = makePool(
    new THREE.SphereGeometry(0.3, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xff5a5a }),
    50
  );
  const gPool = makePool(
    new THREE.SphereGeometry(0.28, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xffb24a, emissive: 0x5a2a00 }),
    16
  );

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const enemies = [];
  const pbullets = [];
  const ebullets = [];
  const grenades = [];
  const shockwaves = [];
  const bombs = [];
  let strikeMark = null;
  const staffBeams = [];
  const minions = [];
  const MINION_CAP = 7;
  const MINION_HP = 101;
  const GIANT_HP = 200;
  const GIANT_SHIELD_HP = 100;
  const CALCIUM_HP = 50;
  const BASIC_HP = 150;
  const BASIC_DEFENSE = 0.1;
  const BASIC_MELEE = 2;
  const SKELETON_SWING_FX = 0.35;
  const SKELETON_ATTACK_LOCK = 1.0;
  const SWORD_BACKOFF = 3.0;
  const markers = [];
  const particles = [];

  const player = {
    x: 0,
    z: -112,
    r: 0.7 * PLAYER_SCALE,
    speed: 15.5 * PLAYER_SPEED_SCALE,
    aimX: 0,
    aimZ: 1,
    yaw: 0,
    cool: 0,
    cool2: 0,
    fireRate: 0.16,
    dashTime: 0,
    dashCool: 0,
    dashDx: 0,
    dashDz: 0,
    invuln: 0,
    heat: 0,
    overheated: false,
    weakAngle: 0,
    weakSpd: 1.7,
    pvpHp: PVP_HP,
    pvpKills: 0,
    secondWindHp: 1,
    cardHp: 1,
    alive: false,
    stun: 0,
  };

  const keys = new Set();
  const mouse = { x: (window.innerWidth || W) / 2, y: (window.innerHeight || H) / 2 };
  let mouseDown = false;
  let rect = null;

  let state = "title";
  let mode = "waves";
  let paused = false;
  let wave = 1;
  let areaIndex = 0;
  let areaActive = false;
  let areaWaveEnd = 0;
  let arenaGateSummoned = false;
  let portalCd = 0;
  let bridgeState = 0;
  let bridgeT = 0;
  let bridgeLever = null;
  let bridgeGrunt = null;
  const bridgeChunks = [];
  const bridgeBlasts = [];
  // Cinematic state for the detonation (null when no cutscene is running).
  let bridgeCut = null;
  let bridgeRemote = null;
  let bridgeButtonMat = null;
  let bridgeShake = 0;
  let bridgeBeep = -1;
  let bridgeRubbleShown = false;
  let bridgeWaitT = 0;
  let bridgeLight = null;
  // Sentinel spawn cutscene (dead shields on the hall floor).
  let sentinelCut = null;
  let sentinelCutDone = false;
  let sentinelBoss = null;
  let sentinelShield = null;
  let sentinelWaveRing = null;
  let sentinelShake = 0;
  const sentinelProps = [];
  // Exit-door cutscene after the Sentinel falls (into level 2).
  let doorCut = null;
  let doorProp = null;
  let doorFade = 0;
  let doorCutShown = false;
  let dungeonAmbush = 0;
  let dungeonTimer = 0;
  let arenaState = 0;
  let arenaWave = 0;
  let arenaToSpawn = 0;
  let arenaSpawnT = 0;
  // Final warden wave: reinforcements arrive by parachute once half are down.
  let arenaDrop = 0;
  let arenaDropT = 0;
  let arenaPlane = null;
  const arenaChutes = [];
  let score = 0;
  let kills = 0;
  let intermission = 0;
  let banner = null;
  let time = 0;

  let selectedWeapon = "rifle";
  let selectedOffhand = "ballisticshield";
  let offhandCool = 0;
  let offhandHeat = 0;
  let offhandOverheated = false;
  let playerSlowT = 0;
  let playerShoveX = 0;
  let playerShoveZ = 0;
  let playerShoveActive = false;
  let playerShockSlowT = 0;
  let playerShockSlowDelay = 0;
  let shieldStunT = 0;
  let offhandShot = false;
  let selectedAbility = "none";

  // Enemy logbooks: collected once, then the index entry is readable.
  let logbooks = {};
  try {
    logbooks =
      JSON.parse(localStorage.getItem("weakspot3d_logbooks") || "{}") || {};
  } catch (err) {
    logbooks = {};
  }
  function hasLogbook(type) {
    return !!logbooks[type];
  }
  function saveLogbooks() {
    try {
      localStorage.setItem("weakspot3d_logbooks", JSON.stringify(logbooks));
    } catch (err) {}
  }
  const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@";
  // The garbled text re-rolls a few times per second instead of every frame.
  let scrambleTick = 0;
  function scramble(n) {
    let out = "";
    let st = (scrambleTick * 2654435761 + 1013904223) >>> 0;
    for (let i = 0; i < n; i++) {
      st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
      out += SCRAMBLE_CHARS[st % SCRAMBLE_CHARS.length];
    }
    return out;
  }
  let gatlingRev = 0;
  let gatlingRightHeld = false;
  let gatlingBloom = 0;
  let spinAngle = 0;
  let playerSpinT = 0;
  let playerSpinVel = 0;

  function startPlayerSpin(w) {
    const dmg = (w && w.damage ? w.damage : 1) * ((w && w.pellets) || 1);
    playerSpinT = 0.55;
    playerSpinVel = 8 + dmg * 3.6;
  }
  const GATLING_REV_UP = 1;
  const GATLING_REV_DOWN = 0.6;

  function modsAbilityActive() {
    return selectedAbility === "mods";
  }

  function gatlingRevUpTime() {
    // With the WEAPON MODS ability the gun spins up instantly.
    return modsAbilityActive() ? 0 : GATLING_REV_UP;
  }
  function gatlingSpeedMul() {
    let m = 1;
    if (selectedWeapon === "gatling") m = gatlingRev > 0.05 ? 0.7 : 0.9;
    // Carrying the turret on your back costs 5% speed.
    if (gunTurret && gunTurret.carried) m *= 0.95;
    return m;
  }
  // Consumables: at most two kinds may be carried into a run.
  const CONSUMABLES = {
    energy: {
      name: "ENERGY CELL",
      desc: "DRAINS 50% HEAT  ·  THROWN BLAST: 1 DMG + KNOCKBACK",
      cool: 10,
      use() {
        // Only half the heat goes, and it leaves at ten times the normal rate.
        const drained = player.heat * 0.5;
        player.heat = Math.max(0, player.heat - drained * 10);
        if (player.heat <= OVERHEAT_RESET * heatCapacity()) {
          player.overheated = false;
        }
        burst(player.x, 1, player.z, "#ffd95e", 5, 12, 10);
        throwEnergyCell(drained);
      },
    },
  };
  const GRENADE_RANGE = 7;
  const CONSUMABLE_ORDER = ["energy", "grenade", "molotov"];
  CONSUMABLES.grenade = {
    name: "GRENADE",
    desc: "5 DMG CLOSE  ·  3 DMG OUT TO SWORD RANGE  ·  8 SHRAPNEL",
    cool: 14,
    use() {
      const cx = aimPoint.x;
      const cz = aimPoint.z;
      let hit = 0;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const d = Math.hypot(e.x - cx, e.z - cz);
        if (d <= GRENADE_RANGE * 0.5) {
          damageEnemyBody(e, 5, "shockwave");
          hit++;
        } else if (d <= GRENADE_RANGE) {
          damageEnemyBody(e, 3, "shockwave");
          hit++;
        }
      }
      spawnShockwave(cx, cz, GRENADE_RANGE, 0xffb24a, 0.5);
      burst(cx, 0.8, cz, "#ffd95e", 8, 18, 22);
      // Eight bits of shrapnel flung outward at rifle speed; each cuts for 2.
      const shrapSpeed = WEAPONS.rifle.speed;
      const shrapLife = Math.max(1.2, WEAPONS.rifle.life * 2.2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.random() * 0.2;
        const ux = Math.cos(a);
        const uz = Math.sin(a);
        burst(cx + ux * 1.2, 0.8, cz + uz * 1.2, "#ffcf6a", 3, 10, 6);
        const mesh = pPool.take();
        if (!mesh) continue;
        mesh.visible = true;
        mesh.position.set(cx, BULLET_Y, cz);
        pbullets.push({
          x: cx,
          z: cz,
          px: cx,
          pz: cz,
          vx: ux * shrapSpeed,
          vz: uz * shrapSpeed,
          r: 0.14,
          damage: 2,
          life: shrapLife,
          sniper: false,
          rail: false,
          railHits: 0,
          hitEnemies: null,
          blast: null,
          volley: 0,
          blastTotal: 0,
          staff: false,
        });
      }
      tone("explode");
    },
  };
  const CELL_GEO = new THREE.BoxGeometry(0.36, 0.36, 0.36);
  const CELL_MAT = new THREE.MeshLambertMaterial({
    color: 0xffd95e,
    emissive: 0x6a4a00,
  });
  const energyCells = [];
  const CELL_RANGE = 7;

  function throwEnergyCell(drained) {
    const power = Math.max(0, drained || 0);
    const m = new THREE.Mesh(CELL_GEO, CELL_MAT);
    m.position.set(player.x, 1.0, player.z);
    scene.add(m);
    // Lobbed, not thrown straight: the arc ignores walls so it can land on the
    // far side of one.
    energyCells.push({
      mesh: m,
      x0: player.x,
      z0: player.z,
      x1: aimPoint.x,
      z1: aimPoint.z,
      t: 0,
      arc: 2.4,
      power: power,
    });
  }

  function updateEnergyCells(dt) {
    for (let i = energyCells.length - 1; i >= 0; i--) {
      const c = energyCells[i];
      c.t += dt * 2.6;
      const k = Math.min(1, c.t);
      const x = c.x0 + (c.x1 - c.x0) * k;
      const z = c.z0 + (c.z1 - c.z0) * k;
      c.mesh.position.set(x, 1.0 + Math.sin(k * Math.PI) * (c.arc || 1.6), z);
      c.mesh.rotation.x += dt * 9;
      if (k < 1) continue;
      scene.remove(c.mesh);
      energyCells.splice(i, 1);
      // Landing: knockback and a single point of damage within sword range.
      spawnShockwave(x, z, CELL_RANGE, 0xffd95e, 0.45);
      burst(x, 0.8, z, "#ffd95e", 7, 16, 14);
      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (e.dead) continue;
        const dx = e.x - x;
        const dz = e.z - z;
        const d = Math.hypot(dx, dz);
        if (d > CELL_RANGE || d < 1e-3) continue;
        damageEnemyBody(e, 1, "shockwave");
        // Knockback follows how much of the bar it took: 0 -> 10%, a quarter
        // bar -> half, half a bar (the cap) -> full.
        const drainedFrac = c.power / Math.max(1, heatCapacity());
        const mul = 0.1 + 0.9 * Math.min(1, drainedFrac / 0.5);
        const push = (2.6 * (1 - d / CELL_RANGE) + 1.2) * mul;
        let nx = e.x + (dx / d) * push;
        let nz = e.z + (dz / d) * push;
        if (circleWallHit(nx, nz, e.r)) {
          nx = e.x;
          nz = e.z;
        }
        e.x = nx;
        e.z = nz;
        e.mesh.position.set(nx, e.mesh.position.y, nz);
      }
      tone("explode");
    }
  }

  const MOLOTOV_THROW_SPEED = 26;
  const MOLOTOV_THROW_GEO = new THREE.CylinderGeometry(0.14, 0.18, 0.5, 6);
  const MOLOTOV_THROW_MAT = new THREE.MeshLambertMaterial({
    color: 0x9ad88a,
    emissive: 0x2a3a18,
  });
  const molotovThrows = [];

  function throwMolotov(tx, tz) {
    const m = new THREE.Mesh(MOLOTOV_THROW_GEO, MOLOTOV_THROW_MAT);
    m.rotation.z = Math.PI / 3;
    m.position.set(player.x, 1.0, player.z);
    scene.add(m);
    const dx = tx - player.x;
    const dz = tz - player.z;
    const dist = Math.hypot(dx, dz) || 1;
    molotovThrows.push({
      mesh: m,
      x0: player.x,
      z0: player.z,
      x1: tx,
      z1: tz,
      t: 0,
      dur: Math.max(0.15, dist / MOLOTOV_THROW_SPEED),
    });
  }

  function molotovLand(x, z) {
    const R = 5;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= R) damageEnemyBody(e, 3, "fire");
    }
    addFirePatch(x, z, R);
    spawnShockwave(x, z, R, 0xff8a3a, 0.5);
    burst(x, 0.6, z, "#ff8a3a", 8, 18, 20);
    burst(x, 1.0, z, "#ffd95e", 5, 12, 12);
    tone("explode");
  }

  function updateMolotovs(dt) {
    for (let i = molotovThrows.length - 1; i >= 0; i--) {
      const c = molotovThrows[i];
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const x = c.x0 + (c.x1 - c.x0) * k;
      const z = c.z0 + (c.z1 - c.z0) * k;
      c.mesh.position.set(x, 1.0 + Math.sin(k * Math.PI) * 2.2, z);
      c.mesh.rotation.x += dt * 8;
      if (k < 1) continue;
      scene.remove(c.mesh);
      molotovThrows.splice(i, 1);
      molotovLand(x, z);
    }
  }

  function clearMolotovs() {
    for (let i = 0; i < molotovThrows.length; i++) scene.remove(molotovThrows[i].mesh);
    molotovThrows.length = 0;
  }

  const firePatches = [];
  const FIRE_RING_GEO = new THREE.RingGeometry(0.9, 1, 40);
  const FIRE_RING_MAT = new THREE.MeshBasicMaterial({
    color: 0xff8a3a,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  function addFirePatch(x, z, r) {
    // Flat ring on the ground so the burning area is obvious.
    const ring = new THREE.Mesh(FIRE_RING_GEO, FIRE_RING_MAT.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.07, z);
    ring.scale.set(r, r, 1);
    scene.add(ring);
    firePatches.push({
      x: x,
      z: z,
      r: r,
      life: 5,
      maxLife: 5,
      tick: 0,
      fx: 0,
      ring: ring,
    });
  }

  function clearFirePatches() {
    for (let i = 0; i < firePatches.length; i++) {
      if (firePatches[i].ring) scene.remove(firePatches[i].ring);
    }
    firePatches.length = 0;
  }

  function updateFirePatches(dt) {
    for (let i = firePatches.length - 1; i >= 0; i--) {
      const f = firePatches[i];
      f.life -= dt;
      f.tick -= dt;
      f.fx -= dt;
      if (f.life <= 0) {
        if (f.ring) scene.remove(f.ring);
        firePatches.splice(i, 1);
        continue;
      }
      if (f.ring) {
        const k = Math.max(0, f.life / (f.maxLife || 5));
        f.ring.material.opacity = 0.12 + 0.3 * k;
        const pulse = 1 + Math.sin(f.life * 9) * 0.02;
        f.ring.scale.set(f.r * pulse, f.r * pulse, 1);
      }
      if (f.tick <= 0) {
        f.tick = 0.5;
        for (let ei = 0; ei < enemies.length; ei++) {
          const e = enemies[ei];
          if (e.dead) continue;
          const dx = e.x - f.x;
          const dz = e.z - f.z;
          if (dx * dx + dz * dz <= f.r * f.r) {
            damageEnemyBody(e, 1, "fire");
          }
        }
      }
      if (f.fx <= 0) {
        f.fx = 0.18;
        const a = Math.random() * TAU;
        const rr = Math.random() * f.r * 0.85;
        burst(
          f.x + Math.cos(a) * rr,
          0.3,
          f.z + Math.sin(a) * rr,
          Math.random() < 0.5 ? "#ff8a3a" : "#ffd95e",
          1.5,
          6,
          3
        );
      }
    }
  }

  function clearEnergyCells() {
    for (let i = 0; i < energyCells.length; i++) scene.remove(energyCells[i].mesh);
    energyCells.length = 0;
  }

  CONSUMABLES.molotov = {
    name: "MOLOTOV",
    desc: "FIRE BLAST AT THE CURSOR  ·  3 DMG",
    cool: 15,
    use() {
      throwMolotov(aimPoint.x, aimPoint.z);
    },
  };
  let consumableSlots = [null, null];
  let consumableUses = [2, 2];
  let consumableCool = [0, 0];
  try {
    const savedSlots = JSON.parse(
      localStorage.getItem("weakspot3d_consumables") || "null"
    );
    if (Array.isArray(savedSlots)) {
      consumableSlots = savedSlots
        .slice(0, 2)
        .map((id) => (CONSUMABLE_ORDER.indexOf(id) >= 0 ? id : null));
    }
  } catch (err) {}

  function saveConsumables() {
    try {
      localStorage.setItem(
        "weakspot3d_consumables",
        JSON.stringify(consumableSlots)
      );
    } catch (err) {}
  }

  function toggleConsumable(id) {
    const at = consumableSlots.indexOf(id);
    if (at >= 0) {
      consumableSlots[at] = null;
      saveConsumables();
      tone("cool");
      return;
    }
    const free = consumableSlots.indexOf(null);
    if (free < 0) {
      banner = { text: "TWO KINDS MAX", timer: 1.6, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    consumableSlots[free] = id;
    saveConsumables();
    tone("cool");
  }

  function useConsumable(slot) {
    const id = consumableSlots[slot];
    if (!id || consumableCool[slot] > 0) return;
    const def = CONSUMABLES[id];
    if (!def) return;
    if (consumableUses[slot] <= 0) {
      banner = { text: "NO USES LEFT", timer: 1.4, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    consumableUses[slot]--;
    def.use();
    consumableCool[slot] = def.cool;
    banner = { text: def.name, timer: 1.2, color: C.gold };
    tone("cool");
  }
  const NOISE_TIME = 2.5;
  let noiseT = 0;
  let noiseMul = 1;
  let activeWeapon = WEAPONS.rifle;
  let rampageTime = 0;
  let rampageCd = 0;
  let rampageFxT = 0;
  let shockwaveCd = 0;
  let burstShots = 0;
  let burstTimer = 0;
  const hitBeam = { x: 0, z: 0 };
  let hitscanBeamT = 0;

  let onlineRole = "";
  let onlinePeer = null;
  let onlineCode = "";
  let onlineMyId = "";
  let onlineConns = [];
  let onlineHostConn = null;
  let onlineRemote = {};
  let onlineStatus = "";
  let onlineStarted = false;
  let onlineJoinCode = "";
  let onlineRespawn = 0;
  let onlinePlayMode = "pvp";
  let coopLives = 0;
  let coopRespawn = 0;
  let coopPlayers = 1;
  let snapT = 0;
  let netT = 0;
  let nextEnemyId = 1;
  let nextVolley = 1;
  let swordArcT = 0;
  let gunRecoil = 0;
  let shotHold = 0;
  let screenFlash = 0;
  let runMode = "waves";
  let cardsActive = false;
  let sandboxMode = false;
  let cardFireRateMul = 1;
  let cardDamageMul = 1;
  let cardSpeedMul = 1;
  let cardSpeedCards = 0;
  let cardIgnoreResist = false;
  let cardWeapons = [];
  let cardWeaponIndex = 0;
  let cardChoice = null;
  let turret = null;
  let turretCd = 0;
  let grenadeTurretCd = 0;
  let airstrikeCd = 0;
  let emergencyCd = 0;
  const EMERGENCY_CD = 60;
  let molotovCd = 0;
  let napalmCd = 0;
  let sandboxGod = false;
  let sandboxEnemyIdx = 0;
  let sandboxCardIdx = 0;
  let sandboxUnitIdx = 0;
  let sandboxPanelOpen = true;
  // Sandbox console: type an enemy id (for example boss1) and press Enter.
  let sandboxCmd = "";
  let sandboxCmdFocus = false;
  let sandboxMsg = "";
  let sandboxMsgT = 0;

  let best = 0;
  let totalKills = 0;
  let bestWave = 0;
  let graphicsLevel = 1;
  let particleCap = 240;
  try {
    best = parseInt(localStorage.getItem("weakspot3d_best_kills") || "0", 10) || 0;
  } catch (err) {
    best = 0;
  }
  try {
    totalKills =
      parseInt(localStorage.getItem("weakspot3d_total_kills") || "0", 10) ||
      0;
  } catch (err) {
    totalKills = 0;
  }
  let shards = 0;
  let level2 = false;
  let level2Unlocked = false;
  try {
    level2Unlocked = localStorage.getItem("weakspot3d_l2") === "1";
  } catch (err) {
    level2Unlocked = false;
  }
  try {
    const savedShards = localStorage.getItem("weakspot3d_shards");
    shards = savedShards == null ? 10 : parseInt(savedShards, 10) || 0;
  } catch (err) {
    shards = 0;
  }
  try {
    bestWave =
      parseInt(localStorage.getItem("weakspot3d_best_wave") || "0", 10) || 0;
  } catch (err) {
    bestWave = 0;
  }
  try {
    graphicsLevel =
      parseInt(localStorage.getItem("weakspot3d_graphics") || "1", 10) || 1;
  } catch (err) {
    graphicsLevel = 1;
  }
  graphicsLevel = Math.max(1, Math.min(3, graphicsLevel));
  let soundOn = true;
  try {
    soundOn = localStorage.getItem("weakspot3d_sound") !== "0";
  } catch (err) {
    soundOn = true;
  }
  let hitboxOn = false;
  try {
    hitboxOn = localStorage.getItem("weakspot3d_hitboxes") === "1";
  } catch (err) {
    hitboxOn = false;
  }
  let weaponKills = Object.create(null);
  try {
    const savedWeapons = JSON.parse(
      localStorage.getItem("weakspot3d_weapon_kills") || "null"
    );
    if (savedWeapons && typeof savedWeapons === "object") {
      for (const k in WEAPONS) {
        if (typeof savedWeapons[k] === "number" && savedWeapons[k] > 0) {
          weaponKills[k] = savedWeapons[k];
        }
      }
    }
  } catch (err) {
    weaponKills = Object.create(null);
  }

  function mostUsedWeapon() {
    let bestKey = null;
    let bestCount = 0;
    for (const k in weaponKills) {
      if (weaponKills[k] > bestCount) {
        bestCount = weaponKills[k];
        bestKey = k;
      }
    }
    return bestKey;
  }

  function maxGraphicsLevel() {
    if (totalKills >= 5000) return 3;
    if (totalKills >= 2000) return 2;
    return 1;
  }

  function hitboxesUnlocked() {
    return totalKills >= 3000;
  }

  function hitboxVisible() {
    return hitboxOn && hitboxesUnlocked();
  }

  // The grass map is part of the graphics-2/3 presentation only: at graph-1 the
  // arena stays exactly as it was (dark grid, dark walls).
  function syncArenaTheme() {
    const grass = graphicsLevel >= 2;
    // Level 2 only: floor and walls trade their looks.
    const swap = graphicsLevel === 2;
    floor.material = swap
      ? wallMatGrass
      : grass
      ? floorMatGrass
      : floorMatGrid;
    for (let i = 0; i < wallMeshes.length; i++) {
      wallMeshes[i].material = swap
        ? wallMatTextured
        : grass
        ? wallMatGrass
        : wallMat;
    }
    if (wallInst) {
      wallInst.material = swap
        ? innerWallMatTextured
        : grass
        ? innerWallMatGrass
        : innerWallMat;
    }
    // The dungeon geometry is a separate mesh set: theme it the same way, or the
    // two halves of the map end up with different materials.
    if (dungeonFloor) dungeonFloor.material = floor.material;
    if (dungeonWallInst) dungeonWallInst.material = wallInst.material;
    tufts.visible = grass;
    const bg = grass ? 0x0e1a12 : 0x0b0f16;
    scene.background.set(bg);
    scene.fog.color.set(bg);
    renderer.setClearColor(bg, 1);
  }

  function applyGraphics() {
    graphicsLevel = Math.max(
      1,
      Math.min(graphicsLevel, maxGraphicsLevel())
    );
    const dpr = window.devicePixelRatio || 1;
    const ratio =
      graphicsLevel >= 3
        ? Math.min(dpr, 2)
        : graphicsLevel >= 2
        ? Math.min(dpr, 1.5)
        : 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    particleCap =
      graphicsLevel >= 3 ? 480 : graphicsLevel >= 2 ? 340 : 240;
    syncArenaTheme();
    try {
      localStorage.setItem(
        "weakspot3d_graphics",
        String(graphicsLevel)
      );
      localStorage.setItem(
        "weakspot3d_weapon_kills",
        JSON.stringify(weaponKills)
      );
      localStorage.setItem(
        "weakspot3d_sound",
        soundOn ? "1" : "0"
      );
      localStorage.setItem(
        "weakspot3d_hitboxes",
        hitboxOn ? "1" : "0"
      );
    } catch (err) {
      /* ignore */
    }
  }
  applyGraphics();

  try {
    const saved = JSON.parse(localStorage.getItem("weakspot3d_controls") || "null");
    if (saved && typeof saved === "object") {
      for (const k in DEFAULT_BINDINGS) {
        if (typeof saved[k] === "string" && saved[k]) bindings[k] = saved[k];
      }
    }
  } catch (err) {
    /* keep defaults */
  }

  // ---------------------------------------------------------------------------
  // Audio (tiny synth)
  // ---------------------------------------------------------------------------

  let actx = null;

  function unlockAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        actx = new AC();
      } catch (err) {
        return;
      }
    }
    if (actx.state === "suspended") actx.resume();
  }

  const SFX = {
    shoot: [520, 0.04, "square", 0.016, -260],
    shotgun: [120, 0.14, "sawtooth", 0.05, -60],
    sniper: [900, 0.08, "square", 0.045, -500],
    railgun: [320, 0.2, "sawtooth", 0.05, -220],
    kill: [190, 0.14, "sawtooth", 0.05, -120],
    body: [95, 0.05, "square", 0.028, -35],
    dash: [300, 0.09, "triangle", 0.026, 260],
    espit: [260, 0.08, "sawtooth", 0.028, -120],
    wave: [420, 0.16, "triangle", 0.04, 200],
    hurt: [140, 0.35, "sawtooth", 0.09, -90],
    overheat: [220, 0.26, "sawtooth", 0.05, -140],
    cool: [700, 0.06, "triangle", 0.018, 200],
    beep: [1180, 0.055, "square", 0.02, -520],
    rampage: [120, 0.4, "sawtooth", 0.06, 160],
    sword: [180, 0.14, "triangle", 0.045, 700],
    laser: [1250, 0.06, "square", 0.03, -850],
    shield: [520, 0.16, "square", 0.04, -380],
    grenade: [150, 0.1, "triangle", 0.04, -70],
    explode: [90, 0.32, "sawtooth", 0.07, -55],
    shockwave: [320, 0.42, "sawtooth", 0.08, -260],
    flame: [170, 0.09, "sawtooth", 0.012, 50],
    summon: [260, 0.5, "triangle", 0.05, 420],
    airstrike: [180, 0.5, "sawtooth", 0.05, 300],
  };

  let bossMusic = null;

  function bossMusicKind() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.type !== BOSS_TYPE) continue;
      return e.warlord ? "warlord" : "sentinel";
    }
    return null;
  }

  function playNote(freq, at, dur, type, vol) {
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(actx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  function tickBossMusic() {
    if (!soundOn || !actx) {
      bossMusic = null;
      return;
    }
    const kind = bossMusicKind();
    if (!kind) {
      bossMusic = null;
      return;
    }
    if (!bossMusic || bossMusic.kind !== kind) {
      bossMusic = { kind: kind, next: actx.currentTime + 0.06, step: 0 };
    }
    const now = actx.currentTime;
    const sentinel = kind === "sentinel";
    const root = sentinel ? 110 : 82.41;
    const scale = sentinel ? [1, 1.19, 1.41, 1.33] : [1, 1.12, 1.33, 1.5];
    while (bossMusic.next < now + 0.4) {
      const t = bossMusic.next;
      const st = bossMusic.step;
      if (st % 2 === 0) {
        playNote(root, t, 0.24, "sawtooth", sentinel ? 0.13 : 0.15);
        playNote(root * 1.5, t, 0.2, "triangle", 0.065);
      }
      playNote(
        root * 2 * scale[st % 4],
        t,
        0.16,
        sentinel ? "square" : "triangle",
        sentinel ? 0.08 : 0.075
      );
      if (st % 8 === 6) playNote(root * 3, t, 0.3, "sawtooth", 0.055);
      bossMusic.step++;
      bossMusic.next += sentinel ? 0.16 : 0.24;
    }
  }

  function tone(name) {
    if (!soundOn || !actx) return;
    const s = SFX[name];
    if (!s) return;
    const now = actx.currentTime;
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = s[2];
    osc.frequency.setValueAtTime(s[0], now);
    if (s[4]) osc.frequency.exponentialRampToValueAtTime(Math.max(40, s[0] + s[4]), now + s[1]);
    gain.gain.setValueAtTime(s[3], now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + s[1]);
    osc.connect(gain).connect(actx.destination);
    osc.start(now);
    osc.stop(now + s[1] + 0.02);
  }

  // ---------------------------------------------------------------------------
  // Aim / projection
  // ---------------------------------------------------------------------------

  const raycaster = new THREE.Raycaster();
  const AIM_Y = BULLET_Y;
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AIM_Y);
  const ndc = new THREE.Vector2();
  const aimPoint = new THREE.Vector3(0, 0, -5);
  const tmpV = new THREE.Vector3();
  const proj = { x: 0, y: 0 };

  function refreshRect() {
    rect = view.getBoundingClientRect();
  }
  refreshRect();

  function screenToAim(clientX, clientY) {
    if (!rect || !rect.width || !rect.height) return false;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(aimPlane, aimPoint) !== null;
  }

  function updateAim() {
    if (!screenToAim(mouse.x, mouse.y)) return;
    aimPoint.x = clamp(aimPoint.x, -HALF_W + 0.3, HALF_W - 0.3);
    aimPoint.z = clamp(aimPoint.z, -HALF_D + 0.3, HALF_D - 0.3);
    const dx = aimPoint.x - player.x;
    const dz = aimPoint.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.08) {
      player.aimX = dx / d;
      player.aimZ = dz / d;
      player.yaw = Math.atan2(dx, dz);
    }
  }

  function projectTo(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    proj.x = (tmpV.x * 0.5 + 0.5) * W;
    proj.y = (-tmpV.y * 0.5 + 0.5) * H;
    return proj;
  }

  function mouseScreen() {
    if (!rect || !rect.width || !rect.height) return { x: W / 2, y: H / 2 };
    return {
      x: ((mouse.x - rect.left) / rect.width) * W,
      y: ((mouse.y - rect.top) / rect.height) * H,
    };
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function garageRowAt(px, py) {
    if (
      py < ABILITY_VIEW_Y ||
      py > ABILITY_VIEW_Y + ABILITY_VIEW_H ||
      px < ABILITY_ROW_X ||
      px > ABILITY_ROW_X + ABILITY_ROW_W
    ) {
      return null;
    }
    const list = weaponList();
    for (let i = 0; i < list.length; i++) {
      const y =
        ABILITY_ROW_Y0 + i * (ABILITY_ROW_H + ABILITY_ROW_GAP) - garageScroll;
      if (py >= y && py <= y + ABILITY_ROW_H) return list[i];
    }
    return null;
  }

  function garageFocusIndex() {
    const key = weaponCat === "offhand" ? selectedOffhand : selectedWeapon;
    return weaponList().indexOf(key);
  }

  function maxGarageScroll() {
    const content =
      weaponList().length * (ABILITY_ROW_H + ABILITY_ROW_GAP) - ABILITY_ROW_GAP;
    return Math.max(0, content - ABILITY_VIEW_H);
  }

  function ensureGarageVisible(index) {
    const top = index * (ABILITY_ROW_H + ABILITY_ROW_GAP);
    const bottom = top + ABILITY_ROW_H;
    if (top < garageScroll) garageScroll = top;
    else if (bottom > garageScroll + ABILITY_VIEW_H) {
      garageScroll = bottom - ABILITY_VIEW_H;
    }
    garageScroll = clamp(garageScroll, 0, maxGarageScroll());
  }

  function maxAbilityScroll() {
    const content =
      ABILITY_ORDER.length * (ABILITY_ROW_H + ABILITY_ROW_GAP) - ABILITY_ROW_GAP;
    return Math.max(0, content - ABILITY_VIEW_H);
  }

  function indexEntries() {
    return ENEMY_INDEX.filter(
      (item) => item.role === enemyIndexCategory
    );
  }

  function enemyIndexCatRects() {
    const w = 140;
    const h = 30;
    const gap = 10;
    const total = ENEMY_INDEX_CATS.length * w + (ENEMY_INDEX_CATS.length - 1) * gap;
    const x0 = W / 2 - total / 2;
    const y = 116;
    const out = [];
    for (let i = 0; i < ENEMY_INDEX_CATS.length; i++) {
      out.push({
        cat: ENEMY_INDEX_CATS[i],
        x: x0 + i * (w + gap),
        y: y,
        w: w,
        h: h,
      });
    }
    return out;
  }

  function maxIndexScroll() {
    const content =
      indexEntries().length * (ABILITY_ROW_H + ABILITY_ROW_GAP) -
      ABILITY_ROW_GAP;
    return Math.max(0, content - ABILITY_VIEW_H);
  }

  function abilityRowAt(px, py) {
    if (
      py < ABILITY_VIEW_Y ||
      py > ABILITY_VIEW_Y + ABILITY_VIEW_H ||
      px < ABILITY_ROW_X ||
      px > ABILITY_ROW_X + ABILITY_ROW_W
    ) {
      return null;
    }
    for (let i = 0; i < ABILITY_ORDER.length; i++) {
      const y =
        ABILITY_ROW_Y0 + i * (ABILITY_ROW_H + ABILITY_ROW_GAP) - abilityScroll;
      if (py >= y && py <= y + ABILITY_ROW_H) return ABILITY_ORDER[i];
    }
    return null;
  }

  function ensureAbilityVisible(index) {
    const top = index * (ABILITY_ROW_H + ABILITY_ROW_GAP);
    const bottom = top + ABILITY_ROW_H;
    if (top < abilityScroll) abilityScroll = top;
    else if (bottom > abilityScroll + ABILITY_VIEW_H) {
      abilityScroll = bottom - ABILITY_VIEW_H;
    }
    abilityScroll = clamp(abilityScroll, 0, maxAbilityScroll());
  }

  window.addEventListener(
    "wheel",
    (e) => {
      if (state === "abilities") {
        abilityScroll = clamp(
          abilityScroll + e.deltaY,
          0,
          maxAbilityScroll()
        );
        e.preventDefault();
      } else if (state === "garage") {
        garageScroll = clamp(garageScroll + e.deltaY, 0, maxGarageScroll());
        e.preventDefault();
      } else if (state === "index") {
        indexScroll = clamp(indexScroll + e.deltaY, 0, maxIndexScroll());
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  function actionDown(action) {
    const code = bindings[action];
    if (code && keys.has(code)) return true;
    if (action === "up") return keys.has("ArrowUp");
    if (action === "down") return keys.has("ArrowDown");
    if (action === "left") return keys.has("ArrowLeft");
    if (action === "right") return keys.has("ArrowRight");
    return false;
  }

  function saveBindings() {
    try {
      localStorage.setItem(
        "weakspot3d_controls",
        JSON.stringify(bindings)
      );
    } catch (err) {
      /* ignore */
    }
  }

  function keyLabel(code) {
    if (!code) return "-";
    const map = {
      Space: "SPACE",
      ArrowUp: "UP",
      ArrowDown: "DOWN",
      ArrowLeft: "LEFT",
      ArrowRight: "RIGHT",
      Escape: "ESC",
      Enter: "ENTER",
      Tab: "TAB",
      ShiftLeft: "L SHIFT",
      ShiftRight: "R SHIFT",
      ControlLeft: "L CTRL",
      ControlRight: "R CTRL",
      AltLeft: "L ALT",
      AltRight: "R ALT",
    };
    if (map[code]) return map[code];
    return code
      .replace(/^Key/, "")
      .replace(/^Digit/, "")
      .replace(/^Numpad/, "NUM ")
      .toUpperCase();
  }

  function controlsRowAt(px, py) {
    if (px < CONTROLS_ROW_X || px > CONTROLS_ROW_X + CONTROLS_ROW_W) return null;
    for (let i = 0; i < BINDING_ROWS.length; i++) {
      const y = CONTROLS_ROW_Y0 + i * (CONTROLS_ROW_H + CONTROLS_ROW_GAP);
      if (py >= y && py <= y + CONTROLS_ROW_H) return BINDING_ROWS[i][0];
    }
    return null;
  }

  function toMouse(e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }

  window.addEventListener("resize", refreshRect);

  window.addEventListener("keydown", (e) => {
    if (sandboxMode && sandboxCmdFocus && state === "playing") {
      if (e.key === "Backspace") {
        sandboxCmd = sandboxCmd.slice(0, -1);
        e.preventDefault();
        return;
      }
      if (e.key === "Enter") {
        sandboxRunCmd();
        e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        sandboxCmdFocus = false;
        e.preventDefault();
        return;
      }
      if (e.key.length === 1 && /[a-zA-Z0-9_]/.test(e.key)) {
        if (sandboxCmd.length < 20) sandboxCmd += e.key.toLowerCase();
        e.preventDefault();
        return;
      }
      e.preventDefault();
      return;
    }
    if (bridgeCut || sentinelCut || doorCut) {
      // Keys do nothing mid-scene (not even skip): the only way out early is
      // the SKIP button drawn on the letterbox.
      e.preventDefault();
      return;
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    unlockAudio();

    if (state === "controls") {
      controlsKeyDown(e);
      return;
    }
    if (state === "online") {
      onlineKeyDown(e);
      return;
    }
    if (state === "title" && e.code === "KeyO") {
      openOnlineMenu();
      return;
    }

    if (state === "settings") {
      if (
        e.code === "Digit1" ||
        e.code === "Digit2" ||
        e.code === "Digit3"
      ) {
        const level = parseInt(e.code.slice(5), 10);
        if (level <= maxGraphicsLevel()) {
          graphicsLevel = level;
          applyGraphics();
          persistBest();
          tone("cool");
        }
      } else if (e.code === "KeyH" && hitboxesUnlocked()) {
        hitboxOn = !hitboxOn;
        persistBest();
        tone("cool");
      } else if (e.code === "Escape" || e.code === bindings.menu) {
        state = "title";
        mouseDown = false;
      }
      return;
    }

    if (state === "index") {
      if (
        e.code === "Digit1" ||
        e.code === "Digit2" ||
        e.code === "Digit3" ||
        e.code === "Digit4" ||
        e.code === "Digit5"
      ) {
        const n = parseInt(e.code.slice(5), 10) - 1;
        if (n >= 0 && n < ENEMY_INDEX_CATS.length) {
          enemyIndexCategory = ENEMY_INDEX_CATS[n];
          indexScroll = 0;
          tone("cool");
        }
      } else if (
        e.code === "Escape" ||
        e.code === "KeyI" ||
        e.code === bindings.menu
      ) {
        state = "title";
        mouseDown = false;
      }
      return;
    }

    if (state === "playing" && cardChoice) {
      if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") {
        chooseCard(parseInt(e.code.slice(5), 10) - 1);
        return;
      }
    }
    if (state === "playing" && cardsActive && e.code.indexOf("Digit") === 0) {
      const n = parseInt(e.code.slice(5), 10);
      const slot = n === 0 ? 9 : n - 1;
      if (switchWeaponSlot(slot)) return;
    }
    if (state === "playing" && sandboxMode) {
      const list = sandboxEnemyList();
      const keyName = (e.key || "").toLowerCase();
      if (e.code === "KeyB") {
        sandboxPanelOpen = !sandboxPanelOpen;
        tone("cool");
        return;
      }
      if (
        e.code === "BracketLeft" ||
        e.code === "KeyZ" ||
        keyName === "z"
      ) {
        sandboxEnemyIdx =
          (sandboxEnemyIdx - 1 + list.length) % list.length;
        tone("cool");
        return;
      }
      if (
        e.code === "BracketRight" ||
        e.code === "KeyC" ||
        keyName === "c"
      ) {
        sandboxEnemyIdx = (sandboxEnemyIdx + 1) % list.length;
        tone("cool");
        return;
      }
      if (e.code === "Comma" || e.code === "KeyJ" || keyName === "j") {
        sandboxCardIdx =
          (sandboxCardIdx - 1 + CARD_IDS.length) % CARD_IDS.length;
        tone("cool");
        return;
      }
      if (e.code === "Period" || e.code === "KeyK" || keyName === "k") {
        sandboxCardIdx = (sandboxCardIdx + 1) % CARD_IDS.length;
        tone("cool");
        return;
      }
      if (e.code === "KeyG" || keyName === "g") {
        applyCard(CARD_IDS[sandboxCardIdx % CARD_IDS.length]);
        return;
      }
      if (e.code === "Enter") {
        sandboxSpawn();
        return;
      }
      if (e.code === "KeyX" || keyName === "x") {
        sandboxClear();
        tone("cool");
        return;
      }
      if (e.code === "KeyI" || keyName === "i") {
        sandboxGod = !sandboxGod;
        tone("cool");
        return;
      }
      if (e.code === "KeyN" || keyName === "n") {
        sandboxCycleUnit(1);
        tone("cool");
        return;
      }
      if (e.code === "KeyV" || keyName === "v") {
        sandboxCycleUnit(-1);
        tone("cool");
        return;
      }
      if (e.code === "KeyU" || keyName === "u") {
        sandboxSummon();
        return;
      }
    }

    if (e.code === bindings.ability && state === "playing") tryAbility();

    if (
      (e.code === bindings.interact || e.code === "KeyE") &&
      state === "playing" &&
      !paused
    ) {
      tryInteract();
    }

    if (e.code === "Space" || e.code === "Enter") {
      if (state === "title") {
        runMode = "waves";
        startGame();
      } else if (state === "dead") {
        startGame();
      }
    } else if (e.code === "KeyR") {
      if (
        (state === "playing" && mode !== "pvp" && mode !== "coop") ||
        state === "dead"
      ) {
        startGame();
      }
    } else if (e.code === "Digit1" || e.code === "Numpad1") {
      if (state === "playing" && !paused) {
        e.preventDefault();
        useConsumable(0);
      }
    } else if (e.code === "Digit2" || e.code === "Numpad2") {
      if (state === "playing" && !paused) {
        e.preventDefault();
        useConsumable(1);
      }
    } else if (e.code === "KeyG") {
      if (state === "title") {
        state = "garage";
        garageScroll = 0;
        ensureGarageVisible(garageFocusIndex());
        mouseDown = false;
        tone("cool");
      }
    } else if (e.code === "KeyB") {
      if (state === "title") {
        state = "abilities";
        abilityScroll = 0;
        ensureAbilityVisible(ABILITY_ORDER.indexOf(selectedAbility));
        mouseDown = false;
        tone("cool");
      }
    } else if (e.code === "KeyI") {
      if (state === "title") {
        state = "index";
        indexScroll = 0;
        mouseDown = false;
        tone("cool");
      } else if (state === "index") {
        state = "title";
        mouseDown = false;
        tone("cool");
      }
    } else if (e.code === bindings.menu) {
      if (state === "playing" || state === "dead" || state === "garage" || state === "attachments" || state === "abilities" || state === "index") {
        returnToMenu();
      }
    } else if (e.code === bindings.pause || e.code === "Escape") {
      if (state === "playing" && mode !== "pvp" && mode !== "coop") {
        paused = !paused;
        if (paused) mouseDown = false;
      } else if (state === "attachments") {
        state = "garage";
        mouseDown = false;
      } else if (state === "consumables") {
        state = "garage";
        mouseDown = false;
      } else if (state === "skills") {
        state = "title";
        mouseDown = false;
      } else if (state === "levelselect") {
        state = "title";
        mouseDown = false;
      } else if (state === "account") {
        state = "settings";
        mouseDown = false;
      } else if (state === "garage" || state === "abilities" || state === "index") {
        state = "title";
        mouseDown = false;
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  function bridgeSkipRect() {
    return { x: W - 18 - 96, y: 22, w: 96, h: 28 };
  }

  function handlePointerDown(e) {
    unlockAudio();
    if (bridgeCut || sentinelCut || doorCut) {
      toMouse(e);
      refreshRect();
      const p = mouseScreen();
      const ct = bridgeCut
        ? bridgeCut.t
        : sentinelCut
        ? sentinelCut.t
        : doorCut.t;
      if (ct > 0.35 && pointInRect(p.x, p.y, bridgeSkipRect())) {
        if (bridgeCut) skipBridgeCut();
        else if (sentinelCut) skipSentinelCut();
        else skipDoorCut();
      }
      return;
    }
    if (e.button === 2) {
      offhandAttack();
      return;
    }
    if (e.button !== 0) return;
    toMouse(e);
    if (state === "playing" && paused) paused = false;
    if (state === "title") {
      refreshRect();
      const p = mouseScreen();
      if (pointInRect(p.x, p.y, GARAGE_BTN)) {
        state = "garage";
        garageScroll = 0;
        ensureGarageVisible(garageFocusIndex());
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, ABILITY_BTN)) {
        state = "abilities";
        abilityScroll = 0;
        ensureAbilityVisible(ABILITY_ORDER.indexOf(selectedAbility));
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, ONLINE_BTN)) {
        openOnlineMenu();
        return;
      }
      if (pointInRect(p.x, p.y, CONTROLS_BTN)) {
        state = "controls";
        bindingEdit = null;
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, ENEMY_INDEX_BTN)) {
        state = "index";
        indexScroll = 0;
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, SETTINGS_BTN)) {
        state = "settings";
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, SANDBOX_BTN)) {
        runMode = "sandbox";
        startGame();
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, SKILLS_BTN)) {
        state = "skills";
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, START_RECT)) {
        state = "levelselect";
        mouseDown = false;
        tone("cool");
        return;
      }
      return;
    }
    if (state === "garage") {
      refreshRect();
      const p = mouseScreen();
      const tabs = weaponCatRects();
      for (let i = 0; i < tabs.length; i++) {
        if (pointInRect(p.x, p.y, tabs[i])) {
          weaponCat = WEAPON_CATS[i].id;
          garageScroll = 0;
          tone("cool");
          return;
        }
      }
      const key = garageRowAt(p.x, p.y);
      if (key) {
        if (weaponCat === "offhand") {
          if (!buyOwned("weapon", key, weaponPrice(key), "WEAPON")) return;
          selectedOffhand = key;
        } else {
          if (!buyOwned("weapon", key, weaponPrice(key), "WEAPON")) return;
          selectedWeapon = key;
        }
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, CONSUM_BTN)) {
        state = "consumables";
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, ATTACH_BTN)) {
        attachWeapon = weaponCat === "offhand" ? selectedOffhand : selectedWeapon;
        state = "attachments";
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, GARAGE_BACK_RECT)) {
        state = "title";
        mouseDown = false;
        return;
      }
      return;
    }
    if (state === "attachments") {
      refreshRect();
      const p = mouseScreen();
      const list = WEAPON_ATTACHMENTS[attachWeapon] || [];
      for (let i = 0; i < ATTACH_ROW_RECTS.length; i++) {
        if (pointInRect(p.x, p.y, ATTACH_ROW_RECTS[i])) {
          if (list[i]) toggleAttachment(attachWeapon, list[i]);
          tone("cool");
          return;
        }
      }
      if (pointInRect(p.x, p.y, ATTACH_BACK_RECT)) {
        state = "garage";
        mouseDown = false;
        tone("cool");
      }
      return;
    }
    if (state === "abilities") {
      refreshRect();
      const p = mouseScreen();
      const key = abilityRowAt(p.x, p.y);
      if (key) {
        const abilPrice =
          key === "none" || key === "emergency" || key === "turretgun"
            ? 0
            : ABILITY_PRICE;
        if (!buyOwned("ability", key, abilPrice, "ABILITY")) return;
        selectedAbility = key;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, GARAGE_BACK_RECT)) {
        state = "title";
        mouseDown = false;
        return;
      }
      return;
    }
    if (state === "index") {
      refreshRect();
      const p = mouseScreen();
      const cats = enemyIndexCatRects();
      for (let i = 0; i < cats.length; i++) {
        if (pointInRect(p.x, p.y, cats[i])) {
          enemyIndexCategory = cats[i].cat;
          indexScroll = 0;
          tone("cool");
          return;
        }
      }
      if (pointInRect(p.x, p.y, GARAGE_BACK_RECT)) {
        state = "title";
        mouseDown = false;
        return;
      }
      return;
    }
    if (state === "account") {
      refreshRect();
      const p = mouseScreen();
      if (currentUser()) {
        if (pointInRect(p.x, p.y, ACC_NAME)) {
          changeDisplayName();
          return;
        }
        if (pointInRect(p.x, p.y, ACC_OUT)) {
          accountLogout();
          return;
        }
      } else {
        if (pointInRect(p.x, p.y, ACC_REG)) {
          accountFlow(true);
          return;
        }
        if (pointInRect(p.x, p.y, ACC_LOG)) {
          accountFlow(false);
          return;
        }
      }
      if (pointInRect(p.x, p.y, ACC_BACK)) {
        state = "settings";
        mouseDown = false;
        tone("cool");
      }
      return;
    }
    if (state === "consumables") {
      refreshRect();
      const p = mouseScreen();
      for (let i = 0; i < CONSUMABLE_ORDER.length; i++) {
        const r = { x: W / 2 - 260, y: 190 + i * 74, w: 520, h: 60 };
        if (pointInRect(p.x, p.y, r)) {
          toggleConsumable(CONSUMABLE_ORDER[i]);
          return;
        }
      }
      if (pointInRect(p.x, p.y, CONSUM_BACK)) {
        state = "garage";
        mouseDown = false;
        tone("cool");
      }
      return;
    }
    if (state === "skills") {
      refreshRect();
      const p = mouseScreen();
      if (pointInRect(p.x, p.y, SKILL_NODE)) {
        if (skillHover >= 0) buySkill(SKILL_DEFS[skillHover].id);
        return;
      }
      if (pointInRect(p.x, p.y, SKILL_RESET)) {
        resetSkills();
        return;
      }
      if (pointInRect(p.x, p.y, LVL_BACK)) {
        state = "title";
        mouseDown = false;
        tone("cool");
      }
      return;
    }
    if (state === "levelselect") {
      refreshRect();
      const p = mouseScreen();
      if (pointInRect(p.x, p.y, LVL1_RECT)) {
        level2 = false;
        runMode = "waves";
        startGame();
        mouseDown = true;
        return;
      }
      if (level2Unlocked && pointInRect(p.x, p.y, LVL2_RECT)) {
        level2 = true;
        runMode = "waves";
        startGame();
        mouseDown = true;
        return;
      }
      if (pointInRect(p.x, p.y, LVL_BACK)) {
        state = "title";
        mouseDown = false;
        tone("cool");
      }
      return;
    }
    if (state === "settings") {
      refreshRect();
      const p = mouseScreen();
      const rects = settingsLevelRects();
      const max = maxGraphicsLevel();
      for (let i = 0; i < rects.length; i++) {
        if (
          i + 1 <= max &&
          pointInRect(p.x, p.y, rects[i])
        ) {
          graphicsLevel = i + 1;
          applyGraphics();
          persistBest();
          tone("cool");
          return;
        }
      }
      if (pointInRect(p.x, p.y, settingsSoundRect())) {
        soundOn = !soundOn;
        persistBest();
        tone("cool");
        return;
      }
      if (
        hitboxesUnlocked() &&
        pointInRect(p.x, p.y, settingsHitboxRect())
      ) {
        hitboxOn = !hitboxOn;
        persistBest();
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, ACCOUNT_BTN)) {
        state = "account";
        mouseDown = false;
        tone("cool");
        return;
      }
      if (pointInRect(p.x, p.y, GARAGE_BACK_RECT)) {
        state = "title";
        mouseDown = false;
        return;
      }
      return;
    }
    if (state === "online") {
      refreshRect();
      const p = mouseScreen();
      onlinePointerDown(p.x, p.y);
      return;
    }
    if (state === "controls") {
      refreshRect();
      const p = mouseScreen();
      controlsPointerDown(p.x, p.y);
      return;
    }
    if (state === "dead") {
      startGame();
      mouseDown = true;
      return;
    }
    if (state === "playing") {
      refreshRect();
      if ((mode === "pvp" || mode === "coop") && !player.alive) return;
      if (cardChoice) {
        const p = mouseScreen();
        const rects = cardRects();
        for (let i = 0; i < rects.length; i++) {
          if (pointInRect(p.x, p.y, rects[i])) {
            chooseCard(i);
            mouseDown = false;
            return;
          }
        }
      }
      if (sandboxMode) {
        const p = mouseScreen();
        if (!sandboxPanelOpen) {
          if (pointInRect(p.x, p.y, sandboxToggleRect())) {
            sandboxPanelOpen = true;
            tone("cool");
            return;
          }
        } else {
          const b = sandboxButtons();
          if (pointInRect(p.x, p.y, b.close)) {
            sandboxPanelOpen = false;
            mouseDown = false;
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.enemyPrev)) {
            sandboxCycleEnemy(-1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.enemyNext)) {
            sandboxCycleEnemy(1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.spawn)) {
            sandboxSpawn();
            return;
          }
          if (pointInRect(p.x, p.y, b.cardPrev)) {
            sandboxCycleCard(-1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.cardNext)) {
            sandboxCycleCard(1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.give)) {
            applyCard(CARD_IDS[sandboxCardIdx % CARD_IDS.length]);
            return;
          }
          if (pointInRect(p.x, p.y, b.unitPrev)) {
            sandboxCycleUnit(-1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.unitNext)) {
            sandboxCycleUnit(1);
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.summon)) {
            sandboxSummon();
            return;
          }
          if (pointInRect(p.x, p.y, b.clear)) {
            sandboxClear();
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.god)) {
            sandboxGod = !sandboxGod;
            tone("cool");
            return;
          }
          if (pointInRect(p.x, p.y, b.cmdBox)) {
            sandboxCmdFocus = true;
            return;
          }
          if (pointInRect(p.x, p.y, b.run)) {
            sandboxRunCmd();
            return;
          }
          if (pointInRect(p.x, p.y, sandboxPanelRect())) {
            sandboxCmdFocus = false;
            return;
          }
        }
      }
      mouseDown = true;
      updateAim();
      fireOnce();
    }
  }

  let lastPrimaryDown = -1;
  window.addEventListener("pointerdown", (e) => {
    if (e.button === 2) {
      e.preventDefault();
      if (selectedWeapon === "gatling") {
        // Right button only spins it up; it never fires.
        gatlingRightHeld = true;
        return;
      }
      offhandAttack();
      return;
    }
    if (e.button !== 0) return;
    lastPrimaryDown = performance.now();
    e.preventDefault();
    try {
      if (view.setPointerCapture) view.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    handlePointerDown(e);
  });
  window.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    if (performance.now() - lastPrimaryDown < 60) return;
    lastPrimaryDown = performance.now();
    e.preventDefault();
    handlePointerDown(e);
  });

  window.addEventListener("pointermove", toMouse);
  window.addEventListener("mousemove", toMouse);

  window.addEventListener("pointerup", (e) => {
    mouseDown = false;
    try {
      if (
        view.hasPointerCapture &&
        view.hasPointerCapture(e.pointerId)
      ) {
        view.releasePointerCapture(e.pointerId);
      }
    } catch (err) {
      /* ignore */
    }
  });

  window.addEventListener("mouseup", () => {
    mouseDown = false;
  });

  document.addEventListener("mouseleave", () => {
    mouseDown = false;
  });

  window.addEventListener("pointercancel", () => {
    mouseDown = false;
  });

  window.addEventListener("blur", () => {
    mouseDown = false;
    if (state === "playing" && mode !== "pvp" && mode !== "coop") paused = true;
  });

  window.addEventListener("pointerup", (e) => {
    if (e.button === 2) gatlingRightHeld = false;
  });
  window.addEventListener("pointercancel", () => {
    gatlingRightHeld = false;
  });
  window.addEventListener("blur", () => {
    gatlingRightHeld = false;
  });
  window.addEventListener("contextmenu", (e) => {
    if (e.target === view || e.target === overlay) e.preventDefault();
  });

  window.addEventListener("pagehide", persistBest);

  function persistBest() {
    try {
      localStorage.setItem("weakspot3d_best_kills", String(best));
      localStorage.setItem(
        "weakspot3d_total_kills",
        String(totalKills)
      );
      localStorage.setItem(
        "weakspot3d_best_wave",
        String(bestWave)
      );
      localStorage.setItem("weakspot3d_shards", String(shards));
      localStorage.setItem(
        "weakspot3d_graphics",
        String(graphicsLevel)
      );
      localStorage.setItem(
        "weakspot3d_hitboxes",
        hitboxOn ? "1" : "0"
      );
    } catch (err) {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function segSegIntersect(x1, z1, x2, z2, x3, z3, x4, z4) {
    const d1 = (x4 - x3) * (z1 - z3) - (z4 - z3) * (x1 - x3);
    const d2 = (x4 - x3) * (z2 - z3) - (z4 - z3) * (x2 - x3);
    const d3 = (x2 - x1) * (z3 - z1) - (z2 - z1) * (x3 - x1);
    const d4 = (x2 - x1) * (z4 - z1) - (z2 - z1) * (x4 - x1);
    return (
      ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
    );
  }

  function segDist2(x1, z1, x2, z2, cx, cz) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const l2 = dx * dx + dz * dz;
    let t = 0;
    if (l2 > 0) t = ((cx - x1) * dx + (cz - z1) * dz) / l2;
    t = clamp(t, 0, 1);
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const ddx = cx - px;
    const ddz = cz - pz;
    return ddx * ddx + ddz * ddz;
  }

  function compact(arr) {
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (!v.dead) arr[j++] = v;
    }
    arr.length = j;
  }

  function compactBullets(arr, pool) {
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (b.dead) pool.give(b.mesh);
      else arr[j++] = b;
    }
    arr.length = j;
  }

  function addScore(n) {
    score += n;
    if (score > best) best = score;
  }

  function segAabb(x1, z1, x2, z2, minX, minZ, maxX, maxZ) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const p = [-dx, dx, -dz, dz];
    const q = [x1 - minX, maxX - x1, z1 - minZ, maxZ - z1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) return false;
      } else {
        const t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return true;
  }

  function gateBlocksCircle(x, z, r) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (g.open) continue;
      const nx = clamp(x, g.minX, g.maxX);
      const nz = clamp(z, g.minZ, g.maxZ);
      const dx = x - nx;
      const dz = z - nz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  function gateBlocksSeg(x1, z1, x2, z2, r) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (g.open) continue;
      if (segAabb(x1, z1, x2, z2, g.minX - r, g.minZ - r, g.maxX + r, g.maxZ + r)) {
        return true;
      }
    }
    return false;
  }

  function segWallHit(x1, z1, x2, z2, r) {
    for (let i = 0; i < INNER_WALLS.length; i++) {
      const wl = INNER_WALLS[i];
      if (segAabb(x1, z1, x2, z2, wl.minX - r, wl.minZ - r, wl.maxX + r, wl.maxZ + r)) {
        return true;
      }
    }
    return gateBlocksSeg(x1, z1, x2, z2, r);
  }

  function circleWallHit(x, z, r) {
    for (let i = 0; i < INNER_WALLS.length; i++) {
      const wl = INNER_WALLS[i];
      const nx = clamp(x, wl.minX, wl.maxX);
      const nz = clamp(z, wl.minZ, wl.maxZ);
      const dx = x - nx;
      const dz = z - nz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return gateBlocksCircle(x, z, r);
  }

  function moveCircle(ent, dx, dz, r) {
    const ox = ent.x;
    const oz = ent.z;
    if (!circleWallHit(ent.x + dx, ent.z, r)) ent.x += dx;
    if (!circleWallHit(ent.x, ent.z + dz, r)) ent.z += dz;
    if (ent.x !== ox || ent.z !== oz) {
      ent.slideDir = 0;
      return;
    }
    if (dx === 0 && dz === 0) return;
    // Blocked on both axes: wall-follow. The chosen side is remembered so the
    // entity keeps sliding the same way instead of jittering at the corner, and
    // it lets go as soon as a normal step works again.
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    const step = len * 0.9;
    const px = -dz / len;
    const pz = dx / len;
    // Try a fan of escapes around the blocked direction: perpendicular first
    // (wall-follow), then diagonals, then a reverse nudge. The first free step
    // wins, and the perpendicular side is remembered so it keeps circling one
    // way instead of jittering in the corner.
    const bias = ent.slideDir || 1;
    const tries = [
      bias * 90,
      -bias * 90,
      bias * 45,
      -bias * 45,
      bias * 135,
      -bias * 135,
      180,
    ];
    const base = Math.atan2(dz, dx);
    for (let t = 0; t < tries.length; t++) {
      const ang = base + (tries[t] * Math.PI) / 180;
      const sx = Math.cos(ang) * step;
      const sz = Math.sin(ang) * step;
      if (circleWallHit(ent.x + sx, ent.z + sz, r)) continue;
      ent.x += sx;
      ent.z += sz;
      ent.slideDir = tries[t] === 90 || tries[t] === -90 ? bias : 0;
      return;
    }
    // Fully boxed in: drift a hair sideways so the next frame can escape.
    if (!circleWallHit(ent.x + px * 0.4, ent.z + pz * 0.4, r)) {
      ent.x += px * 0.4;
      ent.z += pz * 0.4;
    }
    ent.slideDir = 0;
  }

  function pushOutOfRect(ent, r, wl) {
    const nx = clamp(ent.x, wl.minX, wl.maxX);
    const nz = clamp(ent.z, wl.minZ, wl.maxZ);
    const dx = ent.x - nx;
    const dz = ent.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = r - d;
        ent.x += (dx / d) * push;
        ent.z += (dz / d) * push;
      } else {
        const left = ent.x - wl.minX;
        const right = wl.maxX - ent.x;
        const top = ent.z - wl.minZ;
        const bottom = wl.maxZ - ent.z;
        const m = Math.min(left, right, top, bottom);
        if (m === left) ent.x = wl.minX - r;
        else if (m === right) ent.x = wl.maxX + r;
        else if (m === top) ent.z = wl.minZ - r;
        else ent.z = wl.maxZ + r;
      }
    }
  }

  function resolveWall(ent, r) {
    for (let i = 0; i < INNER_WALLS.length; i++) {
      pushOutOfRect(ent, r, INNER_WALLS[i]);
    }
    for (let i = 0; i < GATES.length; i++) {
      if (!GATES[i].open) pushOutOfRect(ent, r, GATES[i]);
    }
    // Pots are solid: nothing walks through a pot.
    for (let i = 0; i < pots.length; i++) {
      const po = pots[i];
      if (po.dead) continue;
      const dx = ent.x - po.x;
      const dz = ent.z - po.z;
      const rr = po.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        ent.x += (dx / d) * (rr - d);
        ent.z += (dz / d) * (rr - d);
      }
    }
  }

  function wallHit(b) {
    burst(b.x, BULLET_Y, b.z, "#9fb0c6", 2, 5, 2);
  }

  function navIndexAt(x, z) {
    let ni = Math.floor((x + HALF_W) / NAV_CS);
    let nj = Math.floor((z + HALF_D) / NAV_CS);
    if (ni < 0) ni = 0;
    else if (ni >= NAV_COLS) ni = NAV_COLS - 1;
    if (nj < 0) nj = 0;
    else if (nj >= NAV_ROWS) nj = NAV_ROWS - 1;
    return nj * NAV_COLS + ni;
  }

  function navCenterX(idx) {
    const ni = idx % NAV_COLS;
    return -HALF_W + (ni + 0.5) * NAV_CS;
  }

  function navCenterZ(idx) {
    const nj = (idx / NAV_COLS) | 0;
    return -HALF_D + (nj + 0.5) * NAV_CS;
  }

  function computeNavInto(px, pz, dist) {
    dist.fill(-1);
    let start = navIndexAt(px, pz);
    if (navBlocked[start]) {
      let found = -1;
      const si = start % NAV_COLS;
      const sj = (start / NAV_COLS) | 0;
      for (let rad = 1; rad <= 4 && found < 0; rad++) {
        for (let dj = -rad; dj <= rad && found < 0; dj++) {
          for (let di = -rad; di <= rad; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
            const ni = si + di;
            const nj = sj + dj;
            if (ni < 0 || ni >= NAV_COLS || nj < 0 || nj >= NAV_ROWS) continue;
            const idx = nj * NAV_COLS + ni;
            if (!navBlocked[idx]) {
              found = idx;
              break;
            }
          }
        }
      }
      if (found < 0) return;
      start = found;
    }

    let head = 0;
    let tail = 0;
    dist[start] = 0;
    navQueue[tail++] = start;
    while (head < tail) {
      const cur = navQueue[head++];
      const ci = cur % NAV_COLS;
      const cj = (cur / NAV_COLS) | 0;
      const nd = dist[cur] + 1;
      for (let dj = -1; dj <= 1; dj++) {
        const nj = cj + dj;
        if (nj < 0 || nj >= NAV_ROWS) continue;
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di;
          if (ni < 0 || ni >= NAV_COLS) continue;
          const idx = nj * NAV_COLS + ni;
          if (navBlocked[idx] || dist[idx] !== -1) continue;
          dist[idx] = nd;
          navQueue[tail++] = idx;
        }
      }
    }
  }

  function computeNav(px, pz) {
    computeNavInto(px, pz, navDist);
  }

  function updateNav() {
    const pc = navIndexAt(player.x, player.z);
    if (pc !== navPlayerCell) {
      navPlayerCell = pc;
      computeNav(player.x, player.z);
    }
  }

  function updateCoopNav(targets) {
    const seen = Object.create(null);
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.alive) continue;
      seen[t.id] = 1;
      let g = coopNav[t.id];
      if (!g) {
        g = coopNav[t.id] = { dist: new Int32Array(NAV_SIZE), cell: -1 };
      }
      const cell = navIndexAt(t.x, t.z);
      if (cell !== g.cell) {
        g.cell = cell;
        computeNavInto(t.x, t.z, g.dist);
      }
    }
    for (const id in coopNav) {
      if (!seen[id]) delete coopNav[id];
    }
  }

  function navStepFrom(idx, dist) {
    const base = dist[idx];
    if (base <= 0) return -1;
    const ci = idx % NAV_COLS;
    const cj = (idx / NAV_COLS) | 0;
    let best = -1;
    let bestD = base;
    for (let dj = -1; dj <= 1; dj++) {
      const nj = cj + dj;
      if (nj < 0 || nj >= NAV_ROWS) continue;
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di;
        if (ni < 0 || ni >= NAV_COLS) continue;
        const nidx = nj * NAV_COLS + ni;
        if (navBlocked[nidx]) continue;
        const nd = dist[nidx];
        if (nd < 0 || nd >= bestD) continue;
        bestD = nd;
        best = nidx;
      }
    }
    return best;
  }

  function navNearestUnblocked(idx, dist) {
    if (!navBlocked[idx] && dist[idx] >= 0) return idx;
    const si = idx % NAV_COLS;
    const sj = (idx / NAV_COLS) | 0;
    let best = -1;
    let bestD = Infinity;
    for (let rad = 1; rad <= 5 && best < 0; rad++) {
      for (let dj = -rad; dj <= rad; dj++) {
        for (let di = -rad; di <= rad; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
          const ni = si + di;
          const nj = sj + dj;
          if (ni < 0 || ni >= NAV_COLS || nj < 0 || nj >= NAV_ROWS) continue;
          const nidx = nj * NAV_COLS + ni;
          if (navBlocked[nidx] || dist[nidx] < 0) continue;
          if (dist[nidx] < bestD) {
            bestD = dist[nidx];
            best = nidx;
          }
        }
      }
    }
    return best;
  }

  function navDir(e, tx, tz, targetId) {
    if (!segWallHit(e.x, e.z, tx, tz, e.r)) return null;

    const g = targetId && coopNav[targetId];
    const dist = g ? g.dist : navDist;
    const start = navNearestUnblocked(navIndexAt(e.x, e.z), dist);
    if (start < 0) return null;

    const path = [start];
    let cur = start;
    for (let step = 0; step < 10; step++) {
      const nxt = navStepFrom(cur, dist);
      if (nxt < 0) break;
      path.push(nxt);
      cur = nxt;
    }

    let target = -1;
    for (let i = path.length - 1; i >= 0; i--) {
      const cx = navCenterX(path[i]);
      const cz = navCenterZ(path[i]);
      if (!segWallHit(e.x, e.z, cx, cz, e.r)) {
        target = path[i];
        break;
      }
    }
    if (target < 0) target = path.length > 1 ? path[1] : path[0];

    const dx = navCenterX(target) - e.x;
    const dz = navCenterZ(target) - e.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) return null;
    return { x: dx / d, z: dz / d };
  }

  function findFriendlyCover(e, type) {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a === e || a.dead) continue;
      if (a.type !== type) continue;
      if (a.shieldHp <= 0) continue;
      const dx = a.x - e.x;
      const dz = a.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) {
        bestD = d2;
        best = a;
      }
    }
    return best;
  }

  function findAnyTankCover(e) {
    const tanks = {
      shield: 1,
      lead: 1,
      bulwark: 1,
    };
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a === e || a.dead || !tanks[a.type] || a.type === e.type) continue;
      const dx = a.x - e.x;
      const dz = a.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) {
        bestD = d2;
        best = a;
      }
    }
    return best;
  }

  function findAliveRavager() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.dead && e.type === "ravager") return e;
    }
    return null;
  }

  function rusherFormationActive() {
    let rushers = 0;
    let ravager = false;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dead) continue;
      if (a.type === "rusher") rushers++;
      else if (a.type === "ravager") ravager = true;
    }
    return ravager && rushers >= 2;
  }

  function rusherFormationMove(e, tx, tz) {
    if (!rusherFormationActive()) return null;
    const rav = findAliveRavager();
    if (!rav || rav === e) return null;
    let rank = 0;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a === e) break;
      if (!a.dead && a.type === "rusher") rank++;
    }
    const side = rank % 2 === 0 ? -1 : 1;
    const rk = Math.floor(rank / 2) + 1;
    const dx = rav.x - tx;
    const dz = rav.z - tz;
    const d = Math.hypot(dx, dz) || 1;
    const ax = dx / d;
    const az = dz / d;
    const px = -az;
    const pz = ax;
    const targetX = rav.x + ax * (1.6 + rk * 2.0) + px * side * (rk * 1.8);
    const targetZ = rav.z + az * (1.6 + rk * 2.0) + pz * side * (rk * 1.8);
    const mx = targetX - e.x;
    const mz = targetZ - e.z;
    const md = Math.hypot(mx, mz);
    if (md < 0.6) return { x: 0, z: 0 };
    return { x: mx / md, z: mz / md };
  }

  function ravagerFormationMove(e, tx, tz, dt) {
    if (!rusherFormationActive()) {
      e.formationT = 0;
      return null;
    }
    e.formationT = (e.formationT || 0) + dt;
    const R = 20;
    const dx = e.x - tx;
    const dz = e.z - tz;
    const d = Math.hypot(dx, dz) || 1;
    const ax = dx / d;
    const az = dz / d;
    if (e.formationT >= 5.0) {
      return { x: -ax, z: -az };
    }
    if (d < R - 1) return { x: ax, z: az };
    if (d > R + 2) return { x: -ax, z: -az };
    const dir = e.strafe || 1;
    return { x: -az * dir, z: ax * dir };
  }

  function hasNearbyBulwark(e, radius) {
    const r2 = radius * radius;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a === e || a.dead || a.type !== "bulwark") continue;
      const dx = a.x - e.x;
      const dz = a.z - e.z;
      if (dx * dx + dz * dz <= r2) return true;
    }
    return false;
  }

  function avoidCoverSteer(e, ux, uz, cover) {
    const ox = cover.x - e.x;
    const oz = cover.z - e.z;
    const proj = ox * ux + oz * uz;
    if (proj <= 0) return { x: ux, z: uz };
    const perp = Math.abs(ox * uz - oz * ux);
    const clearance = cover.r + e.r + 0.8;
    if (perp >= clearance) return { x: ux, z: uz };
    const cross = ux * oz - uz * ox;
    const side = cross >= 0 ? -1 : 1;
    const px = -uz * side;
    const pz = ux * side;
    const nx = ux + px * 1.2;
    const nz = uz + pz * 1.2;
    const nd = Math.hypot(nx, nz) || 1;
    return { x: nx / nd, z: nz / nd };
  }

  function coverQueuePriority(e) {
    return e.type === "shield" ? 2 : 1;
  }

  function coverBehindPoint(cover, e, tx, tz) {
    const dx = cover.x - tx;
    const dz = cover.z - tz;
    const d = Math.hypot(dx, dz) || 1;
    const ax = dx / d;
    const az = dz / d;
    let off = cover.r + e.r + 2.0;
    const myPri = coverQueuePriority(e);
    for (let step = 0; step < 7; step++) {
      const x = cover.x + ax * off;
      const z = cover.z + az * off;
      let blocked = false;
      for (let i = 0; i < enemies.length; i++) {
        const a = enemies[i];
        if (a === e || a === cover || a.dead) continue;
        if (coverQueuePriority(a) < myPri) continue;
        const rr = e.r + a.r + 0.5;
        const ddx = a.x - x;
        const ddz = a.z - z;
        if (ddx * ddx + ddz * ddz < rr * rr) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x: x, z: z };
      off += e.r * 2 + 0.8;
    }
    return {
      x: cover.x + ax * off,
      z: cover.z + az * off,
    };
  }

  function coverShieldsPoint(cover, px, pz, ex, ez) {
    if (!cover || cover.dead) return false;
    if (!hasDirShield(cover) || cover.shieldHp <= 0) return false;
    return shieldBlocksBullet(cover, px, pz, ex, ez);
  }

  function navFleeDir(e, targetId) {
    const g = targetId && coopNav[targetId];
    const dist = g ? g.dist : navDist;
    const start = navNearestUnblocked(navIndexAt(e.x, e.z), dist);
    if (start < 0) return null;
    const ci = start % NAV_COLS;
    const cj = (start / NAV_COLS) | 0;
    let best = -1;
    let bestD = dist[start];
    for (let dj = -1; dj <= 1; dj++) {
      const nj = cj + dj;
      if (nj < 0 || nj >= NAV_ROWS) continue;
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di;
        if (ni < 0 || ni >= NAV_COLS) continue;
        const nidx = nj * NAV_COLS + ni;
        if (navBlocked[nidx] || dist[nidx] < 0) continue;
        if (dist[nidx] > bestD) {
          bestD = dist[nidx];
          best = nidx;
        }
      }
    }
    if (best < 0) return null;
    const dx = navCenterX(best) - e.x;
    const dz = navCenterZ(best) - e.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) return null;
    return { x: dx / d, z: dz / d };
  }

  // ---------------------------------------------------------------------------
  // Run / waves
  // ---------------------------------------------------------------------------

  function returnToMenu() {
    state = "title";
    paused = false;
    mouseDown = false;
    cardsActive = false;
    sandboxMode = false;
    cardChoice = null;
    clearTurret();
    closeOnlineSession();
    rampageTime = 0;
    rampageCd = 0;
    rampageFxT = 0;
    shockwaveCd = 0;
    turretCd = 0;
    grenadeTurretCd = 0;
    airstrikeCd = 0;
    molotovCd = 0;
    napalmCd = 0;
    burstShots = 0;
    burstTimer = 0;
    hitscanBeamT = 0;
    for (let i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
    enemies.length = 0;
    for (let i = 0; i < pbullets.length; i++) pPool.give(pbullets[i].mesh);
    for (let i = 0; i < ebullets.length; i++) ePool.give(ebullets[i].mesh);
    pbullets.length = 0;
    clearGrenades();
    ebullets.length = 0;
    markers.length = 0;
    bombs.length = 0;
    staffBeams.length = 0;
    clearMinions();
    particles.length = 0;
    banner = null;
    intermission = 0;
    time = 0;
    player.x = 0;
    player.z = 0;
    player.aimX = 0;
    player.aimZ = -1;
    player.yaw = Math.PI;
    player.heat = 0;
    player.overheated = false;
    player.alive = false;
    playerGroup.visible = false;
    playerRing.visible = false;
  }

  function heatCapacity() {
    return ABILITIES[selectedAbility].heatCap || 1;
  }

  function cooldownCapacity() {
    return activeWeapon.cooldownBar && selectedAbility === "magazine" ? 2 : 1;
  }

  function cooldownReloadTime() {
    const ramp = rampageTime > 0 ? 0.5 : 1;
    let t = (activeWeapon.fireRate || 0) * ramp;
    if (selectedAbility === "cooldown") t /= 1.3;
    return t;
  }

  function buildActiveWeapon() {
    const base = WEAPONS[selectedWeapon];
    if (selectedAbility !== "mods") return base;
    if (selectedWeapon === "rifle") {
      return Object.assign({}, base, {
        semi: true,
        spread: 0.03,
        fireRate: 1.0,
        heat: 0.05,
        damage: 1.2,
        burst: 5,
        burstDelay: 0.07,
      });
    }
    if (selectedWeapon === "usp") {
      return Object.assign({}, base, {
        damage: base.damage * 2,
        heat: base.heat * 1.5,
        fireRate: base.fireRate * 1.3,
      });
    }
    if (selectedWeapon === "uzi") {
      return Object.assign({}, base, {
        damage: base.damage * 0.4,
        heat: base.heat * 0.5,
        fireRate: base.fireRate / 1.8,
      });
    }
    if (selectedWeapon === "shotgun") {
      return Object.assign({}, base, {
        semi: false,
        pellets: 3,
        fireRate: 0.5,
        heat: 0.2,
        noFullBlast: true,
      });
    }
    if (selectedWeapon === "sniper") {
      return Object.assign({}, base, {
        hitscan: true,
        fireRate: 1.5,
        heat: 0.4,
        spread: 0,
      });
    }
    if (selectedWeapon === "railgun") {
      return Object.assign({}, base, {
        damage: 3,
        fireRate: 0.65,
        heat: 0.45,
      });
    }
    if (selectedWeapon === "sword") {
      return Object.assign({}, base, {
        range: base.range * 0.75,
        cone: Math.PI * 2,
      });
    }
    if (selectedWeapon === "laser") {
      return Object.assign({}, base, {
        pierce: 1,
      });
    }
    if (selectedWeapon === "grenade") {
      return Object.assign({}, base, {
        burst: 2,
        burstDelay: 0.7,
        fireRate: 2.4,
        grenadeRadius: 6.7,
      });
    }
    if (selectedWeapon === "flame") {
      return Object.assign({}, base, {
        damage: base.damage * 0.7,
        range: base.range * 1.35,
        heat: base.heat * 1.25,
        slow: 0.85,
        slowDur: 1.2,
        burnDur: 5.0,
      });
    }
    if (selectedWeapon === "staff") {
      return Object.assign({}, base, {
        staff: false,
        homing: false,
        staffMod: true,
        pellets: 1,
        fireRate: 0.1,
        heat: 0.0104 * 5, // 5x the previous 0.0104
        range: base.speed * base.life,
        cone: base.spread,
        damage: 0.25, // half of the old 0.5
        slow: 0.5,
        slowDur: 1,
      });
    }
    if (selectedWeapon === "tome") {
      return Object.assign({}, base, {
        tomeMod: true,
      });
    }
    return base;
  }

  function rebuildWeapon() {
    activeWeapon = Object.assign({}, buildActiveWeapon());
    if (cardsActive && cardFireRateMul !== 1 && activeWeapon.fireRate) {
      activeWeapon.fireRate *= cardFireRateMul;
    }
    player.cool = 0;
    player.cool2 = 0;
  }

  function startLevel2() {
    level2 = true;
    startGame();
  }

  function startGame() {
    state = "playing";
    mode =
      runMode === "cards" || runMode === "sandbox" ? runMode : "waves";
    cardsActive = false;
    sandboxMode = runMode === "sandbox";
    cardChoice = null;
    clearTurret();
    cardFireRateMul = 1;
    cardDamageMul = 1;
    cardSpeedMul = 1;
    cardSpeedCards = 0;
    cardIgnoreResist = false;
    player.cardHp = 1;
    if (cardsActive) {
      selectedAbility = "none";
      cardWeapons = [selectedWeapon];
      cardWeaponIndex = 0;
      sandboxGod = false;
      sandboxEnemyIdx = 0;
      sandboxCardIdx = 0;
      sandboxUnitIdx = 0;
      sandboxPanelOpen = true;
    }

    paused = false;
    mouseDown = false;
    navPlayerCell = -1;
    rampageTime = 0;
    rampageCd = 0;
    rampageFxT = 0;
    shockwaveCd = 0;
    turretCd = 0;
    grenadeTurretCd = 0;
    airstrikeCd = 0;
    molotovCd = 0;
    napalmCd = 0;
    burstShots = 0;
    burstTimer = 0;
    hitscanBeamT = 0;
    activeWeapon = buildActiveWeapon();
    wave = 1;
    score = 0;
    kills = 0;
    intermission = 0;
    banner = null;
    time = 0;

    for (let i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
    enemies.length = 0;
    for (let i = 0; i < pbullets.length; i++) pPool.give(pbullets[i].mesh);
    for (let i = 0; i < ebullets.length; i++) ePool.give(ebullets[i].mesh);
    pbullets.length = 0;
    clearGrenades();
    ebullets.length = 0;
    markers.length = 0;
    bombs.length = 0;
    staffBeams.length = 0;
    clearMinions();
    particles.length = 0;
    clearPots();

    player.x = 0;
    player.z = -112;
    player.aimX = 0;
    player.aimZ = 1;
    player.yaw = 0;
    player.speed =
      15.5 *
    PLAYER_SPEED_SCALE *
    (cardsActive ? cardSpeedMul : 1) *
    skillSpeedMul() *
    gatlingSpeedMul();
    player.cool = 0;
    player.cool2 = 0;
    player.dashTime = 0;
    player.dashCool = 0;
    player.invuln = 1.4;
    player.heat = 0;
    player.overheated = false;
    player.alive = true;
    player.stun = 0;
    playerShoveActive = false;
    playerShockSlowT = 0;
    playerShockSlowDelay = 0;
    player.secondWindHp =
      !cardsActive && selectedAbility === "secondwind" ? 2 : 1;
    player.cardHp = 1;
    screenFlash = 0;

    playerGroup.visible = true;
    playerRing.visible = true;
    aimPoint.set(0, 0, -5);

    areaIndex = 0;
    areaActive = false;
    areaWaveEnd = 0;
    for (let i = 0; i < LEVEL_BRANCHES.length; i++) {
      LEVEL_BRANCHES[i].done = false;
      LEVEL_BRANCHES[i].armed = false;
      LEVEL_BRANCHES[i].onExit = Math.random() < 0.5;
    }
    arenaGateSummoned = false;
    clearShardPickups();
    clearChests();
    clearLogbooks();
    clearBurningWrecks();
    clearAPCWrecks();
    clearEnergyCells();
    clearFirePatches();
    clearMolotovs();
    if (gunTurret) {
      scene.remove(gunTurret.mesh);
      gunTurret = null;
    }
    gunSpawnPending = selectedAbility === "turretgun";
    consumableUses = [2, 2];
    consumableCool = [0, 0];
    bridgeState = 0;
    bridgeT = 0;
    bridgeCut = null;
    bridgeShake = 0;
    bridgeBeep = -1;
    bridgeRubbleShown = false;
    bridgeWaitT = 0;
    bridgeLight = null;
    sentinelCut = null;
    sentinelCutDone = false;
    sentinelBoss = null;
    doorCut = null;
    doorFade = 0;
    doorCutShown = false;
    if (doorProp) {
      scene.remove(doorProp.group);
      doorProp = null;
    }
    sentinelShield = null;
    sentinelShake = 0;
    removeSentinelProps();
    if (sentinelWaveRing) {
      scene.remove(sentinelWaveRing);
      sentinelWaveRing.geometry.dispose();
      sentinelWaveRing.material.dispose();
      sentinelWaveRing = null;
    }
    bridgeRemote = null;
    bridgeButtonMat = null;
    if (bridgeLever) {
      scene.remove(bridgeLever);
      bridgeLever = null;
    }
    for (let i = 0; i < bridgeChunks.length; i++) scene.remove(bridgeChunks[i].mesh);
    bridgeChunks.length = 0;
    bridgeBlasts.length = 0;
    if (CHASM_BRIDGE) CHASM_BRIDGE.visible = true;
    dungeonAmbush = 0;
    dungeonTimer = 0;
    arenaState = 0;
    arenaWave = 0;
    arenaToSpawn = 0;
    arenaSpawnT = 0;
    arenaDrop = 0;
    arenaDropT = 0;
    arenaPlane = null;
    bigPlaneShadow.visible = false;
    clearArenaChutes();
    resetLevelGates(sandboxMode);
    if (!sandboxMode) populateLevel();
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    snapCamera();
  }

  function cardAvailable(id) {
    if (id === "speed" && cardSpeedCards >= 2) return false;
    if (id === "pierce" && (wave < 9 || cardIgnoreResist)) return false;
    if (id === "turret" && turret) return false;
    if (id === "weapon" && cardWeapons.length >= 10) return false;
    return true;
  }

  function rollCards(n) {
    const pool = CARD_IDS.filter(cardAvailable);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      if (pool.length) out.push(pool.shift());
      else out.push(Math.random() < 0.5 ? "firerate" : "damage");
    }
    return out;
  }

  function applyCard(id) {
    // Cards are gone: the sandbox no longer hands out card buffs either.
    if (runMode === "sandbox") return;
    if (id === "firerate") {
      cardFireRateMul *= 0.9;
      rebuildWeapon();
    } else if (id === "damage") {
      cardDamageMul *= 1.15;
    } else if (id === "speed") {
      if (cardSpeedCards < 2) {
        cardSpeedCards++;
        cardSpeedMul *= 1.1;
        player.speed =
          15.5 * PLAYER_SPEED_SCALE * cardSpeedMul * skillSpeedMul();
      }
    } else if (id === "ability") {
      selectedAbility =
        CARD_ABILITIES[(Math.random() * CARD_ABILITIES.length) | 0];
      rebuildWeapon();
    } else if (id === "pierce") {
      cardIgnoreResist = true;
    } else if (id === "weapon") {
      if (cardWeapons.length < 10) {
        const pool = WEAPON_ORDER.filter((k) => weaponCategory(k) !== "offhand");
        const key = pool[(Math.random() * pool.length) | 0];
        cardWeapons.push(key);
        cardWeaponIndex = cardWeapons.length - 1;
        selectedWeapon = key;
        rebuildWeapon();
      }
    } else if (id === "shield") {
      if (player.cardHp < 2) player.cardHp = 2;
    } else if (id === "turret") {
      spawnTurret();
    }
    const def = CARD_DEFS[id];
    if (def) {
      banner = { text: def.name, timer: 1.4, color: def.color };
    }
    tone("cool");
  }

  function chooseCard(i) {
    if (!cardChoice) return;
    const id = cardChoice.options[i];
    if (!id) return;
    applyCard(id);
    cardChoice = null;
    intermission = 1.4;
  }

  function switchWeaponSlot(i) {
    if (!cardsActive || i < 0 || i >= cardWeapons.length) return false;
    cardWeaponIndex = i;
    selectedWeapon = cardWeapons[i];
    rebuildWeapon();
    tone("cool");
    return true;
  }

  function spawnTurret(ability, kind) {
    if (turret) return;
    const g = new THREE.Group();
    const base = new THREE.Mesh(TURRET_BASE_GEO, TURRET_BASE_MAT);
    base.position.y = 0.2;
    g.add(base);
    const barrel = new THREE.Mesh(TURRET_BARREL_GEO, TURRET_BARREL_MAT);
    barrel.position.set(0, 0.35, 0.35);
    g.add(barrel);
    g.position.set(player.x, 0, player.z);
    scene.add(g);
    turret = {
      x: player.x,
      z: player.z,
      mesh: g,
      fireT: 0.3,
      ability: !!ability,
      kind: kind === "grenade" ? "grenade" : "rifle",
    };
    if (ability) {
      turret.hp = TURRET_HP;
      turret.maxHp = TURRET_HP;
      turret.life = TURRET_LIFETIME;
      turret.invuln = 0;
    }
    burst(player.x, 0.6, player.z, "#9fe8a8", 2, 6, 8);
  }

  function spawnTurretGrenade(ox, oz, tx, tz) {
    const m = gPool.take();
    if (!m) return;
    const dx = tx - ox;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = WEAPONS.grenade.grenadeSpeed || 16;
    m.visible = true;
    m.position.set(ox, BULLET_Y, oz);
    grenades.push({
      x: ox,
      z: oz,
      px: ox,
      pz: oz,
      vx: (dx / dist) * speed,
      vz: (dz / dist) * speed,
      r: WEAPONS.grenade.grenadeR || 0.28,
      radius: WEAPONS.grenade.grenadeRadius || 3.3,
      damage: WEAPONS.grenade.damage,
      fuse: Math.max(0.05, dist / speed),
      landX: tx,
      landZ: tz,
      mesh: m,
      dead: false,
    });
    tone("grenade");
  }

  function clearTurret() {
    if (!turret) return;
    scene.remove(turret.mesh);
    turret = null;
  }

  function destroyTurret() {
    if (!turret) return;
    const x = turret.x;
    const z = turret.z;
    clearTurret();
    burst(x, 0.7, z, "#ff8a3a", 3, 10, 16);
    burst(x, 0.7, z, "#9fb6c9", 2, 7, 8);
    tone("shield");
  }

  function damageTurret(dmg) {
    if (!turret || !turret.ability) return;
    if (turret.invuln > 0) return;
    turret.hp -= dmg;
    turret.invuln = TURRET_IFRAME;
    burst(turret.x, 0.7, turret.z, "#ffd23c", 2, 6, 4);
    if (turret.hp <= 0) destroyTurret();
  }

  function tryTurret(kind) {
    const grenade = kind === "grenade";
    const wanted = grenade ? "grenadeturret" : "turret";
    if (selectedAbility !== wanted || player.stun > 0) return;
    const cd = grenade ? grenadeTurretCd : turretCd;
    if (!player.alive || cd > 0 || turret) return;
    if (grenade) grenadeTurretCd = TURRET_COOLDOWN;
    else turretCd = TURRET_COOLDOWN;
    spawnTurret(true, kind);
    tone("cool");
  }

  function updateTurret(dt) {
    if (!turret) return;
    if (turret.ability) {
      turret.life -= dt;
      turret.invuln = Math.max(0, turret.invuln - dt);
      if (turret.life <= 0) {
        destroyTurret();
        return;
      }
    }
    turret.fireT -= dt;
    if (turret.fireT > 0) return;
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - turret.x;
      const dz = e.z - turret.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 30 * 30) continue;
      if (segWallHit(turret.x, turret.z, e.x, e.z, 0.2)) continue;
      if (d2 < bestD) {
        bestD = d2;
        best = e;
      }
    }
    if (!best) return;
    const dx = best.x - turret.x;
    const dz = best.z - turret.z;
    const a =
      Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.16;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    if (turret.kind === "grenade") {
      const dist = Math.sqrt(bestD);
      spawnTurretGrenade(
        turret.x,
        turret.z,
        turret.x + ux * dist,
        turret.z + uz * dist
      );
      turret.mesh.rotation.y = Math.atan2(dz, dx);
      turret.fireT =
        WEAPONS.grenade.fireRate / (cardsActive ? cardFireRateMul : 1);
      return;
    }
    const ox = turret.x + ux * 0.55;
    const oz = turret.z + uz * 0.55;
    const m = pPool.take();
    if (!m) return;
    m.visible = true;
    m.position.set(ox, BULLET_Y, oz);
    pbullets.push({
      x: ox,
      z: oz,
      px: ox,
      pz: oz,
      vx: ux * WEAPONS.rifle.speed,
      vz: uz * WEAPONS.rifle.speed,
      r: WEAPONS.rifle.bulletR,
      damage: WEAPONS.rifle.damage,
      life: 1.4,
      sniper: false,
      rail: false,
      railHits: 0,
      hitEnemies: null,
      blast: null,
      volley: 0,
      blastTotal: 0,
      noWeak: true,
      mesh: m,
      dead: false,
    });
    turret.mesh.rotation.y = Math.atan2(dx, dz);
    turret.fireT = 0.2 / (cardsActive ? cardFireRateMul : 1);
    tone("shoot");
  }

  function sandboxEnemyList() {
    return ENEMY_INDEX.map((x) => x.type);
  }

  function sandboxCycleEnemy(dir) {
    const n = sandboxEnemyList().length;
    sandboxEnemyIdx = (sandboxEnemyIdx + dir + n) % n;
  }

  function sandboxCycleCard(dir) {
    sandboxCardIdx =
      (sandboxCardIdx + dir + CARD_IDS.length) % CARD_IDS.length;
  }

  function sandboxCycleUnit(dir) {
    sandboxUnitIdx =
      (sandboxUnitIdx + dir + MINION_KINDS.length) % MINION_KINDS.length;
  }

  function sandboxPanelRect() {
    return { x: W - 390, y: H - 336, w: 372, h: 296 };
  }

  function sandboxToggleRect() {
    return { x: W - 130, y: H - 46, w: 112, h: 30 };
  }

  function sandboxButtons() {
    const r = sandboxPanelRect();
    const x = r.x;
    const y = r.y;
    return {
      close: { x: x + r.w - 30, y: y + 6, w: 22, h: 18 },
      enemyPrev: { x: x + 228, y: y + 34, w: 26, h: 22 },
      enemyNext: { x: x + 258, y: y + 34, w: 26, h: 22 },
      spawn: { x: x + 290, y: y + 34, w: 68, h: 22 },
      cardPrev: { x: x + 228, y: y + 60, w: 26, h: 22 },
      cardNext: { x: x + 258, y: y + 60, w: 26, h: 22 },
      give: { x: x + 290, y: y + 60, w: 68, h: 22 },
      unitPrev: { x: x + 228, y: y + 86, w: 26, h: 22 },
      unitNext: { x: x + 258, y: y + 86, w: 26, h: 22 },
      summon: { x: x + 290, y: y + 86, w: 68, h: 22 },
      clear: { x: x + 250, y: y + 112, w: 108, h: 22 },
      god: { x: x + 250, y: y + 138, w: 108, h: 22 },
      cmdBox: { x: x + 14, y: y + 244, w: 268, h: 24 },
      run: { x: x + 290, y: y + 244, w: 68, h: 24 },
    };
  }

  function sandboxRunCmd() {
    const id = sandboxCmd.trim().toLowerCase();
    if (!id) {
      tone("hurt");
      return;
    }
    const isWarlord = id === "boss2";
    if (!TYPES[id] && !isWarlord) {
      sandboxMsg = "UNKNOWN ID: " + id.toUpperCase();
      sandboxMsgT = 1.8;
      tone("hurt");
      return;
    }
    sandboxCmdFocus = false;
    let x = clamp(aimPoint.x, -HALF_W + 2, HALF_W - 2);
    let z = clamp(aimPoint.z, -HALF_D + 2, HALF_D - 2);
    if (circleWallHit(x, z, 1.2)) {
      x = clamp(player.x + 3, -HALF_W + 2, HALF_W - 2);
      z = clamp(player.z, -HALF_D + 2, HALF_D - 2);
    }
    if (isWarlord) {
      const wl = spawnEnemy(BOSS_TYPE, x, z);
      if (wl) {
        wl.warlord = true;
        applyWarlordLook();
        wl.hp = 400;
        wl.maxHp = 400;
        wl.wjCd = 3;
        wl.doomT = 0;
        wl.doomHp = 0;
        wl.stunT = 0;
        wl.bossGuarded = false;
        wl.area = areaIndex;
      }
      sandboxMsg = "SUMMONED WARLORD";
      sandboxMsgT = 1.8;
      tone("cool");
      return;
    }
    spawnEnemy(id, x, z);
    sandboxMsg = "SUMMONED " + id.toUpperCase();
    sandboxMsgT = 1.8;
    tone("cool");
  }

  function sandboxSummon() {
    if (minions.length >= MINION_CAP) {
      tone("hurt");
      return;
    }
    const def = MINION_KINDS[sandboxUnitIdx % MINION_KINDS.length];
    let x = clamp(aimPoint.x, -HALF_W + 2, HALF_W - 2);
    let z = clamp(aimPoint.z, -HALF_D + 2, HALF_D - 2);
    if (circleWallHit(x, z, 1.0)) {
      x = clamp(player.x + 2, -HALF_W + 2, HALF_W - 2);
      z = clamp(player.z, -HALF_D + 2, HALF_D - 2);
    }
    spawnSkeleton(def.kind, x, z);
    tone("summon");
  }

  function sandboxSpawn() {
    const list = sandboxEnemyList();
    const type = list[sandboxEnemyIdx % list.length];
    let x = clamp(aimPoint.x, -HALF_W + 2, HALF_W - 2);
    let z = clamp(aimPoint.z, -HALF_D + 2, HALF_D - 2);
    if (circleWallHit(x, z, 1.0)) {
      x = clamp(player.x + 2, -HALF_W + 2, HALF_W - 2);
      z = clamp(player.z, -HALF_D + 2, HALF_D - 2);
    }
    spawnEnemy(type, x, z);
    tone("cool");
  }

  function sandboxClear() {
    for (let i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
    enemies.length = 0;
    markers.length = 0;
    bombs.length = 0;
    staffBeams.length = 0;
    clearMinions();
    for (let i = 0; i < ebullets.length; i++) ePool.give(ebullets[i].mesh);
    ebullets.length = 0;
  }

  function cardRects() {
    const cw = 220;
    const ch = 150;
    const gap = 20;
    const total = 3 * cw + 2 * gap;
    const x0 = W / 2 - total / 2;
    const y0 = H / 2 - 55;
    const out = [];
    for (let i = 0; i < 3; i++) {
      out.push({ x: x0 + i * (cw + gap), y: y0, w: cw, h: ch });
    }
    return out;
  }

  function drawCardChoice() {
    octx.fillStyle = "rgba(6,9,14,0.45)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 26px " + FONT;
    octx.fillText("CHOOSE A CARD", W / 2, H / 2 - 92);
    octx.fillStyle = C.dim;
    octx.font = "12px " + FONT;
    octx.fillText("CLICK OR PRESS 1-3", W / 2, H / 2 - 70);
    const rects = cardRects();
    for (let i = 0; i < rects.length; i++) {
      const id = cardChoice.options[i];
      const def = CARD_DEFS[id];
      const r = rects[i];
      if (!def) continue;
      octx.fillStyle = "rgba(10,16,24,0.94)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = def.color;
      octx.lineWidth = 2;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = def.color;
      octx.font = "bold 18px " + FONT;
      octx.fillText(def.name, r.x + r.w / 2, r.y + 44);
      octx.fillStyle = "#9fb0c6";
      octx.font = "11px " + FONT;
      octx.fillText(def.desc, r.x + r.w / 2, r.y + 76);
      octx.fillStyle = def.color;
      octx.font = "bold 12px " + FONT;
      octx.fillText("PRESS " + (i + 1), r.x + r.w / 2, r.y + r.h - 18);
    }
    octx.textAlign = "left";
  }

  function drawMiniButton(r, label, color) {
    octx.fillStyle = "rgba(30,80,120,0.35)";
    octx.fillRect(r.x, r.y, r.w, r.h);
    octx.strokeStyle = color;
    octx.lineWidth = 1;
    octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 11px " + FONT;
    octx.textAlign = "center";
    octx.fillText(label, r.x + r.w / 2, r.y + 15);
    octx.textAlign = "left";
  }

  function drawSandbox() {
    if (!sandboxPanelOpen) {
      drawMiniButton(sandboxToggleRect(), "ADMIN PANEL", "#6fd0ff");
      return;
    }
    const enemies = sandboxEnemyList();
    const type = enemies[sandboxEnemyIdx % enemies.length];
    const cardId = CARD_IDS[sandboxCardIdx % CARD_IDS.length];
    const unit = MINION_KINDS[sandboxUnitIdx % MINION_KINDS.length];
    const r = sandboxPanelRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    const b = sandboxButtons();
    octx.fillStyle = "rgba(6,10,16,0.8)";
    octx.fillRect(x, y, w, h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    octx.textAlign = "left";
    octx.fillStyle = C.text;
    octx.font = "bold 14px " + FONT;
    octx.fillText("SANDBOX ADMIN", x + 14, y + 22);
    drawMiniButton(b.close, "X", "#ff8a8a");
    octx.fillStyle = "#9fb0c6";
    octx.font = "11px " + FONT;
    octx.fillText("ENEMY: " + type.toUpperCase(), x + 14, y + 48);
    octx.fillText("CARD: " + CARD_DEFS[cardId].name, x + 14, y + 74);
    octx.fillText("UNIT: " + unit.name, x + 14, y + 100);
    drawMiniButton(b.enemyPrev, "<", "#6fd0ff");
    drawMiniButton(b.enemyNext, ">", "#6fd0ff");
    drawMiniButton(b.spawn, "SPAWN", "#9fe8a8");
    drawMiniButton(b.cardPrev, "<", "#6fd0ff");
    drawMiniButton(b.cardNext, ">", "#6fd0ff");
    drawMiniButton(b.give, "GIVE", "#9fe8a8");
    drawMiniButton(b.unitPrev, "<", "#6fd0ff");
    drawMiniButton(b.unitNext, ">", "#6fd0ff");
    drawMiniButton(b.summon, "SUMMON", "#9fe8a8");
    drawMiniButton(b.clear, "CLEAR ENEMIES", "#ff8a8a");
    drawMiniButton(
      b.god,
      "GOD: " + (sandboxGod ? "ON" : "OFF"),
      sandboxGod ? "#9fe8a8" : "#6fd0ff"
    );
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText("Z/C ENEMY · J/K CARD · N/V UNIT · U SUMMON", x + 14, y + 182);
    octx.fillText("B PANEL · G CARD · 1-0 WEAPONS", x + 14, y + 198);
    octx.fillText(
      "DMG x" +
        cardDamageMul.toFixed(2) +
        "   RATE x" +
        cardFireRateMul.toFixed(2) +
        "   SPD x" +
        cardSpeedMul.toFixed(2),
      x + 14,
      y + 218
    );

    // Enemy-id console: type boss1 (or any TYPES key) and press Enter.
    octx.fillStyle = "#9fb0c6";
    octx.font = "10px " + FONT;
    octx.fillText("ENEMY ID", x + 14, y + 240);
    octx.fillStyle = sandboxCmdFocus ? "rgba(30,70,110,0.9)" : "rgba(14,22,32,0.9)";
    octx.fillRect(b.cmdBox.x, b.cmdBox.y, b.cmdBox.w, b.cmdBox.h);
    octx.strokeStyle = sandboxCmdFocus ? "#9fe8ff" : "#3c5670";
    octx.lineWidth = 1;
    octx.strokeRect(
      b.cmdBox.x + 0.5,
      b.cmdBox.y + 0.5,
      b.cmdBox.w - 1,
      b.cmdBox.h - 1
    );
    octx.fillStyle = "#dbe9ff";
    octx.font = "12px " + FONT;
    const caret =
      sandboxCmdFocus && Math.floor(time * 2) % 2 === 0 ? "|" : "";
    octx.fillText(sandboxCmd + caret, b.cmdBox.x + 8, b.cmdBox.y + 16);
    drawMiniButton(b.run, "SUMMON", "#9fe8a8");
    if (sandboxMsgT > 0) {
      octx.fillStyle = "#9fe8a8";
      octx.font = "10px " + FONT;
      octx.fillText(sandboxMsg, x + 14, y + 284);
    }
    octx.textAlign = "left";
  }

  function pickType(w) {
    const pool = ["grunt", "grunt", "runner"];
    if (w >= 2) pool.push("spitter");
    if (w >= 3) pool.push("brute", "shield");
    if (w >= 4) pool.push("charger", "grunt");
    if (w >= 4) pool.push("warden");
    if (w >= 6) pool.push("shield");
    if (w >= 6) pool.push("runner", "spitter", "charger");
    if (w >= 7) pool.push("warden", "brute");
    if (w >= 9) pool.push("brute", "charger", "warden");
    if (w >= 4) pool.push("lead");
    if (w >= 6) pool.push("armored");
    if (w >= 8) pool.push("lead", "armored");
    if (w >= 5) pool.push("necromancer");
    if (w >= 6) pool.push("gunner");
    if (w >= 9) pool.push("gunner");
    if (w >= 5) pool.push("rusher");
    if (w >= 6) pool.push("healer");
    if (w >= 4) pool.push("siren");
    if (w >= 4) pool.push("ghost");
    if (w >= 9) pool.push("ghost");
    if (w >= 5) pool.push("splitter");
    if (w >= 8) pool.push("splitter");
    if (w >= 9) pool.push("breaker");
    return pool[(Math.random() * pool.length) | 0];
  }

  function edgePos() {
    // Spawn on the dungeon floor, close enough to reach the player but far
    // enough that nothing appears on top of them.
    const area = LEVEL_AREAS[areaIndex];
    const restrict = !!(area && areaActive && area.room);
    for (let i = 0; i < 120; i++) {
      const wi = (Math.random() * GRID_COLS) | 0;
      const wj = (Math.random() * GRID_ROWS) | 0;
      if (!WALK[cellIndex(wi, wj)]) continue;
      if (navBlocked[cellIndex(wi, wj)]) continue;
      const x = cellX(wi);
      const z = cellZ(wj);
      if (restrict && !roomContains(area.room, x, z)) continue;
      const dx = x - player.x;
      const dz = z - player.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 11 * 11 || d2 > 36 * 36) continue;
      return { x, z };
    }
    // Fallback: walk outwards from the player until an open cell is found.
    for (let r = 8; r <= 36; r += 2) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * TAU + Math.random() * 0.7;
        const x = player.x + Math.cos(ang) * r;
        const z = player.z + Math.sin(ang) * r;
        if (!walkableAt(x, z) || navBlocked[navIndexAt(x, z)]) continue;
        if (circleWallHit(x, z, 0.9)) continue;
        return { x, z };
      }
    }
    return { x: player.x, z: player.z };
  }

  function coopPlayerTotal() {
    return Math.max(1, 1 + onlineConns.length);
  }

  function coopDifficulty() {
    return 1 + 0.55 * (coopPlayerTotal() - 1);
  }

  function startWave(w) {
    wave = w;
    intermission = 0;
    if (!cardsActive) {
      persistBest();
    }

    const coop = mode === "coop";
    const players = coop ? coopPlayerTotal() : 1;
    const base = 3 + Math.floor(w * 1.7);
    const n = Math.min(
      coop ? Math.round(base * coopDifficulty()) : base,
      coop ? COOP_MAX_ENEMIES : 26
    );
    let gap = Math.max(0.14, 0.32 - w * 0.01);
    if (coop && players > 1) gap = Math.max(0.11, gap / (1 + 0.06 * (players - 1)));

    let necroUsed = false;
    let gunnerCount = 0;
    let rusherCount = 0;
    let healerUsed = false;
    let ghostCount = 0;
    for (let i = 0; i < n; i++) {
      const p = edgePos();
      let type = pickType(w);
      if (w >= 5 && rusherCount < 2) type = "rusher";
      if (type === "necromancer") {
        if (necroUsed) type = "grunt";
        else necroUsed = true;
      } else if (type === "gunner") {
        if (gunnerCount >= 3) type = "grunt";
        else gunnerCount++;
      } else if (type === "healer") {
        if (healerUsed) type = "grunt";
        else healerUsed = true;
      } else if (type === "ghost") {
        if (ghostCount >= GHOST_WAVE_CAP) type = "grunt";
        else ghostCount++;
      }
      if (type === "rusher") rusherCount++;
      markers.push({
        x: p.x,
        z: p.z,
        type: type,
        timer: 0.5 + i * gap,
        area: areaIndex,
      });
    }

    const elitePairs = [
      { base: "rusher", elite: "ravager" },
      { base: "lead", elite: "elitelead" },
      { base: "shield", elite: "bulwark" },
      { base: "gunner", elite: "general" },
    ];
    for (let i = elitePairs.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = elitePairs[i];
      elitePairs[i] = elitePairs[j];
      elitePairs[j] = tmp;
    }
    for (let i = 0; i < elitePairs.length; i++) {
      const baseMarkers = markers.filter((m) => m.type === elitePairs[i].base);
      if (baseMarkers.length >= 3 && Math.random() < 0.25) {
        baseMarkers[0].type = elitePairs[i].elite;
        const idx = markers.indexOf(baseMarkers[1]);
        if (idx >= 0) markers.splice(idx, 1);
        break;
      }
    }

    banner = {
      text: "WAVE " + w + (coop && players > 1 ? "  ·  " + players + " PLAYERS" : ""),
      timer: 1.5,
      color: C.text,
    };
    if (coop && onlineRole === "host") broadcastNet({ t: "wave", w: w });
    tone("wave");
  }

  function spawnEnemy(type, x, z) {
    const t = TYPES[type];
    const sizeScale = type === "runner" || type === BOSS_TYPE ? 1 : ENEMY_SCALE;
    const speedScale =
      type === "runner" ||
      type === "rusher" ||
      type === "elitelead" ||
      type === "ravager" ||
      type === "healer" ||
      type === "general" ||
      type === BOSS_TYPE
        ? 1
        : ENEMY_SPEED_SCALE;
    const r = t.r * sizeScale;
    const weakR = t.weakR * sizeScale;
    const orbit = t.orbit * sizeScale;
    const barY = t.barY * sizeScale;

    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const body = new THREE.Mesh(ENEMY_GEO[type], ENEMY_MAT[type]);
    body.position.y = BODY_Y[type] * sizeScale;
    body.scale.setScalar(sizeScale);
    g.add(body);
    let batonMesh = null;
    if (type === "warden") {
      batonMesh = new THREE.Mesh(WARDEN_BATON_GEO, WARDEN_BATON_MAT);
      batonMesh.position.set(0.55, 0.2, 0.9);
      body.add(batonMesh);
    }

    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    sh.scale.setScalar(r * 1.15);
    g.add(sh);

    const weak = new THREE.Sprite(
      type === "elitelead" ? weakMatShielded : weakMat
    );
    weak.scale.setScalar(weakR * 4.2);
    g.add(weak);

    let shieldMesh = null;
    if (
      type === "shield" ||
      type === "rusher" ||
      type === "ravager" ||
      type === "warden" ||
      type === "bulwark"
    ) {
      shieldMesh = new THREE.Mesh(
        type === "ravager" ? RAVAGER_SHIELD_GEO : SHIELD_GEO,
        type === "bulwark" ? BULWARK_SHIELD_MAT : SHIELD_MAT
      );
      shieldMesh.position.y =
        type === "shield"
          ? 0.95
          : type === "warden"
          ? 1.05
          : type === "bulwark"
          ? 1.0
          : 0.6;
      if (type === "rusher") shieldMesh.scale.setScalar(0.4);
      if (type === "ravager") shieldMesh.scale.setScalar(0.8);
      if (type === "warden") shieldMesh.scale.setScalar(1.0);
      if (type === "bulwark") shieldMesh.scale.setScalar(1.3);
      g.add(shieldMesh);
    }
    if (type === "general") {
      const badge = new THREE.Mesh(GENERAL_BADGE_GEO, GENERAL_BADGE_MAT);
      badge.position.set(0.28, 0.25, 0.57);
      body.add(badge);
      const walkie = new THREE.Group();
      walkie.add(new THREE.Mesh(WALKIE_GEO, WALKIE_MAT));
      const ant = new THREE.Mesh(WALKIE_ANT_GEO, WALKIE_ANT_MAT);
      ant.position.set(0.05, 0.3, 0);
      walkie.add(ant);
      walkie.position.set(-0.4, 0.15, 0.5);
      walkie.rotation.z = 0.15;
      body.add(walkie);
    }
    let armorRing = null;
    if (type === "lead" || type === "armored" || type === "elitelead") {
      armorRing = new THREE.Mesh(ARMOR_RING_GEO, ARMOR_RING_MAT);
      armorRing.rotation.x = -Math.PI / 2;
      armorRing.position.y = 0.03;
      armorRing.scale.setScalar(r * 1.35);
      g.add(armorRing);
    }
    let armorShell = null;
    if (type === "armored") {
      armorShell = new THREE.Mesh(ARMOR_SHELL_GEO, ARMOR_SHELL_MAT);
      armorShell.position.y = BODY_Y.armored * sizeScale;
      armorShell.scale.setScalar(sizeScale);
      g.add(armorShell);
    }
    let shieldBubble = null;
    if (type === "elitelead") {
      shieldBubble = new THREE.Mesh(BUBBLE_GEO, BUBBLE_MAT);
      shieldBubble.position.y = BODY_Y[type] * sizeScale;
      shieldBubble.scale.setScalar(r * 1.2);
      g.add(shieldBubble);
    }

    // Boss: a floating crown ring that marks it out from the rank and file.
    if (type === BOSS_TYPE) {
      const crown = new THREE.Mesh(BOSS_CROWN_GEO, BOSS_CROWN_MAT);
      crown.rotation.x = -Math.PI / 2;
      crown.position.y = 5.2;
      g.add(crown);
    }

    // A ghost starts hidden: it only shows itself by proximity or by being hit.
    if (type === "ghost") g.visible = false;

    scene.add(g);

    const hpMul =
      mode === "coop" ? 1 + 0.22 * (coopPlayerTotal() - 1) : 1;
    const hp = Math.max(1, Math.round(t.hp * hpMul));
    let shieldHp = t.shieldHp || 0;
    if (
      type === "shield" ||
      type === "armored" ||
      type === "elitelead" ||
      type === "ravager" ||
      type === "warden" ||
      type === "bulwark"
    ) {
      shieldHp = Math.round(shieldHp * hpMul);
    }
    const e = {
      netId: mode === "coop" ? nextEnemyId++ : 0,
      type,
      x,
      z,
      r: r,
      color: t.color,
      score: t.score,
      hp: hp,
      maxHp: hp,
      shieldHp: shieldHp,
      shieldMax: shieldHp,
      shieldMesh: shieldMesh,
      armorShell: armorShell,
      armorRing: armorRing,
      shieldBubble: shieldBubble,
      shieldIdleT: 0,
      shieldRegenT: 0.5,
      bulwarkHasteT: 0,
      bulwarkHiding: false,
      overhealHp: 0,
      overhealMesh: null,
      bodyShieldBroken: false,
      shieldDmgMul: 1,
      resist: t.resist ? Object.assign({}, t.resist) : null,
      barY: barY,
      sniperHits: 0,
      weakR: weakR,
      orbit: orbit,
      sizeScale: sizeScale,
      speedScale: speedScale,
      weakAngle: Math.random() * TAU,
      weakSpd: t.orbitSpd * (Math.random() < 0.5 ? -1 : 1),
      speed:
        t.speed *
        speedScale *
        (type === "rusher" ||
        type === "elitelead" ||
        type === "ravager" ||
        type === "healer" ||
        type === "general"
          ? 1
          : rand(0.92, 1.08)),
      t: Math.random() * 3,
      ghostVisible: type === "ghost" ? false : true,
      ghostRevealT: 0,
      st: "idle",
      stT: 0,
      dvx: 0,
      dvz: 0,
      faceX: 0,
      faceZ: 1,
      spin: t.spin,
      slowT: 0,
      slowMul: 0.85,
      chill: 0,
      chillNoHitT: 0,
      freezeT: 0,
      iceCube: null,
      burnT: 0,
      burnTickT: 0,
      stunT: 0,
      formationT: 0,
      airCd: 0,
      volleysLeft: 0,
      healT: type === "healer" ? rand(1.0, 2.0) : 0,
      fireT:
        type === "spitter"
          ? rand(0.7, 1.6)
          : type === "warden"
          ? rand(0.8, 1.5)
          : type === "necromancer"
          ? rand(4.0, 6.0)
          : type === "gunner"
          ? rand(1.2, 2.2)
          : type === "general"
          ? rand(1.5, 2.5)
          : rand(1.1, 2.5),
      strafe: Math.random() < 0.5 ? 1 : -1,
      mesh: g,
      body,
      weakMesh: weak,
      baton: batonMesh,
      bossAtk: type === BOSS_TYPE ? 2.2 : 0,
      bossCycle: 0,
      bossEnraged: false,
      bossFlashT: 0,
      dashPhase: 0,
      dashT: 0,
      dashCd: type === BOSS_TYPE ? 2.5 : 0,
      dashDx: 0,
      dashDz: 1,
      bossGuarded: false,
      dead: false,
    };

    weak.position.set(
      Math.cos(e.weakAngle) * e.orbit,
      WEAK_Y,
      Math.sin(e.weakAngle) * e.orbit
    );
    if (e.shieldMesh) poseShield(e);
    e.area = areaIndex;
    e.dormant = false;
    e.homeX = x;
    e.homeZ = z;
    e.homeRoom = null;
    enemies.push(e);
    return e;
  }

  function summonMinions(e) {
    const choices = ["grunt", "spitter", "charger"];
    for (let k = 0; k < 2; k++) {
      const type = choices[(Math.random() * choices.length) | 0];
      let x = e.x;
      let z = e.z;
      for (let tries = 0; tries < 8; tries++) {
        const a = Math.random() * TAU;
        const rad = e.r + 1.4 + Math.random() * 1.4;
        x = clamp(e.x + Math.cos(a) * rad, -HALF_W + 2, HALF_W - 2);
        z = clamp(e.z + Math.sin(a) * rad, -HALF_D + 2, HALF_D - 2);
        if (!circleWallHit(x, z, 1.0)) break;
      }
      markers.push({
        x: x,
        z: z,
        type: type,
        timer: 0.35 + k * 0.12,
        area: e.area,
      });
    }
    burst(e.x, 1, e.z, "#e2b8ff", 3, 9, 14);
    tone("summon");
  }

  function poseShield(e) {
    if (!e.shieldMesh) return;
    const fx = typeof e.faceX === "number" ? e.faceX : 0;
    const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
    e.shieldMesh.position.set(fx * (e.r + 0.35), 0.95, fz * (e.r + 0.35));
    e.shieldMesh.rotation.y = Math.atan2(fx, fz);
    e.shieldMesh.visible = e.shieldHp > 0;
  }

  function animateWarden(e) {
    if (!e.baton) return;
    if (e.st === "wind") {
      const p = 1 - clamp(e.stT / WARDEN_WINDUP, 0, 1);
      e.baton.position.set(0.55, 0.2 + p * 0.5, 0.9 - p * 0.6);
      e.baton.rotation.x = -p * 0.9;
      e.baton.rotation.z = p * 0.2;
      if (e.body) e.body.rotation.x = -p * 0.08;
    } else if (e.st === "swing") {
      const q = 1 - clamp(e.stT / 0.15, 0, 1);
      e.baton.position.set(0.55, 0.7 - q * 0.4, 0.3 + q * 0.95);
      e.baton.rotation.x = -0.9 + q * 2.0;
      e.baton.rotation.z = 0.2 - q * 0.2;
      if (e.body) e.body.rotation.x = -0.08 + q * 0.18;
    } else {
      e.baton.position.set(0.55, 0.2, 0.9);
      e.baton.rotation.set(0, 0, 0);
      if (e.body) e.body.rotation.x = 0;
    }
  }

  function shieldCenter(e) {
    const fx = typeof e.faceX === "number" ? e.faceX : 0;
    const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
    const d = e.r + 0.35;
    return { x: e.x + fx * d, z: e.z + fz * d, fx: fx, fz: fz };
  }

  function shieldFacesPoint(e, x, z) {
    if (!e || e.shieldHp <= 0) return false;
    const dx = x - e.x;
    const dz = z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    const fx = typeof e.faceX === "number" ? e.faceX : 0;
    const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
    return ((dx * fx + dz * fz) / d) > 0.2;
  }

  function wardenHits(e, x, z, r) {
    if (segWallHit(e.x, e.z, x, z, 0.2)) return false;
    const dx = x - e.x;
    const dz = z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > WARDEN_RANGE + r) return false;
    const fx = typeof e.faceX === "number" ? e.faceX : 0;
    const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
    const dot = (dx * fx + dz * fz) / d;
    return dot >= Math.cos(WARDEN_CONE / 2);
  }

  function stunLocalPlayer() {
    if (!player.alive) return;
    player.stun = Math.max(player.stun, WARDEN_STUN);
    burst(player.x, 1, player.z, "#ffd95e", 2, 6, 6);
    tone("hurt");
  }

  function hasDirShield(e) {
    return (
      e.type === "shield" ||
      e.type === "rusher" ||
      e.type === "ravager" ||
      e.type === "warden" ||
      e.type === "bulwark"
    );
  }

  function shieldHalfWidth(e) {
    return e.type === "rusher"
      ? 1.0
      : e.type === "ravager"
      ? 1.2
      : e.type === "bulwark"
      ? 2.3
      : 1.8;
  }

  function findCoverShieldHit(b) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || !hasDirShield(e) || e.shieldHp <= 0) continue;
      if (!shieldFacesPoint(e, b.px, b.pz)) continue;
      if (shieldBlocksBullet(e, b.px, b.pz, b.x, b.z)) return e;
    }
    return null;
  }

  function shieldBlocksBullet(e, x1, z1, x2, z2) {
    if (!hasDirShield(e) || e.shieldHp <= 0) return false;
    const c = shieldCenter(e);
    const side = (x1 - c.x) * c.fx + (z1 - c.z) * c.fz;
    if (side < -0.05) return false;
    const hw = shieldHalfWidth(e);
    const hd =
      e.type === "shield"
        ? 0.8
        : e.type === "bulwark"
        ? 0.9
        : 0.4;
    const lx = c.fz;
    const lz = -c.fx;
    const u1 = (x1 - c.x) * c.fx + (z1 - c.z) * c.fz;
    const v1 = (x1 - c.x) * lx + (z1 - c.z) * lz;
    const u2 = (x2 - c.x) * c.fx + (z2 - c.z) * c.fz;
    const v2 = (x2 - c.x) * lx + (z2 - c.z) * lz;
    return segAabb(u1, v1, u2, v2, -0.4, -hw, 1.8, hw);
  }

  function flameBlockedByShield(x1, z1, x2, z2, ignoreE) {
    for (let i = 0; i < enemies.length; i++) {
      const s = enemies[i];
      if (!s || s === ignoreE || s.dead) continue;
      if (!hasDirShield(s)) continue;
      if (s.shieldHp <= 0) continue;
      if (!shieldFacesPoint(s, x1, z1)) continue;
      if (shieldBlocksBullet(s, x1, z1, x2, z2)) return true;
    }
    return false;
  }

  function applyBurn(e, dur) {
    if (!(dur > 0)) return;
    if (!(e.burnT > 0)) e.burnTickT = BURN_TICK;
    e.burnT = Math.max(e.burnT || 0, dur);
  }

  function applySlow(e, dur, mul) {
    if (!(dur > 0)) return;
    mul = mul != null ? mul : 0.85;
    if (!(e.slowT > 0) || mul < (e.slowMul != null ? e.slowMul : 0.85)) {
      e.slowMul = mul;
    }
    e.slowT = Math.max(e.slowT || 0, dur);
  }

  function applyChill(e, amount) {
    if (!e || e.dead || e.freezeT > 0) return;
    e.chill = clamp((e.chill || 0) + amount, 0, 1);
    e.chillNoHitT = 1;
    if (e.chill >= CHILL_FREEZE) freezeEnemy(e);
  }

  function freezeEnemy(e) {
    e.chill = 0;
    e.freezeT = FREEZE_DURATION;
    if (!e.iceCube && graphicsLevel >= 2) {
      const cube = new THREE.Mesh(ICE_CUBE_GEO, ICE_CUBE_MAT);
      const s = e.r || 1;
      cube.scale.set(s * 2.2, s * 2.4, s * 2.2);
      cube.position.y = s * 1.2;
      e.mesh.add(cube);
      e.iceCube = cube;
    }
    burst(e.x, 1, e.z, "#bfe9ff", 3, 9, 10);
    burst(e.x, 1, e.z, "#8fe6ff", 2, 6, 6);
    tone("shield");
  }

  function thawEnemy(e) {
    e.freezeT = 0;
    e.chill = 0;
    if (e.iceCube) {
      e.mesh.remove(e.iceCube);
      e.iceCube = null;
    }
  }

  function damageTypeMul(e, type) {
    if (cardsActive && cardIgnoreResist) return 1;
    if (e.type === "elitelead") {
      if (!(e.shieldHp > 0) || !(e.shieldMax > 0)) return 1;
      const p = clamp(e.shieldHp / e.shieldMax, 0, 1);
      if (type === "bullet") {
        const red = clamp(Math.max(0.2, p - 0.1), 0, 1);
        return 1 - red;
      }
      if (type === "laser" || type === "fire") {
        const red = clamp(Math.max(0.1, p * 0.5), 0, 1);
        return 1 - red;
      }
      return 1;
    }
    const res = e.resist || (TYPES[e.type] && TYPES[e.type].resist);
    if (!res || !type) return 1;
    const m = res[type];
    return m === undefined ? 1 : m;
  }

  function hasBodyShield(e) {
    return e.type === "armored" || e.type === "elitelead";
  }

  function breakBodyShield(e) {
    if (e.bodyShieldBroken) return;
    e.bodyShieldBroken = true;
    if (e.armorShell) e.armorShell.visible = false;
    if (e.shieldBubble) e.shieldBubble.visible = false;
    if (e.type === "armored") {
      e.speed *= 1.5;
      e.resist = { bullet: 0.75 };
      burst(e.x, 1, e.z, "#9fd8ff", 3, 10, 16);
      burst(e.x, 1, e.z, "#dfe9f2", 2, 7, 8);
    } else if (e.type === "elitelead") {
      e.speed = 4;
      e.body.material = ELITE_LEAD_BROKEN_MAT;
      if (e.weakMesh) e.weakMesh.material = weakMat;
      if (e.armorRing) e.armorRing.visible = false;
      burst(e.x, 1, e.z, "#ffb27a", 3, 10, 16);
      burst(e.x, 1, e.z, "#d8e4ee", 2, 7, 8);
    }
    tone("shield");
  }

  function grantOverheal(e, amount) {
    if (!e || e.dead) return;
    e.overhealHp = Math.max(e.overhealHp || 0, amount);
    if (!e.overhealMesh) {
      const b = new THREE.Mesh(BUBBLE_GEO, BUBBLE_MAT);
      b.position.y = (BODY_Y[e.type] || 0.8) * (e.sizeScale || 1);
      b.scale.setScalar((e.r || 1) * 1.25);
      e.mesh.add(b);
      e.overhealMesh = b;
    }
    e.overhealMesh.visible = true;
    burst(e.x, BULLET_Y, e.z, "#8fe6ff", 2, 6, 4);
  }

  function bossShotDamage(e) {
    // Bosses shrug the percentage rule off: a scoped shot is a flat 10 there.
    return e.type === BOSS_TYPE ? 10 : Math.max(4, e.maxHp * 0.7);
  }

  function damageEnemyBody(e, dmg, type) {
    e.dormant = false;
    if (e.warlord) {
      if (e.doomT > 0) e.doomHp = (e.doomHp || 0) + dmg;
      e.wlHurt = (e.wlHurt || 0) + dmg;
      if (e.wlHurt >= WL_DOOM_DMG && !(e.stunT > 0)) {
        e.wlHurt = 0;
        e.stunT = 2;
        tone("wave");
      }
    }
    // Weapons (bullets and melee) put an enemy on you for five seconds; abilities
    // do not, so the extra heat always comes from the player's own shots.
    if (type === "bullet" || type === "melee") e.aggroT = 5;
    let d =
      dmg * (cardsActive ? cardDamageMul : 1) * damageTypeMul(e, type);
    if (attachmentOn(selectedWeapon, "barrel")) d *= 1.15;
    if (e.type === "ghost" && d > 0) {
      // Reveal on the spot: waiting for the next update would delay the pop-in.
      e.ghostRevealT = GHOST_REVEAL_TIME;
      e.ghostVisible = true;
      e.mesh.visible = true;
    }
    if (e.type === "bulwark") {
      e.shieldIdleT = 0;
      e.shieldRegenT = 0.5;
    }
    if (e.overhealHp > 0) {
      const absorbed = Math.min(e.overhealHp, d);
      e.overhealHp -= absorbed;
      d -= absorbed;
      if (e.overhealHp <= 0 && e.overhealMesh) {
        e.overhealMesh.visible = false;
      }
      if (d <= 0) return -2;
    }
    if (hasBodyShield(e) && e.shieldHp > 0) {
      let shieldMul = e.shieldDmgMul || 1;
      if (cardsActive && cardIgnoreResist) shieldMul = 1;
      e.shieldHp = Math.max(0, e.shieldHp - d * shieldMul);
      if (e.shieldHp <= 0) breakBodyShield(e);
      return -2;
    }
    e.hp -= d;
    if (e.hp <= 0) {
      killEnemy(e);
      return -1;
    }
    return d;
  }

  function weakSpotHit(e, dmg, type) {
    if (e.type === "elitelead" && e.shieldHp > 0) {
      damageEnemyBody(e, dmg, type);
      return false;
    }
    if (e.type === BOSS_TYPE) {
      // The boss cannot be one-shot, but its core takes triple damage.
      damageEnemyBody(e, dmg * 3, type);
      burst(e.x, 2.2, e.z, "#9fd8ff", 4, 12, 10);
      return false;
    }
    killEnemy(e);
    return true;
  }

  function leadSparks(x, z) {
    burst(x, BULLET_Y, z, "#fff2c0", 3, 9, 5);
    burst(x, BULLET_Y, z, "#ffd23c", 2, 6, 3);
  }

  function damageShield(e, dmg, type) {
    if (e) {
      // Hitting a shield makes its owner turn on you.
      e.dormant = false;
      e.aggroT = Math.max(e.aggroT || 0, 5);
    }
    if (!e || e.shieldHp <= 0) return false;
    if (type === "laser") dmg *= 0.5;
    e.shieldIdleT = 0;
    e.shieldRegenT = 0.5;
    e.shieldHp = Math.max(0, e.shieldHp - dmg);
    const c = shieldCenter(e);
    burst(c.x, 1.05, c.z, "#a9e8ff", 2, 6, 4);
    if (e.shieldHp <= 0) {
      e.shieldHp = 0;
      if (e.type === "rusher") {
        e.speed = 6;
        burst(e.x, 1, e.z, "#ffe873", 3, 9, 12);
      } else if (e.type === "ravager") {
        e.speed = 10;
        e.stunT = 1.0;
        burst(e.x, 1, e.z, "#ffb27a", 3, 9, 14);
      } else if (e.type === "bulwark") {
        e.speed = 6;
        e.bulwarkHasteT = 2;
        burst(e.x, 1, e.z, "#9fe8ff", 3, 9, 14);
      }
      poseShield(e);
      burst(c.x, 1.05, c.z, "#8fe6ff", 3, 9, 9);
      tone("shield");
      if (mode === "coop" && onlineRole === "host" && e.netId) {
        broadcastNet({ t: "eshield", i: e.netId, hp: 0, x: c.x, z: c.z });
      }
    } else {
      tone("body");
      poseShield(e);
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  function tryAbility() {
    if (selectedAbility === "dash") tryDash();
    else if (selectedAbility === "rampage") tryRampage();
    else if (selectedAbility === "shockwave") tryShockwave();
    else if (selectedAbility === "turret") tryTurret("rifle");
    else if (selectedAbility === "grenadeturret") tryTurret("grenade");
    else if (selectedAbility === "airstrike") tryAirstrike();
    else if (selectedAbility === "molotov") tryMolotov();
    else if (selectedAbility === "napalm") tryNapalm();
    else if (selectedAbility === "emergency") emergencyAction();
    else if (selectedAbility === "turretgun") {
      try {
        gunAction();
      } catch (err) {
        console.error("turret action failed", err);
      }
    }
  }

  let apc = null;
  let gunTurret = null;
  let gunSpawnPending = false;
  let gunRing = null;
  const GUN_RANGE = 5.5;
  const GUN_TASK_TIME = 5;

  function gunAction() {
    if (!player.alive || player.stun > 0) return;
    if (gunTurret) {
      const dx = player.x - gunTurret.x;
      const dz = player.z - gunTurret.z;
      if (gunTurret.mounted) {
        gunTurret.mounted = false;
        player.x = gunTurret.x - Math.cos(gunTurret.angle) * 2.4;
        player.z = gunTurret.z - Math.sin(gunTurret.angle) * 2.4;
        if (circleWallHit(player.x, player.z, player.r)) {
          player.x = gunTurret.x;
          player.z = gunTurret.z;
        }
        player.invuln = Math.max(player.invuln, 0.3);
        tone("cool");
        return;
      }
      // Pressing again cancels a task in progress.
      if (gunTurret.task) {
        gunTurret.task = null;
        gunTurret.timer = 0;
        tone("cool");
        return;
      }
      if (gunTurret.carried) {
        // Setting it down is instant: it just drops to the floor, inert.
        gunTurret.carried = false;
        gunTurret.placed = true;
        gunTurret.task = null;
        gunTurret.timer = 0;
        gunTurret.x = player.x;
        gunTurret.z = player.z;
        gunTurret.mesh.position.set(gunTurret.x, 0, gunTurret.z);
        gunTurret.mesh.rotation.set(0.1, 0, 1.35);
        player.invuln = Math.max(player.invuln, 0.3);
        tone("cool");
        return;
      }
      if (gunTurret.mounted) {
        // Step off the gun and sling it on your back.
        gunTurret.mounted = false;
        gunTurret.carried = true;
        player.invuln = Math.max(player.invuln, 0.3);
        tone("cool");
        return;
      }
      if (dx * dx + dz * dz <= GUN_RANGE * GUN_RANGE) {
        gunTurret.task = "pickup";
        gunTurret.timer = 0;
        tone("cool");
      }
      return;
    }
    // Deploy next to the player.
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({
      color: 0x3d5c33,
      emissive: 0x0a1408,
    });
    const darkMat = new THREE.MeshLambertMaterial({
      color: 0x1a2228,
      emissive: 0x05080a,
    });
    const steelMat = new THREE.MeshLambertMaterial({
      color: 0x8b97a3,
      emissive: 0x1a2028,
    });
    const trimMat = new THREE.MeshLambertMaterial({
      color: 0xd8a33a,
      emissive: 0x2a1c04,
    });
    // M2-style heavy machine gun: boxy receiver, long slim barrel with a
    // perforated jacket, spade grips, and a braced tripod.
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.85), bodyMat);
    receiver.position.set(0, 1.18, 0.95);
    g.add(receiver);
    const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 1.25), steelMat);
    topCover.position.set(0, 1.52, 0.85);
    g.add(topCover);
    const rearCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.18), darkMat);
    rearCap.position.set(0, 1.15, 1.95);
    g.add(rearCap);
    // Ammo box on the right side, with a belt running up to the feed.
    const feed = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.78), bodyMat);
    feed.position.set(0.62, 1.02, 0.85);
    g.add(feed);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.42), trimMat);
    belt.position.set(0.42, 1.3, 0.85);
    g.add(belt);
    // Small shield on the left.
    const sideShield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.8), bodyMat);
    sideShield.position.set(-0.62, 1.15, 0.8);
    g.add(sideShield);
    const shieldLip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.84), trimMat);
    shieldLip.position.set(-0.62, 1.68, 0.8);
    g.add(shieldLip);
    // Spade grips at the back.
    for (let gi = 0; gi < 2; gi++) {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8),
        darkMat
      );
      grip.position.set(gi === 0 ? -0.26 : 0.26, 1.02, 2.15);
      grip.rotation.x = 0.5;
      g.add(grip);
    }
    const gripBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), darkMat);
    gripBar.position.set(0, 1.2, 2.05);
    g.add(gripBar);
    const charge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.5), steelMat);
    charge.position.set(0.4, 1.32, 1.3);
    g.add(charge);

    // Barrel assembly: long slim barrel, jacket with ring ribs, muzzle ring.
    const cluster = new THREE.Group();
    cluster.position.set(0, 1.18, -1.5);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 4.2, 10),
      steelMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.85;
    cluster.add(barrel);
    const jacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 1.6, 10),
      darkMat
    );
    jacket.rotation.x = Math.PI / 2;
    jacket.position.z = 0.45;
    cluster.add(jacket);
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 12), steelMat);
      rib.position.z = -0.15 + i * 0.3;
      cluster.add(rib);
    }
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 6, 12), darkMat);
    muzzle.position.z = -2.95;
    cluster.add(muzzle);
    g.add(cluster);

    // Tripod: pintle, two forward legs and one rear leg with feet.
    const pintle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.55, 8), darkMat);
    pintle.position.set(0, 0.82, 1.0);
    g.add(pintle);
    const legDirs = [
      [0.7, -0.95],
      [-0.7, -0.95],
      [0, 1.3],
    ];
    const legTop = new THREE.Vector3(0, 1.02, 1.0);
    for (let i = 0; i < legDirs.length; i++) {
      const lx = legDirs[i][0];
      const lz = legDirs[i][1];
      const legFoot = new THREE.Vector3(lx, 0.06, 1.0 + lz);
      const dir = legFoot.clone().sub(legTop);
      const len = dir.length();
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, len, 0.1),
        darkMat
      );
      leg.position.copy(legTop).add(legFoot).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.clone().normalize()
      );
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), darkMat);
      foot.position.set(lx, 0.05, 1.0 + lz);
      g.add(foot);
    }
    g.scale.setScalar(0.72);
    g.position.set(player.x, 0, player.z);
    scene.add(g);
    if (gunRing) scene.remove(gunRing);
    gunRing = new THREE.Mesh(
      new THREE.RingGeometry(GUN_RANGE - 0.16, GUN_RANGE, 56),
      new THREE.MeshBasicMaterial({
        color: 0xffd95e,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    gunRing.rotation.x = -Math.PI / 2;
    gunRing.position.set(player.x, 0.06, player.z);
    scene.add(gunRing);
    gunTurret = {
      x: player.x,
      z: player.z,
      angle: 0,
      mounted: false,
      carried: false,
      cool: 0,
      mesh: g,
      cluster: cluster,
      task: null,
      timer: 0,
      placed: false,
      recoil: 0,
    };
    tone("summon");
  }

  function gunBullet() {
    const m = pPool.take();
    if (!m) return;
    const a = gunTurret.angle;
    m.visible = true;
    m.position.set(
      gunTurret.x + Math.cos(a) * 1.4,
      BULLET_Y,
      gunTurret.z + Math.sin(a) * 1.4
    );
    pbullets.push({
      x: gunTurret.x + Math.cos(a) * 1.4,
      z: gunTurret.z + Math.sin(a) * 1.4,
      px: gunTurret.x,
      pz: gunTurret.z,
      vx: Math.cos(a) * WEAPONS.rifle.speed,
      vz: Math.sin(a) * WEAPONS.rifle.speed,
      r: 0.16,
      damage: 1.5,
      life: 1.4,
      sniper: false,
      rail: false,
      railHits: 0,
      hitEnemies: null,
      blast: null,
      volley: 0,
      blastTotal: 0,
      staff: false,
      homing: false,
      homeTurn: 6,
      target: null,
      noWeak: false,
      mesh: m,
      dead: false,
    });
    tone("shoot");
  }

  function updateGunTurret(dt) {
    if (!gunTurret && gunSpawnPending && state === "playing" && player.alive) {
      gunSpawnPending = false;
      const ax = player.aimX || 0;
      const az = player.aimZ || 1;
      gunAction(); // deploys on the player...
      if (gunTurret) {
        // ...then steps it in front of them.
        gunTurret.x = player.x + ax * 3.2;
        gunTurret.z = player.z + az * 3.2;
        gunTurret.mesh.position.set(gunTurret.x, 0, gunTurret.z);
      }
    }
    if (!gunTurret) return;
    const gt = gunTurret;
    // Safety net: a lost turret is pulled back next to the player.
    if (
      Math.abs(gt.x) > HALF_W - 1 ||
      Math.abs(gt.z) > HALF_D - 1 ||
      !walkableAt(gt.x, gt.z)
    ) {
      for (let a = 0; a < 8; a++) {
        const tx2 = player.x + Math.cos((a / 8) * TAU) * 2.2;
        const tz2 = player.z + Math.sin((a / 8) * TAU) * 2.2;
        if (!walkableAt(tx2, tz2) || circleWallHit(tx2, tz2, 1.2)) continue;
        gt.x = tx2;
        gt.z = tz2;
        gt.mesh.position.set(gt.x, 0, gt.z);
        break;
      }
    }
    // Interaction ring follows the gun (and the player while it is carried).
    if (gunRing) {
      gunRing.position.set(gt.x, 0.06, gt.z);
      gunRing.visible = !gt.mounted;
      gunRing.material.opacity = 0.24 + 0.1 * Math.sin(time * 3);
    }
    if (gt.task) {
      const far =
        (player.x - gt.x) * (player.x - gt.x) +
        (player.z - gt.z) * (player.z - gt.z);
      const inRing = gt.carried || far <= GUN_RANGE * GUN_RANGE;
      if (inRing) {
        gt.timer += dt;
        if (gt.timer >= GUN_TASK_TIME) {
          gt.task = null;
          gt.timer = 0;
          if (!gt.carried) {
            gt.carried = true; // pickup done: back on the shoulder
            gt.placed = false;
            gt.mesh.rotation.set(0, 0, 0);
            gt.mesh.position.set(player.x, 0, player.z);
          } else {
            gt.carried = false; // putdown done: lies on the ground, inert
            gt.placed = true;
            gt.x = player.x;
            gt.z = player.z;
            gt.mesh.position.set(gt.x, 0, gt.z);
            gt.mesh.rotation.set(0.1, 0, 1.35);
          }
          player.invuln = Math.max(player.invuln, 0.3);
          tone("cool");
        }
      }
    }
    if (gt.mounted) {
      // Firing mode: turn with the cursor, no walking.
      gt.angle = Math.atan2(aimPoint.z - gt.z, aimPoint.x - gt.x);
      gt.mesh.rotation.y = -gt.angle + Math.PI * 1.5;
      // The gunner swings around the tripod with the barrel.
      const GUNA_R = 1.7;
      player.x = gt.x - Math.cos(gt.angle) * GUNA_R;
      player.z = gt.z - Math.sin(gt.angle) * GUNA_R;
      // Manning the gun gives no protection: you can be hit normally.
      gt.cool -= dt;
      const spinning = mouseDown && gt.cool <= 0.02;
      // Recoil: the barrel slides back on each shot, then springs forward.
      gt.recoil = Math.max(0, (gt.recoil || 0) - dt * 7);
      if (gt.cluster) {
        gt.cluster.rotation.z = 0;
        const kick = gt.recoil * 0.34;
        gt.cluster.position.z = -1.5 + kick + (spinning ? 0.02 : 0);
      }
      if (mouseDown && gt.cool <= 0) {
        gt.cool = 0.12;
        gt.recoil = 1;
        gunBullet();
      }
    } else if (gt.carried) {
      // Slung across the back: follows the player, guards the rear.
      const back = Math.atan2(player.aimZ || 1, player.aimX || 0) + Math.PI;
      gt.x = player.x;
      gt.z = player.z;
      gt.mesh.position.set(
        player.x + Math.cos(back) * 0.9,
        0.35,
        player.z + Math.sin(back) * 0.9
      );
      gt.mesh.rotation.y = -back + Math.PI * 1.5;
      gt.angle = back;
    } else {
      gt.mesh.rotation.y = 0;
    }
    // 150 degree shield cone in front of the barrel: eats enemy shots.
    for (let i = ebullets.length - 1; i >= 0; i--) {
      const b = ebullets[i];
      if (!b || b.dead) continue;
      const dx = b.x - gt.x;
      const dz = b.z - gt.z;
      const d = Math.hypot(dx, dz);
      if (d > 10.5) continue;
      let blocked = false;
      if (gt.carried) {
        // Wrap without a loop: a stray Infinity/NaN cannot hang the frame.
        const rawDa = Math.atan2(dz, dx) - gt.angle;
        const da = Math.atan2(Math.sin(rawDa), Math.cos(rawDa));
        blocked = Math.abs(da) <= Math.PI * (75 / 180);
      } else if (!gt.mounted) {
        blocked = d < 1.8; // unmanned: solid wall
      } else {
        // Wrap without a loop: a stray Infinity/NaN cannot hang the frame.
        const rawDa = Math.atan2(dz, dx) - gt.angle;
        const da = Math.atan2(Math.sin(rawDa), Math.cos(rawDa));
        blocked = Math.abs(da) <= Math.PI * (75 / 180);
      }
      if (!blocked) continue;
      b.dead = true;
      if (b.mesh) b.mesh.visible = false;
      burst(b.x, 1, b.z, "#bfe9ff", 2, 8, 8);
      tone("shield");
    }
    // Unmanned turret is a wall for the player and enemies.
    if (!gt.mounted && !gt.carried) {
      const pushOut = (o, rad) => {
        const dx = o.x - gt.x;
        const dz = o.z - gt.z;
        const d = Math.hypot(dx, dz);
        const rr = 1.5 + rad;
        if (d >= rr || d < 1e-3) return;
        o.x = gt.x + (dx / d) * rr;
        o.z = gt.z + (dz / d) * rr;
        if (o.mesh) o.mesh.position.set(o.x, o.mesh.position.y, o.z);
      };
      pushOut(player, player.r);
      for (let i = 0; i < enemies.length; i++) {
        if (!enemies[i].dead) pushOut(enemies[i], enemies[i].r || 0.6);
      }
    }
  }

  function inDungeon() {
    for (const id of ["d1", "d2", "d3", "d4", "d5", "b0", "b1", "b2", "b3"]) {
      const r = ROOM_BY_ID[id];
      if (r && roomContains(id, player.x, player.z)) return true;
    }
    return false;
  }

  function emergencyAction() {
    if (!player.alive || player.stun > 0) return;
    if (inDungeon() && !(apc && apc.landed)) {
      banner = { text: "NO APC DROP HERE", timer: 1.5, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    if (apc && apc.landed) {
      if (apc.mounted) {
        // Step out of the APC.
        apc.mounted = false;
        const off = 2.8;
        let px = apc.x - Math.cos(apc.angle) * off;
        let pz = apc.z - Math.sin(apc.angle) * off;
        if (circleWallHit(px, pz, player.r)) {
          px = apc.x;
          pz = apc.z;
        }
        player.x = px;
        player.z = pz;
        player.invuln = Math.max(player.invuln, 0.4);
        tone("cool");
        return;
      }
      const mx = player.x - apc.x;
      const mz = player.z - apc.z;
      if (mx * mx + mz * mz <= 4.5 * 4.5) {
        apc.mounted = true;
        player.invuln = Math.max(player.invuln, 0.3);
        tone("cool");
      }
      return;
    }
    tryEmergency();
  }

  function updateDungeonCull() {
    if (!dungeonFloor) return;
    const inside = inDungeonBox(player.x, player.z, 16);
    if (dungeonFloor.visible === inside) return;
    dungeonFloor.visible = inside;
    if (dungeonWallInst) dungeonWallInst.visible = inside;
  }

  function tryEmergency() {
    if (selectedAbility !== "emergency" || !player.alive || player.stun > 0) return;
    if (apc || emergencyCd > 0) return;
    emergencyCd = EMERGENCY_CD;
    const bodyMat = new THREE.MeshLambertMaterial({
      color: 0x4a5a3a,
      emissive: 0x0a1208,
    });
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 3.0), bodyMat);
    body.position.y = 0.72;
    g.add(body);
    const turretGroup = new THREE.Group();
    turretGroup.position.set(0, 0, 0);
    g.add(turretGroup);
    const turret = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.9), bodyMat);
    turret.position.set(0, 1.35, -0.2);
    turretGroup.add(turret);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6),
      new THREE.MeshLambertMaterial({ color: 0x2a3226 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 1.35, -1.0);
    turretGroup.add(barrel);
    // Headlights (white, front) and tail lights (red, back).
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4d0 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    for (let li = 0; li < 2; li++) {
      const hx = li === 0 ? -0.62 : 0.62;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), headMat);
      head.position.set(hx, 0.72, -1.52);
      g.add(head);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), tailMat);
      tail.position.set(hx, 0.72, 1.52);
      g.add(tail);
    }
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x14181c });
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -0.95 : 0.95;
      const row = i % 4;
      const w = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 0.28, 8),
        wheelMat
      );
      w.rotation.z = Math.PI / 2;
      w.position.set(side, 0.4, -1.25 + row * 0.83);
      g.add(w);
    }
    const chute = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 1.1, 8),
      new THREE.MeshLambertMaterial({ color: 0xe8eef4, emissive: 0x2a3038 })
    );
    chute.rotation.x = Math.PI;
    chute.position.y = 3.6;
    g.add(chute);
    g.position.set(player.x, 26, player.z);
    g.visible = false;
    scene.add(g);
    // Ground shadow for the APC itself (a soft blob, not an airplane).
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.7, 20),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(player.x, 0.05, player.z);
    shadow.visible = false;
    scene.add(shadow);
    // The transport flyover uses the same airplane shadow as the airstrike.
    const planeShadowApc = planeShadow.clone(true);
    const planeShadowApcMat = planeShadowMat.clone();
    planeShadowApcMat.opacity = 0.42;
    planeShadowApc.traverse((o) => {
      if (o.isMesh) o.material = planeShadowApcMat;
    });
    planeShadowApc.scale.setScalar(1.2);
    planeShadowApc.position.set(player.x, 0.04, player.z);
    planeShadowApc.visible = false;
    scene.add(planeShadowApc);
    apc = {
      group: g,
      turret: turretGroup,
      turretAng: 0,
      chute: chute,
      shadow: shadow,
      planeShadow: planeShadowApc,
      x: player.x,
      z: player.z,
      y: 26,
      angle: 0,
      speed: 0,
      phase: 0,
      drop: 0,
      life: 30,
      mounted: false,
      cooldown: 0,
      landed: false,
      startX: player.x,
      startZ: player.z,
      sx: player.x - 45,
      sz: player.z - 45,
      planeDx: Math.SQRT1_2,
      planeDz: Math.SQRT1_2,
      planeSpeed: 45 / 2.6,
    };
    tone("cool");
  }

  function fireAPCRound() {
    const m = gPool.take();
    if (!m) return;
    const dx = aimPoint.x - apc.x;
    const dz = aimPoint.z - apc.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = WEAPONS.rifle.speed;
    m.visible = true;
    m.position.set(apc.x, BULLET_Y, apc.z);
    // No cursor landing point: the round flies until it hits something.
    grenades.push({
      x: apc.x,
      z: apc.z,
      px: apc.x,
      pz: apc.z,
      vx: (dx / dist) * speed,
      vz: (dz / dist) * speed,
      r: 0.24,
      radius: (WEAPONS.grenade.grenadeRadius || 3.3) * 0.5,
      damage: 3,
      fire: true,
      fuse: 6,
      mesh: m,
      dead: false,
    });
    tone("grenade");
  }

  // Burning wreck left behind after an APC explodes.
  const burningWrecks = [];

  function spawnBurningWreck(x, z) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.5, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff7a2a,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.07, z);
    scene.add(ring);
    burningWrecks.push({ x: x, z: z, t: 0, mesh: ring });
  }

  function clearBurningWrecks() {
    for (let i = 0; i < burningWrecks.length; i++) scene.remove(burningWrecks[i].mesh);
    burningWrecks.length = 0;
  }

  function updateBurningWrecks(dt) {
    for (let i = burningWrecks.length - 1; i >= 0; i--) {
      const w = burningWrecks[i];
      w.t += dt;
      if (w.t > 8) {
        scene.remove(w.mesh);
        burningWrecks.splice(i, 1);
        continue;
      }
      w.mesh.material.opacity = 0.2 + 0.3 * Math.abs(Math.sin(w.t * 6));
      w.mesh.scale.setScalar(1 + 0.06 * Math.sin(w.t * 9));
      const a = Math.random() * TAU;
      const rr = Math.random() * 2.3;
      burst(
        w.x + Math.cos(a) * rr,
        0.4,
        w.z + Math.sin(a) * rr,
        Math.random() < 0.5 ? "#ff8a3a" : "#ffd95e",
        1.6,
        6,
        4
      );
    }
  }

  const apcWrecks = [];

  function blackenAPC(group) {
    group.traverse((o) => {
      if (o.isMesh && o.material) {
        if (o.material.color) o.material.color.setHex(0x151515);
        if (o.material.emissive) o.material.emissive.setHex(0x000000);
        if (o.material.map) {
          o.material.map = null;
          o.material.needsUpdate = true;
        }
      }
    });
  }

  function clearAPCWrecks() {
    for (let i = 0; i < apcWrecks.length; i++) scene.remove(apcWrecks[i]);
    apcWrecks.length = 0;
  }

  function destroyAPC(boom, blastR) {
    if (!apc) return;
    const R = blastR || 6;
    const x = apc.x;
    const z = apc.z;
    if (apc.chute) apc.chute.visible = false;
    // Keep the hull in the world as a burnt-out wreck.
    blackenAPC(apc.group);
    apcWrecks.push(apc.group);
    scene.remove(apc.shadow);
    scene.remove(apc.planeShadow);
    apc.planeShadow.traverse((o) => {
      if (o.isMesh && o.material) o.material.dispose();
    });
    apc = null;
    if (!boom) return;
    // One second of mercy frames after the blast (no stun).
    player.invuln = Math.max(player.invuln, 1);
    spawnShockwave(x, z, R, 0xffb24a, 0.5);
    burst(x, 1, z, "#ffd95e", 10, 20, 24);
    burst(x, 1.2, z, "#ff8a3a", 8, 16, 20);
    tone("explode");
    spawnBurningWreck(x, z);
    // Summoned minions caught in the blast are wiped out too.
    for (let mi = minions.length - 1; mi >= 0; mi--) {
      const m = minions[mi];
      if (m.dead) continue;
      const mdx = m.x - x;
      const mdz = m.z - z;
      if (mdx * mdx + mdz * mdz > R * R) continue;
      damageMinion(m, 1e9);
    }
    // One blast radius only: no extended knockback ring.
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const d = Math.hypot(dx, dz);
      if (d > R || d < 1e-3) continue;
      const boss = e.type === BOSS_TYPE || e.warlord;
      if (boss) {
        // Bosses take a flat 50; the blast never touches weak spots.
        e.hp = Math.max(0, e.hp - 50);
        if (e.hp <= 0) killEnemy(e);
        else burst(e.x, 1.5, e.z, "#ffd95e", 5, 12, 10);
      } else {
        // Anything else caught in the blast is simply erased.
        damageEnemyBody(e, 1e9, "shockwave");
      }
      if (e.dead) continue;
      e.stunT = Math.max(e.stunT || 0, 1);
      applySlow(e, 5, 0.5);
      // A small shove, only for things still standing inside the blast.
      const push = 6 * (1 - d / R) + 1.5;
      let nx = clamp(e.x + (dx / d) * push, -HALF_W + e.r, HALF_W - e.r);
      let nz = clamp(e.z + (dz / d) * push, -HALF_D + e.r, HALF_D - e.r);
      if (circleWallHit(nx, nz, e.r)) {
        nx = e.x;
        nz = e.z;
      }
      e.x = nx;
      e.z = nz;
      e.mesh.position.set(nx, e.mesh.position.y, nz);
    }
  }

  function updateAPC(dt) {
    if (!apc) return;
    if (apc.phase === 0) {
      apc.drop += dt / 2.6;
      const k = Math.min(1, apc.drop);
      apc.shadow.visible = false;
      apc.planeShadow.visible = true;
      apc.planeShadow.position.set(
        apc.sx + (apc.startX - apc.sx) * k,
        0.04,
        apc.sz + (apc.startZ - apc.sz) * k
      );
      apc.planeShadow.rotation.y = Math.atan2(
        apc.startX - apc.sx,
        apc.startZ - apc.sz
      );
      if (k >= 1) {
        apc.phase = 1;
        apc.drop = 0;
      }
      return;
    }
    if (apc.phase === 1) {
      apc.drop += dt / 3.4;
      const k = Math.min(1, apc.drop);
      apc.y = 26 * (1 - k);
      apc.group.visible = true;
      apc.group.position.set(apc.x, apc.y, apc.z);
      // The transport keeps flying across while the APC descends, so its
      // shadow stays on screen for the whole drop instead of vanishing.
      apc.planeShadow.position.x += apc.planeDx * apc.planeSpeed * dt;
      apc.planeShadow.position.z += apc.planeDz * apc.planeSpeed * dt;
      apc.shadow.visible = true;
      apc.shadow.position.set(apc.x, 0.05, apc.z);
      apc.shadow.scale.setScalar(0.7 + 0.3 * k);
      if (k >= 1) {
        apc.planeShadow.visible = false;
        apc.phase = 2;
        apc.landed = true;
        apc.chute.visible = false;
        apc.life = 30;
        apc.turretT = 2;
        burst(apc.x, 0.6, apc.z, "#cfd8c8", 8, 14, 12);
      }
      return;
    }
    if (apc.mounted) {
      apc.life -= dt;
      if (apc.life <= 0) {
        // Out of fuel: the player is thrown clear and the APC detonates with a
        // blast five times the grenade launcher's radius.
        apc.mounted = false;
        apc.speed = 0;
        let px = apc.x - Math.cos(apc.angle) * 7.5;
        let pz = apc.z - Math.sin(apc.angle) * 7.5;
        if (circleWallHit(px, pz, player.r) || !walkableAt(px, pz)) {
          for (let a = 0; a < 8; a++) {
            const tx2 = apc.x + Math.cos((a / 8) * TAU) * 7.5;
            const tz2 = apc.z + Math.sin((a / 8) * TAU) * 7.5;
            if (walkableAt(tx2, tz2) && !circleWallHit(tx2, tz2, player.r)) {
              px = tx2;
              pz = tz2;
              break;
            }
          }
        }
        player.x = px;
        player.z = pz;
        banner = { text: "APC OUT OF FUEL", timer: 1.6, color: "#ff8a8a" };
        destroyAPC(true, WEAPONS.grenade.grenadeRadius * 5);
        return;
      }
    }
    if (apc.dead) {
      // Stays as a wall until it drops out of view.
      const vx = apc.x - player.x;
      const vz = apc.z - player.z;
      if (vx * vx + vz * vz > 52 * 52) destroyAPC(false);
      return;
    }
    // Car physics: up is forwards, left/right steer.
    const throttle = apc.mounted
      ? actionDown("up")
        ? 1
        : actionDown("down")
        ? -1
        : 0
      : 0;
    const steer = apc.mounted
      ? actionDown("left")
        ? -1
        : actionDown("right")
        ? 1
        : 0
      : 0;
    apc.speed += throttle * 26 * dt;
    apc.speed *= 1 - Math.min(1, dt * 1.8);
    apc.speed = clamp(apc.speed, -9, 15);
    if (steer !== 0 && Math.abs(apc.speed) < 1.2) {
      // Spin on the spot when stationary.
      apc.angle += steer * 2.2 * dt;
    } else {
      apc.angle +=
        steer * 1.9 * dt * clamp(Math.abs(apc.speed) / 9, 0.2, 1);
    }
    // The turret keeps tracking the cursor for the whole life of the APC.
    if (apc.turretT > 0) apc.turretT -= dt;
    if (apc.mounted) {
      const wantAng = Math.atan2(
        aimPoint.x - apc.x,
        aimPoint.z - apc.z
      );
      let dAng = wantAng - apc.turretAng;
      while (dAng > Math.PI) dAng -= TAU;
      while (dAng < -Math.PI) dAng += TAU;
      const maxTurn = 4.4 * dt;
      apc.turretAng += clamp(dAng, -maxTurn, maxTurn);
      apc.turret.rotation.y =
        apc.turretAng - (apc.group.rotation.y + Math.PI / 2) + Math.PI * 1.5;
    }
    const nx = apc.x + Math.cos(apc.angle) * apc.speed * dt;
    const nz = apc.z + Math.sin(apc.angle) * apc.speed * dt;
    // Open gates are driveable; only real geometry stops the APC.
    if (!circleWallHit(nx, nz, 1.2)) {
      apc.x = nx;
      apc.z = nz;
    } else {
      apc.speed *= 0.3;
    }
    apc.x = clamp(apc.x, -HALF_W + 1.8, HALF_W - 1.8);
    apc.z = clamp(apc.z, -HALF_D + 1.8, HALF_D - 1.8);
    apc.group.position.set(apc.x, 0, apc.z);
    apc.group.rotation.y = -apc.angle + Math.PI * 1.5; // body faces 180 further
    apc.shadow.rotation.y = -apc.angle;
    apc.shadow.position.set(apc.x, 0.05, apc.z);
    if (apc.mounted) {
      player.x = apc.x;
      player.z = apc.z;
    }
    apc.cooldown -= dt;
    if (apc.mounted && mouseDown && apc.cooldown <= 0) {
      apc.cooldown = 0.5;
      fireAPCRound();
    }
    // Projectiles cannot touch the APC, and only the rider is untouchable.
    if (apc.mounted) player.invuln = Math.max(player.invuln, 0.2);
    // ...they are blocked by the hull with the shield-block animation.
    for (let i = ebullets.length - 1; i >= 0; i--) {
      const b = ebullets[i];
      if (!b || b.dead) continue;
      const dx = b.x - apc.x;
      const dz = b.z - apc.z;
      if (dx * dx + dz * dz > 2.7 * 2.7) continue;
      b.dead = true;
      if (b.mesh) b.mesh.visible = false;
      burst(b.x, 1, b.z, "#bfe9ff", 3, 9, 10);
      burst(b.x, 1, b.z, "#8fe6ff", 2, 6, 6);
      tone("shield");
    }
    // Everything the APC touches gets shoved clear -- only while it moves.
    for (let i = 0; i < enemies.length; i++) {
      if (Math.abs(apc.speed) < 1.2) break;
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - apc.x;
      const dz = e.z - apc.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.8 || d < 1e-3) continue;
      // Front impacts hurt far more than glancing contact.
      const fx = Math.cos(apc.angle);
      const fz = Math.sin(apc.angle);
      const frontal = (dx * fx + dz * fz) / d > 0.5;
      damageEnemyBody(e, frontal ? 5 : 1, "shockwave");
      const push = 3;
      let nx = clamp(e.x + (dx / d) * push, -HALF_W + e.r, HALF_W - e.r);
      let nz = clamp(e.z + (dz / d) * push, -HALF_D + e.r, HALF_D - e.r);
      if (circleWallHit(nx, nz, e.r)) {
        nx = e.x;
        nz = e.z;
      }
      e.x = nx;
      e.z = nz;
      e.mesh.position.set(nx, e.mesh.position.y, nz);
      e.stunT = Math.max(e.stunT || 0, 0.6);
      burst(e.x, 1, e.z, "#cfe0b0", 2, 8, 6);
    }
  }

  function tryAirstrike() {
    if (
      selectedAbility !== "airstrike" ||
      player.stun > 0 ||
      !player.alive
    ) {
      return;
    }
    if (airstrikeCd > 0) return;
    airstrikeCd = AIRSTRIKE_CD;
    callPlayerAirstrike(aimPoint.x, aimPoint.z);
  }

  const DASH_SHARD_COST = 5;

  function tryDash() {
    if (selectedAbility !== "dash" || player.stun > 0) return;
    if (player.dashCool > 0 || player.dashTime > 0) return;
    if (shards < DASH_SHARD_COST) {
      banner = { text: "DASH NEEDS " + DASH_SHARD_COST + " SHARDS", timer: 1.4, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    shards -= DASH_SHARD_COST;
    persistBest();

    let dx = 0;
    let dz = 0;
    if (actionDown("right")) dx += 1;
    if (actionDown("left")) dx -= 1;
    if (actionDown("down")) dz += 1;
    if (actionDown("up")) dz -= 1;
    if (!dx && !dz) {
      dx = player.aimX;
      dz = player.aimZ;
    }
    const d = Math.hypot(dx, dz) || 1;

    player.dashDx = dx / d;
    player.dashDz = dz / d;
    player.dashTime = 0.15;
    player.dashCool = 2.2;
    if (shieldHeld()) {
      // Shield charge: one second of invulnerability after the slide, and
      // everything it clips gets shoved out of the way.
      chargeSeq++;
      // The charge spends the shield: it comes back at half its own cooldown.
      offhandCool = Math.max(
        offhandCool,
        (WEAPONS.ballisticshield.fireRate || 0.5) * 0.5
      );
      player.invuln = Math.max(player.invuln, 1.15);
      burst(player.x, 0.8, player.z, "#bfe9ff", 3, 8, 6);
      tone("shield");
    } else {
      player.invuln = Math.max(player.invuln, 0.26);
    }
    tone("dash");
  }

  function tryRampage() {
    if (selectedAbility !== "rampage" || player.stun > 0) return;
    if (rampageTime > 0 || rampageCd > 0) return;
    rampageTime = RAMPAGE_DURATION;
    rampageCd = RAMPAGE_COOLDOWN;
    rampageFxT = 0;
    tone("rampage");
  }

  function tryShockwave() {
    if (selectedAbility !== "shockwave" || player.stun > 0) return;
    if (!player.alive || shockwaveCd > 0) return;
    shockwaveCd = SHOCKWAVE_COOLDOWN;
    triggerShockwave();
  }

  function triggerShockwave() {
    const radius = SHOCKWAVE_RADIUS;
    const damage = SHOCKWAVE_DAMAGE;
    spawnShockwave(player.x, player.z, radius, 0x7be6ff);
    burst(player.x, BULLET_Y, player.z, "#bfe9ff", 5, 14, 22);
    burst(player.x, BULLET_Y, player.z, "#ffe873", 3, 10, 10);
    tone("shockwave");

    if (mode === "pvp") {
      const rr = radius + PVP_BODY_R;
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - player.x;
        const dz = r.z - player.z;
        if (dx * dx + dz * dz > rr * rr) continue;
        sendPvpHit(id, false, damage);
      }
      return;
    }

    const coopClient = mode === "coop" && onlineRole === "client";
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const rr = radius + e.r;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      if (dx * dx + dz * dz > rr * rr) continue;
      if (coopClient) {
        sendCoopEnemyHit(e, false, damage, null, false, false, "shockwave");
      } else {
        damageEnemyBody(e, damage, "shockwave");
      }
      burst(e.x, BULLET_Y, e.z, "#bfe9ff", 2, 7, 5);
    }
  }

  function applyShieldBash(e, ax, az, w) {
    if (!e || e.dead) return;
    if (!NO_KNOCKBACK_TYPES.has(e.type)) {
      const push = w.knockback || 1.5;
      const nx = clamp(e.x + ax * push, -HALF_W + e.r, HALF_W - e.r);
      const nz = clamp(e.z + az * push, -HALF_D + e.r, HALF_D - e.r);
      if (!circleWallHit(nx, nz, e.r)) {
        e.x = nx;
        e.z = nz;
        e.mesh.position.set(e.x, 0, e.z);
      }
    }
    e.slowT = Math.max(e.slowT || 0, w.slowDur || 2);
    e.slowMul = Math.min(e.slowMul == null ? 1 : e.slowMul, w.slowMul || 0.5);
    burst(e.x, 1.1, e.z, "#dfefff", 2, 6, 4);
  }

  // True when the shield is equipped and the point sits in front of the player.
  function shieldHeld() {
    return offhandActive() && selectedOffhand === "ballisticshield";
  }

  function shieldOnHit() {
    shieldStunT = shieldStunT > 0 ? shieldStunT + 3 : 4;
    burst(player.x, 1.2, player.z, "#ff8a8a", 3, 8, 6);
  }

  function shieldRecoil(push) {
    const ax = player.aimX;
    const az = player.aimZ;
    moveCircle(player, -ax * push, -az * push, player.r);
    playerSlowT = Math.max(playerSlowT, 3);
  }

  // A shot is caught when its path crosses the shield slab, not merely when it
  // comes from the right direction: the volume is wider and deeper than the
  // board so edge clips and fast rounds still land on it.
  function shieldSlabHit(x1, z1, x2, z2) {
    if (!player.alive || !shieldHeld()) return false;
    const fx = player.aimX;
    const fz = player.aimZ;
    const u1 = (x1 - player.x) * fx + (z1 - player.z) * fz;
    const v1 = (x1 - player.x) * fz - (z1 - player.z) * fx;
    const u2 = (x2 - player.x) * fx + (z2 - player.z) * fz;
    const v2 = (x2 - player.x) * fz - (z2 - player.z) * fx;
    return segAabb(
      u1,
      v1,
      u2,
      v2,
      SHIELD_HB_NEAR,
      -SHIELD_HB_HALF_W,
      SHIELD_HB_FAR,
      SHIELD_HB_HALF_W
    );
  }

  // Point sources (laser, boss wave): trace from the source to the player.
  function playerShieldBlocks(sx, sz) {
    return shieldSlabHit(sx, sz, player.x, player.z);
  }

  // Everything the shield charge touches is thrown to the side of the charge
  // line and left permanently at 75% speed.
  function chargeSweep() {
    if (!shieldHeld() || player.dashTime <= 0) return;
    const dmg = offhandWeaponDef().damage;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const rr = player.r + e.r + 0.45;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      if (dx * dx + dz * dz > rr * rr) continue;
      if (e.chargeSeq === chargeSeq) continue;
      e.chargeSeq = chargeSeq;
      e.dormant = false;
      let px = -player.dashDz;
      let pz = player.dashDx;
      if (px * dx + pz * dz < 0) {
        px = -px;
        pz = -pz;
      }
      const push = 2.6;
      const nx = e.x + px * push;
      const nz = e.z + pz * push;
      if (!circleWallHit(nx, nz, e.r)) {
        e.x = nx;
        e.z = nz;
      } else {
        const dd = Math.hypot(dx, dz) || 1;
        e.x += (dx / dd) * push * 0.5;
        e.z += (dz / dd) * push * 0.5;
      }
      e.mesh.position.set(e.x, 0, e.z);
      applySlow(e, 100000, 0.75);
      if (dmg > 0) {
        const applied = damageEnemyBody(e, dmg, "laser");
        if (applied > 0) {
          burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 7, 5);
          tone("body");
        }
      }
      burst(e.x, 0.9, e.z, "#bfe9ff", 3, 8, 6);
      tone("shield");
    }
  }

  function offhandWeaponDef() {
    const key = selectedOffhand;
    const base = WEAPONS[key];
    if (!base) return null;
    if (selectedAbility !== "mods") return base;
    if (key === "ballisticshield") {
      return Object.assign({}, base, {
        damage: 0,
        knockback: base.knockback * 2,
        slowDur: base.slowDur * 2,
      });
    }
    if (key === "usp") {
      return Object.assign({}, base, {
        damage: base.damage * 2,
        heat: base.heat * 1.5,
        fireRate: base.fireRate * 1.3,
      });
    }
    if (key === "uzi") {
      return Object.assign({}, base, {
        damage: base.damage * 0.4,
        heat: base.heat * 0.5,
        fireRate: base.fireRate / 1.8,
      });
    }
    return base;
  }

  function offhandReady() {
    return (
      WEAPONS[selectedWeapon] !== undefined &&
      weaponCategory(selectedWeapon) !== "two-hand"
    );
  }

  function offhandActive() {
    return offhandReady() && WEAPONS[selectedOffhand] !== undefined;
  }

  function offhandAttack() {
    if (state !== "playing" || paused || !player.alive) return;
    if (!offhandActive() || offhandCool > 0 || offhandOverheated) return;
    if (selectedOffhand === "ballisticshield" && shieldStunT > 0) return;
    const w = offhandWeaponDef();
    if (!w) return;
    offhandCool = w.fireRate || 0.5;
    if (w.heat != null) {
      const oCap = heatCapacity();
      offhandHeat += w.heat;
      if (offhandHeat >= oCap) {
        offhandHeat = oCap;
        offhandOverheated = true;
      }
    }
    const prevOff = offhandShot;
    offhandShot = true;
    try {
      if (w.melee) {
        swingSword(w);
        return;
      }
      // Fire the offhand weapon through the normal shot path.
      const prev = activeWeapon;
      activeWeapon = w;
      try {
        shoot();
      } finally {
        activeWeapon = prev;
      }
      gunRecoil = Math.min(2.4, gunRecoil + 0.6);
      shotHold = 0.06;
    } finally {
      offhandShot = prevOff;
    }
  }

  function swingSword(wArg) {
    const w = wArg || activeWeapon;
    const dmg = w.damage;
    const range = w.range || 4.2;
    const cosHalf = Math.cos((w.cone || (75 * Math.PI) / 180) / 2);
    const ax = player.aimX;
    const az = player.aimZ;
    swordArcT = SWORD_FX_DURATION;
    const fullSwing = w.cone >= Math.PI * 2 - 1e-6;
    const coneScale = w.range / WEAPONS.sword.range;
    const slashSpan = Math.PI * 0.42;
    if (fullSwing) {
      swordSlashFrom = 0;
      swordSlashTo = Math.PI * 2;
    } else {
      const half = w.cone / 2;
      swordSlashFrom = -half + slashSpan / 2;
      swordSlashTo = half - slashSpan / 2;
    }
    const hSide = offhandShot ? -1 : 1;
    swordConeGroup.position.set(
      player.x - az * 0.4 * hSide,
      0.04,
      player.z + ax * 0.4 * hSide
    );
    swordConeGroup.rotation.y = Math.atan2(ax, az);
    swordConeGroup.scale.set(coneScale, 1, coneScale);
    swordConeGroup.visible = true;
    swordConeGroup.children[0].visible = false;
    swordConeGroup.children[1].visible = !fullSwing;
    swordConeGroup.children[2].visible = false;
    swordConeGroup.children[3].visible = fullSwing;
    swordConeGroup.children[4].visible = true;
    swordConeGroup.children[1].material.opacity = 0.45;
    if (swordSlashMesh) {
      swordSlashMesh.material.opacity = 0.95;
      swordSlashGroup.rotation.y = swordSlashFrom;
    }
    burst(
      player.x + ax * range * 0.45,
      BULLET_Y,
      player.z + az * range * 0.45,
      "#dff8ff",
      2,
      8,
      7
    );
    tone("sword");

    if (
      w.ballistic &&
      segWallHit(
        player.x,
        player.z,
        player.x + ax * range,
        player.z + az * range,
        0.35
      )
    ) {
      shieldRecoil(0.55);
    }

    // A shield bash swats incoming bullets out of the air.
    if (w.ballistic) {
      for (let i = 0; i < ebullets.length; i++) {
        const b = ebullets[i];
        if (b.dead) continue;
        const bdx = b.x - player.x;
        const bdz = b.z - player.z;
        const bd = Math.hypot(bdx, bdz) || 1;
        if (bd > range) continue;
        if ((bdx * ax + bdz * az) / bd < cosHalf) continue;
        if (segWallHit(player.x, player.z, b.x, b.z, 0.1)) continue;
        b.dead = true;
        burst(b.x, BULLET_Y, b.z, "#dfefff", 2, 6, 5);
      }
    }

    if (mode === "pvp") {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - player.x;
        const dz = r.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > range + PVP_BODY_R) continue;
        if ((dx * ax + dz * az) / d < cosHalf) continue;
        if (segWallHit(player.x, player.z, r.x, r.z, 0.1)) continue;
        sendPvpHit(id, false, dmg);
        burst(r.x, BULLET_Y, r.z, "#cfe8ff", 2, 7, 5);
      }
      return;
    }

    if (mode === "coop" && onlineRole === "client") {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > range + e.r) continue;
        if ((dx * ax + dz * az) / d < cosHalf) continue;
        if (segWallHit(player.x, player.z, e.x, e.z, 0.1)) continue;
        const shield =
          hasDirShield(e) &&
          e.shieldHp > 0 &&
          shieldFacesPoint(e, player.x, player.z);
        sendCoopEnemyHit(e, false, dmg, null, false, shield, "laser");
        burst(
          e.x,
          BULLET_Y,
          e.z,
          shield ? "#a9e8ff" : "#cfe8ff",
          2,
          7,
          5
        );
      }
      return;
    }

    // A shield bash is a physical push: a raised shield stops it, so bodies
    // behind that shield are safe, but other shields still take the hit.
    if (w.ballistic) {
      const hits = [];
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > range + e.r) continue;
        if ((dx * ax + dz * az) / d < cosHalf) continue;
        if (segWallHit(player.x, player.z, e.x, e.z, 0.1)) continue;
        hits.push({ e: e, d: d });
      }
      hits.sort((a, b) => a.d - b.d);
      let blocked = false;
      for (let i = 0; i < hits.length; i++) {
        const e = hits[i].e;
        const shielded =
          hasDirShield(e) &&
          e.shieldHp > 0 &&
          shieldFacesPoint(e, player.x, player.z);
        if (shielded) {
          damageShield(e, dmg, "laser");
          shieldRecoil(0.55);
          blocked = true;
          burst(e.x, BULLET_Y, e.z, "#a9e8ff", 2, 7, 5);
        } else if (blocked) {
          continue;
        } else {
          const bx = e.x - player.x;
          const bz = e.z - player.z;
          const bd = Math.hypot(bx, bz) || 1;
          const applied = damageEnemyBody(e, dmg, "laser");
          applyShieldBash(e, bx / bd, bz / bd, w);
          if (applied > 0) {
            burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 7, 5);
            tone("body");
          } else if (applied === -2) {
            burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 7, 5);
          }
        }
      }
      return;
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > range + e.r) continue;
      if ((dx * ax + dz * az) / d < cosHalf) continue;
      if (segWallHit(player.x, player.z, e.x, e.z, 0.1)) continue;
      if (
        hasDirShield(e) &&
        e.shieldHp > 0 &&
        shieldFacesPoint(e, player.x, player.z)
      ) {
        damageShield(e, dmg, "laser");
        if (w.ballistic) shieldRecoil(0.55);
        burst(e.x, BULLET_Y, e.z, "#a9e8ff", 2, 7, 5);
      } else {
        const applied = damageEnemyBody(e, dmg, "laser");
        if (w.ballistic) applyShieldBash(e, dx / d, dz / d, w);
        if (applied > 0) {
          burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 7, 5);
          tone("body");
        } else if (applied === -2) {
          burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 7, 5);
        }
      }
    }
  }

  function applyEnemyStun(e, dur) {
    if (!e || e.dead || !(dur > 0)) return;
    e.laserStunT = Math.max(e.laserStunT || 0, dur);
    burst(e.x, 1.4, e.z, "#c8b3ff", 2, 7, 5);
  }

  function staffAcquireTarget(b) {
    if (mode === "pvp") return null;
    let used = null;
    for (let i = 0; i < pbullets.length; i++) {
      const o = pbullets[i];
      if (o === b || o.dead || !o.staff) continue;
      if (o.target && !o.target.dead) {
        if (!used) used = new Set();
        used.add(o.target);
      }
    }
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      if (used && used.has(e)) continue;
      const dx = e.x - b.x;
      const dz = e.z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD) {
        bestD = d2;
        best = e;
      }
    }
    if (!best) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const dx = e.x - b.x;
        const dz = e.z - b.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD) {
          bestD = d2;
          best = e;
        }
      }
    }
    return best;
  }

  function staffSteer(b, dt) {
    if (!b.target || b.target.dead) b.target = staffAcquireTarget(b);
    const t = b.target;
    if (!t) return;
    const speed = Math.hypot(b.vx, b.vz) || 1;
    const dx = t.x - b.x;
    const dz = t.z - b.z;
    const d = Math.hypot(dx, dz) || 1;
    const cur = Math.atan2(b.vz, b.vx);
    const want = Math.atan2(dz / d, dx / d);
    let diff = want - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const maxTurn = (b.homeTurn || 6) * dt;
    const a = cur + clamp(diff, -maxTurn, maxTurn);
    b.vx = Math.cos(a) * speed;
    b.vz = Math.sin(a) * speed;
  }

  function spawnIceFx(w) {
    const base = Math.atan2(player.aimZ, player.aimX);
    const cone = w.cone || Math.PI / 5;
    const rangeScale = (w.range || 14) / 14;
    for (let i = 0; i < 7; i++) {
      if (particles.length >= particleCap) break;
      const a = base + (Math.random() - 0.5) * cone * 0.95;
      const s = rand(16, 28) * rangeScale;
      const life = rand(0.3, 0.6);
      const roll = Math.random();
      const color = roll < 0.4 ? "#eaffff" : roll < 0.75 ? "#8fe6ff" : "#3aa8ff";
      particles.push({
        x: player.x + Math.cos(a) * (player.r + 0.2 + Math.random() * 0.5),
        y: BULLET_Y + rand(-0.1, 0.25),
        z: player.z + Math.sin(a) * (player.r + 0.2 + Math.random() * 0.5),
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: rand(1.2, 3.2),
        life,
        max: life,
        size: rand(4, 11),
        color,
        flame: true,
        dead: false,
      });
    }
  }

  function performStaffMod(w) {
    const ax = player.aimX;
    const az = player.aimZ;
    const range = w.range || 14;
    const cone = w.cone || Math.PI / 5;
    const cosHalf = Math.cos(cone / 2);
    const damage = w.damage;
    const coopClient = mode === "coop" && onlineRole === "client";
    const slowDur = w.slowDur || 1;
    const slowMul = w.slow != null ? w.slow : 0.5;
    tone("laser");
    spawnIceFx(w);

    if (mode === "pvp") {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - player.x;
        const dz = r.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > range + PVP_BODY_R) continue;
        if ((dx * ax + dz * az) / d < cosHalf) continue;
        if (segWallHit(player.x, player.z, r.x, r.z, 0.1)) continue;
        sendPvpHit(id, false, damage * flameFalloff(d, range));
      }
      return;
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > range + e.r) continue;
      if ((dx * ax + dz * az) / d < cosHalf) continue;
      if (segWallHit(player.x, player.z, e.x, e.z, 0.1)) continue;
      const hasShieldUp = hasDirShield(e) && e.shieldHp > 0;
      const shield =
        hasShieldUp && shieldFacesPoint(e, player.x, player.z);
      if (!shield && flameBlockedByShield(player.x, player.z, e.x, e.z, e)) {
        continue;
      }
      const dmg = damage * flameFalloff(d, range);
      if (coopClient) {
        sendCoopEnemyHit(
          e,
          false,
          dmg,
          null,
          false,
          shield,
          "laser",
          hasShieldUp ? 0 : slowDur,
          0,
          0,
          slowMul,
          hasShieldUp ? 0 : CHILL_PER_TICK
        );
      } else if (shield) {
        damageShield(e, dmg, "laser");
      } else {
        const applied = damageEnemyBody(e, dmg, "laser");
        if (applied > 0 && !hasShieldUp) {
          applySlow(e, slowDur, slowMul);
          applyChill(e, CHILL_PER_TICK);
        }
      }
      burst(
        e.x,
        BULLET_Y,
        e.z,
        shield ? "#a9e8ff" : "#8fe6ff",
        2,
        6,
        2
      );
    }
  }

  function makeSkeletonMesh(kind) {
    const giant = kind === "giant";
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      SKEL_BODY_GEO,
      kind === "calcium" ? SKEL_CALCIUM_MAT : SKEL_MAT
    );
    body.position.y = 0.6;
    g.add(body);
    g.scale.setScalar(giant ? 1.7 : 1);
    let shield = null;
    if (giant) {
      shield = new THREE.Mesh(GIANT_SHIELD_GEO, GIANT_SHIELD_MAT);
      shield.position.set(0, 0.8, 0.42);
      g.add(shield);
    }
    return { group: g, shield: shield };
  }

  function makeSwingFx(range, cone) {
    const group = new THREE.Group();
    const half = cone / 2;
    const segs = 22;
    const verts = [0, 0, 0];
    for (let i = 0; i <= segs; i++) {
      const a = -half + (cone * i) / segs;
      verts.push(Math.sin(a) * range, 0, Math.cos(a) * range);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    const idx = [];
    for (let i = 0; i < segs; i++) idx.push(0, i + 1, i + 2);
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x9fe8ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fill = new THREE.Mesh(geo, fillMat);

    const slashSpan = Math.PI * 0.42;
    const sInner = range * 0.5;
    const sOuter = range * 0.94;
    const sSegs = 22;
    const sVerts = [];
    const sIdx = [];
    for (let i = 0; i <= sSegs; i++) {
      const a = -slashSpan / 2 + (slashSpan * i) / sSegs;
      const s = Math.sin(a);
      const c = Math.cos(a);
      sVerts.push(s * sInner, 0, c * sInner);
      sVerts.push(s * sOuter, 0, c * sOuter);
    }
    for (let i = 0; i < sSegs; i++) {
      const b = i * 2;
      sIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.Float32BufferAttribute(sVerts, 3));
    sGeo.setIndex(sIdx);
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const slash = new THREE.Mesh(sGeo, slashMat);
    group.add(fill);
    group.add(slash);
    group.visible = false;
    group.position.y = 0.04;
    scene.add(group);
    return { group: group, fillMat: fillMat, slashMat: slashMat };
  }

  function spawnSkeleton(kind, x, z) {
    const giant = kind === "giant";
    const calcium = kind === "calcium";
    const basic = kind === "basic";
    const r = giant ? 1.25 : 0.72;
    const range = WEAPONS.sword.range * 0.75;
    const cone = WEAPONS.sword.cone;
    const built = makeSkeletonMesh(kind);
    const mesh = built.group;
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const hp = calcium
      ? CALCIUM_HP
      : giant
      ? GIANT_HP
      : basic
      ? BASIC_HP
      : MINION_HP;
    minions.push({
      x: x,
      z: z,
      r: r,
      hp: hp,
      maxHp: hp,
      giant: giant,
      calcium: calcium,
      basic: basic,
      defense: basic ? BASIC_DEFENSE : 0,
      speed: giant ? 5.5 : basic ? 7.0 : 7.5,
      damage: basic ? BASIC_MELEE : WEAPONS.sword.damage * 0.5,
      range: range,
      cone: cone,
      atkCd: 0,
      faceX: 0,
      faceZ: 1,
      fx: giant || calcium || basic ? null : makeSwingFx(range, cone),
      fxT: 0,
      shieldHp: giant ? GIANT_SHIELD_HP : 0,
      shieldMax: giant ? GIANT_SHIELD_HP : 0,
      shieldMesh: built.shield,
      dead: false,
      mesh: mesh,
    });
  }

  function removeMinion(m) {
    const idx = minions.indexOf(m);
    if (idx >= 0) minions.splice(idx, 1);
    scene.remove(m.mesh);
    if (m.fx) scene.remove(m.fx.group);
  }

  function clearMinions() {
    for (let i = minions.length - 1; i >= 0; i--) {
      scene.remove(minions[i].mesh);
      if (minions[i].fx) scene.remove(minions[i].fx.group);
    }
    minions.length = 0;
  }

  function damageMinion(m, dmg) {
    if (m.defense) dmg *= 1 - m.defense;
    if (m.shieldMax > 0 && m.shieldHp > 0) {
      if (m.giant) dmg *= 0.5;
      m.shieldHp -= dmg;
      if (m.shieldHp <= 0) {
        m.shieldHp = 0;
        if (m.shieldMesh) m.shieldMesh.visible = false;
        burst(m.x, 1, m.z, "#bfe9ff", 3, 9, 12);
        tone("shield");
      }
      return;
    }
    m.hp -= dmg;
    if (m.hp <= 0) {
      m.hp = 0;
      m.dead = true;
    }
  }

  function nearestMinionTo(x, z) {
    let best = null;
    let bd = Infinity;
    let bestCal = null;
    let bdCal = Infinity;
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      if (m.dead) continue;
      const dx = m.x - x;
      const dz = m.z - z;
      const d2 = dx * dx + dz * dz;
      if (m.calcium) {
        if (d2 < bdCal) {
          bdCal = d2;
          bestCal = m;
        }
      } else if (d2 < bd) {
        bd = d2;
        best = m;
      }
    }
    return bestCal || best;
  }

  function minionOverlap(x, z, r) {
    let other = null;
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      if (m.dead) continue;
      const dx = m.x - x;
      const dz = m.z - z;
      const rr = m.r + r;
      if (dx * dx + dz * dz < rr * rr) {
        if (m.calcium) return m;
        if (!other) other = m;
      }
    }
    return other;
  }

  function skeletonSwing(m) {
    const ax = m.faceX;
    const az = m.faceZ;
    const cosHalf = Math.cos(m.cone / 2);
    let pierced = 0;
    for (let k = 0; k < enemies.length; k++) {
      if (pierced >= 2) break;
      const e = enemies[k];
      if (e.dead) continue;
      const dx = e.x - m.x;
      const dz = e.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > m.range + e.r) continue;
      if ((dx * ax + dz * az) / d < cosHalf) continue;
      if (segWallHit(m.x, m.z, e.x, e.z, 0.1)) continue;
      damageEnemyBody(e, m.damage, "laser");
      burst(e.x, BULLET_Y, e.z, "#d9c2ff", 2, 6, 3);
      pierced++;
    }
    if (m.fx) {
      m.fxT = SKELETON_SWING_FX;
      m.fx.group.visible = true;
      m.fx.group.position.set(m.x, 0.04, m.z);
      m.fx.group.rotation.y = Math.atan2(ax, az);
      m.fx.fillMat.opacity = 0.22;
      m.fx.slashMat.opacity = 0.95;
    }
    burst(m.x, 1.1, m.z, "#e8e2d0", 2, 6, 4);
  }

  function retreatDir(m, threat) {
    const dx = m.x - threat.x;
    const dz = m.z - threat.z;
    const d = Math.hypot(dx, dz) || 1;
    const ax = dx / d;
    const az = dz / d;
    const probe = m.r + 1.2;
    if (!circleWallHit(m.x + ax * probe, m.z + az * probe, m.r)) {
      return { x: ax, z: az };
    }
    const angles = [
      Math.PI / 3,
      -Math.PI / 3,
      Math.PI / 2,
      -Math.PI / 2,
      (2 * Math.PI) / 3,
      (-2 * Math.PI) / 3,
      Math.PI,
    ];
    for (let i = 0; i < angles.length; i++) {
      const ca = Math.cos(angles[i]);
      const sa = Math.sin(angles[i]);
      const rx = ax * ca - az * sa;
      const rz = ax * sa + az * ca;
      if (!circleWallHit(m.x + rx * probe, m.z + rz * probe, m.r)) {
        return { x: rx, z: rz };
      }
    }
    return { x: ax, z: az };
  }

  function splitGiant(x, z) {
    while (minions.length > 0 && minions.length + 2 > MINION_CAP) {
      let worst = minions[0];
      for (let i = 1; i < minions.length; i++) {
        if (minions[i].hp < worst.hp) worst = minions[i];
      }
      removeMinion(worst);
    }
    const off = 0.9;
    spawnSkeleton(
      "basic",
      clamp(x - off, -HALF_W + 1, HALF_W - 1),
      clamp(z, -HALF_D + 1, HALF_D - 1)
    );
    spawnSkeleton(
      "basic",
      clamp(x + off, -HALF_W + 1, HALF_W - 1),
      clamp(z, -HALF_D + 1, HALF_D - 1)
    );
    burst(x, 1, z, "#d9c2ff", 4, 12, 16);
    burst(x, 1, z, "#e8e2d0", 3, 9, 10);
    tone("summon");
  }

  function hasSpecialMinion() {
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      if (!m.dead && (m.giant || m.calcium)) return true;
    }
    return false;
  }

  function castTome(w) {
    while (minions.length > 0 && minions.length + 2 > MINION_CAP) {
      let worst = minions[0];
      for (let i = 1; i < minions.length; i++) {
        if (minions[i].hp < worst.hp) worst = minions[i];
      }
      removeMinion(worst);
    }
    for (let i = 0; i < 2; i++) {
      let kind = "normal";
      if (w.tomeMod && Math.random() < 0.25 && !hasSpecialMinion()) {
        kind = Math.random() < 0.5 ? "giant" : "calcium";
      }
      const a = Math.random() * TAU;
      const rad = player.r + 1.2 + Math.random() * 1.4;
      const x = clamp(player.x + Math.cos(a) * rad, -HALF_W + 1, HALF_W - 1);
      const z = clamp(player.z + Math.sin(a) * rad, -HALF_D + 1, HALF_D - 1);
      spawnSkeleton(kind, x, z);
    }
    burst(player.x, 1, player.z, "#b6a8ff", 3, 9, 12);
    burst(player.x, 1, player.z, "#d9c2ff", 2, 6, 8);
    tone("summon");
  }

  function updateMinions(dt, canDamage) {
    const useNav = mode !== "coop" && mode !== "pvp";
    for (let i = minions.length - 1; i >= 0; i--) {
      const m = minions[i];
      if (m.dead) {
        if (m.giant) {
          const gx = m.x;
          const gz = m.z;
          removeMinion(m);
          splitGiant(gx, gz);
        } else {
          removeMinion(m);
        }
        continue;
      }
      if (m.atkCd > 0) m.atkCd = Math.max(0, m.atkCd - dt);
      if (m.attackLock > 0) m.attackLock = Math.max(0, m.attackLock - dt);
      const locked = !m.giant && m.attackLock > 0;
      let best = null;
      let bd = Infinity;
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dead) continue;
        const dx = e.x - m.x;
        const dz = e.z - m.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bd) {
          bd = d2;
          best = e;
        }
      }
      let dest = null;
      if (m.calcium) {
        let ally = null;
        let ad = Infinity;
        for (let k = 0; k < minions.length; k++) {
          const a = minions[k];
          if (a === m || a.dead || a.hp >= a.maxHp) continue;
          const dx = a.x - m.x;
          const dz = a.z - m.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < ad) {
            ad = d2;
            ally = a;
          }
        }
        if (ally && m.atkCd <= 0 && canDamage && Math.sqrt(ad) <= 12) {
          const heal = Math.ceil(ally.maxHp * 0.05);
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          m.atkCd = 2;
          burst(ally.x, 1, ally.z, "#bfe8a8", 3, 8, 8);
          burst(m.x, 1, m.z, "#bfe8a8", 2, 6, 5);
          tone("cool");
        }
        let sib = null;
        let sd = Infinity;
        for (let k = 0; k < minions.length; k++) {
          const a = minions[k];
          if (a === m || a.dead || a.giant || a.calcium) continue;
          const dx = a.x - m.x;
          const dz = a.z - m.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < sd) {
            sd = d2;
            sib = a;
          }
        }
        if (sib) {
          const ds = Math.sqrt(sd) || 1;
          if (ds > WEAPONS.sword.range) {
            let threat = player;
            let td = Infinity;
            for (let k = 0; k < enemies.length; k++) {
              const e = enemies[k];
              if (e.dead) continue;
              const dx = e.x - sib.x;
              const dz = e.z - sib.z;
              const d2 = dx * dx + dz * dz;
              if (d2 < td) {
                td = d2;
                threat = e;
              }
            }
            const tx = sib.x - threat.x;
            const tz = sib.z - threat.z;
            const tl = Math.hypot(tx, tz) || 1;
            const off = sib.r + m.r + 0.8;
            dest = { x: sib.x + (tx / tl) * off, z: sib.z + (tz / tl) * off };
          } else {
            m.faceX = (sib.x - m.x) / ds;
            m.faceZ = (sib.z - m.z) / ds;
          }
        } else {
          const dx = player.x - m.x;
          const dz = player.z - m.z;
          if (Math.hypot(dx, dz) > 6) dest = { x: player.x, z: player.z };
        }
      } else if (locked) {
        // normally stand still after attacking, but back off instantly if crowded
        if (best) {
          const dx = best.x - m.x;
          const dz = best.z - m.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < SWORD_BACKOFF) {
            m.faceX = dx / d;
            m.faceZ = dz / d;
            const rd = retreatDir(m, best);
            dest = { x: m.x + rd.x * 4, z: m.z + rd.z * 4 };
          }
        }
      } else if (best) {
        const dx = best.x - m.x;
        const dz = best.z - m.z;
        const d = Math.hypot(dx, dz) || 1;
        m.faceX = dx / d;
        m.faceZ = dz / d;
        if (m.giant) {
          if (d <= m.r + best.r + 0.2) {
            if (canDamage && m.atkCd <= 0) {
              const ehp = Math.max(0, best.hp);
              damageEnemyBody(best, ehp, "melee");
              damageMinion(m, ehp);
              burst(best.x, 1, best.z, "#d9c2ff", 3, 9, 10);
              m.atkCd = 0.35;
            }
          } else {
            dest = { x: best.x, z: best.z };
          }
        } else if (m.basic) {
          if (d <= m.r + best.r + 0.2) {
            if (canDamage && m.atkCd <= 0) {
              damageEnemyBody(best, m.damage, "melee");
              burst(best.x, BULLET_Y, best.z, "#d9c2ff", 2, 7, 4);
              m.atkCd = 0.5;
            }
          } else {
            dest = { x: best.x, z: best.z };
          }
        } else if (d < SWORD_BACKOFF) {
          const rd = retreatDir(m, best);
          dest = { x: m.x + rd.x * 4, z: m.z + rd.z * 4 };
        } else if (d > m.range * 0.8) {
          dest = { x: best.x, z: best.z };
        } else if (m.atkCd <= 0 && canDamage) {
          skeletonSwing(m);
          m.atkCd = 0.5;
          m.attackLock = SKELETON_ATTACK_LOCK;
        }
      } else {
        const dx = player.x - m.x;
        const dz = player.z - m.z;
        if (Math.hypot(dx, dz) > 4) dest = { x: player.x, z: player.z };
      }
      if (dest) {
        const dx = dest.x - m.x;
        const dz = dest.z - m.z;
        const d = Math.hypot(dx, dz) || 1;
        let sx = dx / d;
        let sz = dz / d;
        const steer = useNav ? navDir(m, dest.x, dest.z) : null;
        if (steer) {
          sx = steer.x;
          sz = steer.z;
        }
        moveCircle(m, sx * m.speed * dt, sz * m.speed * dt, m.r);
        m.faceX = sx;
        m.faceZ = sz;
      }
      m.x = clamp(m.x, -HALF_W + m.r, HALF_W - m.r);
      m.z = clamp(m.z, -HALF_D + m.r, HALF_D - m.r);
      resolveWall(m, m.r);
      m.mesh.position.set(m.x, 0, m.z);
      m.mesh.rotation.y = Math.atan2(m.faceX || 0, m.faceZ || 1);
      if (m.fx && m.fxT > 0) {
        m.fxT = Math.max(0, m.fxT - dt);
        const a = m.fxT / SKELETON_SWING_FX;
        m.fx.group.visible = m.fxT > 0;
        m.fx.group.position.set(m.x, 0.04, m.z);
        m.fx.group.rotation.y = Math.atan2(m.faceX || 0, m.faceZ || 1);
        m.fx.fillMat.opacity = 0.22 * a;
        m.fx.slashMat.opacity = 0.95 * a;
      }
    }
    separateMinions();
  }

  function separateMinions() {
    for (let i = 0; i < minions.length; i++) {
      const a = minions[i];
      if (a.dead) continue;
      for (let j = i + 1; j < minions.length; j++) {
        const b = minions[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const rr = a.r + b.r;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const push = (rr - d) * 0.5;
          const ux = dx / d;
          const uz = dz / d;
          a.x -= ux * push;
          a.z -= uz * push;
          b.x += ux * push;
          b.z += uz * push;
        }
      }
    }
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      m.x = clamp(m.x, -HALF_W + m.r, HALF_W - m.r);
      m.z = clamp(m.z, -HALF_D + m.r, HALF_D - m.r);
      resolveWall(m, m.r);
      m.mesh.position.set(m.x, 0, m.z);
      if (m.fx && m.fx.group.visible) {
        m.fx.group.position.set(m.x, 0.04, m.z);
      }
    }
  }

  function shoot() {
    const w = activeWeapon;
    if (w.melee) {
      swingSword();
      return;
    }
    if (w.laser) {
      performLaser(w);
      return;
    }
    if (w.flame) {
      performFlame(w);
      return;
    }
    if (w.grenade) {
      launchGrenade(w);
      return;
    }
    if (w.hitscan) {
      performHitscan();
      return;
    }
    if (w.staffMod) {
      performStaffMod(w);
      return;
    }
    if (w.tome) {
      castTome(w);
      return;
    }
    const axA = player.aimX;
    const azA = player.aimZ;
    const side = offhandShot ? -1 : 1;
    const ox =
      player.x + axA * (player.r + 0.25) - azA * 0.55 * side;
    const oz =
      player.z + azA * (player.r + 0.25) + axA * 0.55 * side;
    const base = Math.atan2(aimPoint.z - oz, aimPoint.x - ox);
    let fired = false;
    const blast =
      w.pellets > 1 && !w.noFullBlast ? { total: 0, hits: new Map() } : null;
    const rail = !!w.rail;
    const volley = mode === "coop" ? nextVolley++ : 0;
    const blastTotal = blast ? w.pellets : 0;

    for (let i = 0; i < w.pellets; i++) {
      const m = pPool.take();
      if (!m) break;
      if (blast) blast.total++;
      const accMul = attachmentOn(selectedWeapon, "laser") ? 0.5 : 1;
      // The minigun walks its aim wider the longer the burst runs.
    const bloom = w.gatling ? 1 + gatlingBloom * 2.6 : 1;
    const spread = w.spread
      ? (Math.random() - 0.5) * w.spread * accMul * bloom
      : 0;
      const a = base + spread;
      const dx = Math.cos(a);
      const dz = Math.sin(a);

      m.visible = true;
      m.position.set(ox, BULLET_Y, oz);
      startPlayerSpin(activeWeapon);
      if (
        selectedWeapon !== "sword" &&
        selectedWeapon !== "ballisticshield" &&
        !attachmentOn(selectedWeapon, "suppressor")
      ) {
        noiseT = NOISE_TIME;
        noiseMul = selectedWeapon === "sniper" ? 2 : 1.5;
      }

      pbullets.push({
        x: ox,
        z: oz,
        px: ox,
        pz: oz,
        vx: dx * w.speed,
        vz: dz * w.speed,
        r: w.bulletR,
        damage: w.damage,
        life: w.life,
        sniper: w === WEAPONS.sniper,
        rail: rail,
        railHits: 0,
        hitEnemies: rail ? [] : null,
        blast: blast,
        volley: volley,
        blastTotal: blastTotal,
        staff: !!w.staff,
        homing: !!w.homing,
        homeTurn: w.homeTurn || 6,
        target: null,
        noWeak: !!w.noWeak,
        mesh: m,
        dead: false,
      });
      fired = true;
    }

    if (fired) tone(w.sfx);
  }

  function launchGrenade(w) {
    const m = gPool.take();
    if (!m) return;
    const ox = player.x + player.aimX * (player.r + 0.35);
    const oz = player.z + player.aimZ * (player.r + 0.35);
    const tx = aimPoint.x;
    const tz = aimPoint.z;
    const dx = tx - ox;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dz);
    let ux = player.aimX;
    let uz = player.aimZ;
    if (dist > 0.001) {
      ux = dx / dist;
      uz = dz / dist;
    }
    m.visible = true;
    m.position.set(ox, BULLET_Y, oz);
    const speed = w.grenadeSpeed || 16;
    grenades.push({
      x: ox,
      z: oz,
      px: ox,
      pz: oz,
      vx: ux * speed,
      vz: uz * speed,
      r: w.grenadeR || 0.28,
      radius: w.grenadeRadius || 3.3,
      damage: w.damage,
      fuse: Math.max(0.05, dist / speed),
      landX: tx,
      landZ: tz,
      mesh: m,
      dead: false,
    });
    tone(w.sfx);
  }

  function clearGrenades() {
    for (let i = 0; i < grenades.length; i++) gPool.give(grenades[i].mesh);
    grenades.length = 0;
    for (let i = 0; i < shockwaves.length; i++) {
      scene.remove(shockwaves[i].mesh);
      shockwaves[i].geo.dispose();
      shockwaves[i].mat.dispose();
    }
    shockwaves.length = 0;
    clearMolotovs();
    clearBossLaser();
    for (let i = 0; i < bossWaves.length; i++) {
      scene.remove(bossWaves[i].group);
      bossWaves[i].mat.dispose();
    }
    bossWaves.length = 0;
    bossRed = 0;
    applyBossScreenFx();
  }

  function spawnShockwave(x, z, radius, color, dur) {
    const geo = new THREE.RingGeometry(0.5, 0.72, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: color === undefined ? 0xffb24a : color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    scene.add(mesh);
    shockwaves.push({
      mesh: mesh,
      geo: geo,
      mat: mat,
      t: 0,
      dur: dur || 0.35,
      radius: radius,
    });
  }

  function updateShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      const maxScale = s.radius / 0.72;
      s.mesh.scale.setScalar(0.25 + (maxScale - 0.25) * k);
      s.mat.opacity = 0.85 * (1 - k);
      if (k >= 1) {
        scene.remove(s.mesh);
        s.geo.dispose();
        s.mat.dispose();
        shockwaves.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Wave-15 boss: a blue sentinel with a moon-arc shockwave, elite summons, a
  // telegraphed wall-blocked laser and a last-stand rush at 10% health.
  // ---------------------------------------------------------------------------

  const bossWaveGeo = new THREE.TorusGeometry(2.3, 0.3, 8, 28, Math.PI * 1.2);
  const bossWaves = [];
  const BOSS_RING_GEO = new THREE.RingGeometry(1.6, 2.3, 28);
  const bossBeamGeo = new THREE.CylinderGeometry(0.4, 0.4, 1, 10, 1, true);
  let bossLaser = null;
  let bossRed = 0;
  let direRed = 0;
  let bossBlurShown = -1;

  function liveBoss() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.dead && e.type === BOSS_TYPE) return e;
    }
    return null;
  }

  function spawnBossShockwave(e, ax, az) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x8fc0ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(bossWaveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -Math.PI * 0.6;
    group.add(mesh);
    group.rotation.y = Math.atan2(-az, ax);
    group.position.set(e.x, 0.5, e.z);
    group.scale.setScalar(2);
    scene.add(group);
    bossWaves.push({
      group: group,
      mat: mat,
      x: e.x,
      z: e.z,
      vx: ax * BOSS_SHOCK_SPEED,
      vz: az * BOSS_SHOCK_SPEED,
      life: 2.6,
    });
    tone("shockwave");
  }

  function updateBossWaves(dt) {
    for (let i = bossWaves.length - 1; i >= 0; i--) {
      const w = bossWaves[i];
      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.group.position.set(w.x, 0.5, w.z);
      w.life -= dt;
      let dead = w.life <= 0;
      if (
        !dead &&
        state === "playing" &&
        player.alive &&
        player.invuln <= 0
      ) {
        const dx = player.x - w.x;
        const dz = player.z - w.z;
        const rr = 5.2 + player.r;
        if (dx * dx + dz * dz < rr * rr) {
          if (playerShieldBlocks(w.x, w.z)) {
            // The shield rides the wave instead of breaking: it shoves the
            // player back until a wall or the arena edge stops them.
            startShieldRide(w.vx, w.vz);
            burst(player.x, 1.1, player.z, "#bfe9ff", 4, 12, 10);
            tone("shield");
          } else {
            player.stun = Math.max(player.stun || 0, BOSS_SHOCK_STUN);
            burst(player.x, 0.9, player.z, "#8fc0ff", 3, 10, 8);
            killPlayer();
          }
          dead = true;
        }
      }
      if (dead) {
        scene.remove(w.group);
        w.mat.dispose();
        bossWaves.splice(i, 1);
      }
    }
  }

  function startShieldRide(vx, vz) {
    const d = Math.hypot(vx, vz) || 1;
    playerShoveX = vx / d;
    playerShoveZ = vz / d;
    playerShoveActive = true;
    player.dashTime = 0;
    player.stun = 0;
  }

  // Stops the ride. Hitting a wall or the edge pins the player for 2 s, then
  // leaves them at 25% speed for 4 s.
  function endShieldRide(hitWall) {
    if (!playerShoveActive) return;
    playerShoveActive = false;
    if (!hitWall) return;
    player.stun = Math.max(player.stun || 0, BOSS_SHOCK_WALL_STUN);
    playerShockSlowT = 0;
    playerShockSlowDelay = BOSS_SHOCK_WALL_STUN;
    screenFlash = Math.max(screenFlash, 0.5);
    burst(player.x, 1.2, player.z, "#8fc0ff", 4, 10, 12);
    tone("hurt");
  }

  // The wave shoves the player along its own heading until something stops it.
  function updatePlayerShove(dt) {
    const step = BOSS_SHOCK_PUSH_SPEED * dt;
    const ox = player.x;
    const oz = player.z;
    moveCircle(player, playerShoveX * step, playerShoveZ * step, player.r);
    const nx = clamp(player.x, -HALF_W + player.r, HALF_W - player.r);
    const nz = clamp(player.z, -HALF_D + player.r, HALF_D - player.r);
    const edge = nx !== player.x || nz !== player.z;
    player.x = nx;
    player.z = nz;
    const prog = (player.x - ox) * playerShoveX + (player.z - oz) * playerShoveZ;
    if (edge || prog < step * 0.4) endShieldRide(true);
  }

  // After the pin ends the player stays at 25% speed for four seconds.
  function updatePlayerShockSlow(dt) {
    if (playerShockSlowDelay > 0) {
      playerShockSlowDelay = Math.max(0, playerShockSlowDelay - dt);
      if (playerShockSlowDelay <= 0) playerShockSlowT = BOSS_SHOCK_SLOW_TIME;
    }
    playerShockSlowT = Math.max(0, playerShockSlowT - dt);
  }

  function startBossLaser(e) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff4d4d,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(BOSS_RING_GEO, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(e.x, 6.6, e.z);
    scene.add(ring);
    bossLaser = {
      e: e,
      t: 0,
      ring: ring,
      ringMat: ringMat,
      firing: false,
      fireT: 0,
      touch: 0,
      shieldHit: false,
      beam: null,
      beamMat: null,
    };
    tone("cool");
  }

  function clearBossLaser() {
    const L = bossLaser;
    if (!L) return;
    if (L.ring) scene.remove(L.ring);
    if (L.ringMat) L.ringMat.dispose();
    if (L.beam) scene.remove(L.beam);
    if (L.beamMat) L.beamMat.dispose();
    bossLaser = null;
  }

  function bossBeamReach(e, ax, az) {
    const step = 0.35;
    for (let d = 0.7; d <= BOSS_LASER_MAX_REACH; d += step) {
      const x = e.x + ax * d;
      const z = e.z + az * d;
      if (
        x < -HALF_W + 0.3 ||
        x > HALF_W - 0.3 ||
        z < -HALF_D + 0.3 ||
        z > HALF_D - 0.3 ||
        circleWallHit(x, z, 0.25)
      ) {
        return d;
      }
    }
    return BOSS_LASER_MAX_REACH;
  }

  function updateBossLaser(dt) {
    if (!bossLaser) {
      bossRed = Math.max(0, bossRed - dt * 2.2);
      return;
    }
    const L = bossLaser;
    const e = L.e;
    if (e.dead) {
      clearBossLaser();
      return;
    }
    L.t += dt;
    if (!L.firing) {
      L.ring.position.set(e.x, 6.6, e.z);
      L.ring.rotation.z += dt * 3.2;
      if (graphicsLevel >= 2) {
        L.ringMat.opacity = 0.55 + 0.35 * Math.sin(L.t * 18);
        if (Math.random() < dt * 14) {
          burst(
            e.x + rand(-2.4, 2.4),
            rand(1.5, 6.0),
            e.z + rand(-2.4, 2.4),
            "#ff5a5a",
            0.8,
            2.8,
            1
          );
        }
      }
      if (L.t >= BOSS_LASER_WINDUP) {
        L.firing = true;
        L.fireT = BOSS_LASER_DURATION;
        scene.remove(L.ring);
        L.ringMat.dispose();
        L.ring = null;
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xff2626,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const beam = new THREE.Mesh(bossBeamGeo, beamMat);
        scene.add(beam);
        L.beam = beam;
        L.beamMat = beamMat;
        tone("explode");
      }
      return;
    }
    // The beam tracks the player and runs to the first wall.
    L.fireT -= dt;
    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    const ax = dx / dist;
    const az = dz / dist;
    const los = !segWallHit(e.x, e.z, player.x, player.z, 0.1);
    const reach = los ? Math.max(dist + 2, 6) : bossBeamReach(e, ax, az);
    L.beam.position.set(e.x + ax * reach * 0.5, 2.2, e.z + az * reach * 0.5);
    L.beam.scale.set(1, reach, 1);
    L.beam.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(ax, 0, az)
    );
    if (graphicsLevel >= 3) {
      L.beamMat.opacity = 0.8 + 0.15 * Math.sin(time * 30);
    }
    // Sparks where the beam lands, and a thin trail along its length.
    if (graphicsLevel >= 2) {
      L.sparkT = (L.sparkT || 0) - dt;
      if (L.sparkT <= 0) {
        L.sparkT = 0.05;
        const endX = e.x + ax * reach;
        const endZ = e.z + az * reach;
        burst(endX, 2.2, endZ, "#ff2626", 1.4, 4.5, 2);
        burst(
          e.x + ax * reach * 0.55,
          2.2,
          e.z + az * reach * 0.55,
          "#ff2626",
          0.6,
          2.2,
          1
        );
      }
    }
    if (
      los &&
      state === "playing" &&
      player.alive &&
      player.invuln <= 0 &&
      !playerShieldBlocks(e.x, e.z)
    ) {
      L.touch += dt;
      bossRed = Math.min(1, L.touch / BOSS_LASER_KILL_TIME);
      if (L.touch >= BOSS_LASER_KILL_TIME) {
        burst(player.x, 1, player.z, "#ff5a5a", 4, 12, 14);
        killPlayer();
      }
    } else {
      L.touch = 0;
      if (los && playerShieldBlocks(e.x, e.z) && !L.shieldHit) {
        L.shieldHit = true;
        shieldOnHit();
      }
      bossRed = Math.max(0, bossRed - dt * 2.2);
    }
    if (L.fireT <= 0) clearBossLaser();
  }

  function applyBossScreenFx() {
    const blur = bossRed > 0.3 ? Math.min(6, (bossRed - 0.3) * 9) : 0;
    if (Math.abs(blur - bossBlurShown) < 0.05) return;
    bossBlurShown = blur;
    view.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "";
  }

  function bossSummon(e) {
    const pool = [
      "breaker",
      "splitter",
      "splitter",
      "runner",
      "runner",
      "grunt",
      "brute",
    ];
    for (let i = 0; i < 2; i++) {
      const type = pool[(Math.random() * pool.length) | 0];
      const a = Math.random() * TAU;
      const rad = rand(3.0, 5.5);
      markers.push({
        x: clamp(e.x + Math.cos(a) * rad, -HALF_W + 1.5, HALF_W - 1.5),
        z: clamp(e.z + Math.sin(a) * rad, -HALF_D + 1.5, HALF_D - 1.5),
        type: type,
        timer: 0.45 + i * 0.35,
        area: areaIndex,
      });
    }
    burst(e.x, 2, e.z, "#7fb4ff", 3, 9, 12);
    tone("summon");
  }

  const WL_JUMP_WIND = 1;
  const WL_JUMP_AIR = 0.5;
  const WL_DOOM_WIND = 5;
  const WL_DOOM_DMG = 20;
  const WL_STUN = 5;

  function updateWarlord(e, dt) {
    // Stunned: no actions, no weak spot.
    if (e.stunT > 0) {
      e.stunT -= dt;
      return;
    }
    if (e.stunStarT == null) e.stunStarT = 0;
    e.stunStarT += dt;

    // Final Shout: once, at 20% HP it heals to 40% and unlocks Dire Breath.
    if (!e.finalShout && e.hp > 0 && e.hp <= e.maxHp * 0.2) {
      e.finalShout = true;
      e.hp = e.maxHp * 0.4;
      e.direUnlocked = true;
      e.direCd = 5;
      banner = { text: "FINAL SHOUT", timer: 2, color: "#ff8a3a" };
      burst(e.x, 2, e.z, "#ff8a3a", 10, 22, 24);
      tone("explode");
    }

    // Dire Breath: 45 degree cone of fire, 125% of the flamethrower's reach.
    if (e.direT > 0) {
      e.direT -= dt;
      const bx = player.x - e.x;
      const bz = player.z - e.z;
      const dist = Math.hypot(bx, bz) || 1;
      const angTo = Math.atan2(bz, bx);
      e.direAng = angTo;
      e.direFx = (e.direFx || 0) - dt;
      if (e.direFx <= 0) {
        e.direFx = 0.08;
        const rr = Math.random() * WEAPONS.flame.range * 1.25;
        const fa = e.direAim != null ? e.direAim : angTo;
        burst(
          e.x + Math.cos(fa) * rr,
          1,
          e.z + Math.sin(fa) * rr,
          Math.random() < 0.5 ? "#ff8a3a" : "#ffd95e",
          2,
          9,
          6
        );
      }
      const aim = e.direAim != null ? e.direAim : angTo;
      let dAng = angTo - aim;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const inCone =
        dist <= WEAPONS.flame.range * 1.25 && Math.abs(dAng) <= Math.PI / 8;
      if (inCone) {
        direRed = Math.min(1, direRed + dt / 2);
        if (direRed >= 1 && player.invuln <= 0) killPlayer();
      } else {
        direRed = Math.max(0, direRed - dt * 1.2);
      }
      if (e.direT <= 0) {
        e.direCd = 8;
        direRed = 0;
      }
      return;
    }
    if (e.direUnlocked) {
      if (e.direCd == null) e.direCd = 6;
      e.direCd -= dt;
      if (e.direCd <= 0) {
        e.direT = 3;
        e.direAim = Math.atan2(player.z - e.z, player.x - e.x);
        e.direCd = 99;
        tone("flame");
      }
    } else {
      direRed = Math.max(0, direRed - dt * 1.2);
    }

    // Doom windup: 50 damage in 5 seconds or the player takes 1 (lethal).
    if (e.doomT > 0) {
      e.doomT -= dt;
      if (e.doomT <= 0) {
        if (e.doomHp < WL_DOOM_DMG) {
          burst(player.x, 1, player.z, "#ff5a5a", 10, 22, 20);
          screenFlash = 1;
          killPlayer();
        } else {
          e.doomT = 0;
          e.doomHp = 0;
        }
      }
    } else {
      e.doomCd = (e.doomCd == null ? 10 : e.doomCd) - dt;
      if (e.doomCd <= 0) {
        e.doomCd = 14;
        e.doomT = WL_DOOM_WIND;
        e.doomHp = 0;
        banner = { text: "THE WARLORD MARKS YOU  ·  HIT IT", timer: 2.2, color: "#ff8a8a" };
        tone("explode");
      }
    }

    // Jump attack: wind up, mark the ground, leap, shockwave.
    if (e.wjPhase === 1) {
      e.wjT -= dt;
      if (e.wjMark) {
        const k = 1 + Math.sin(e.wjT * 14) * 0.04;
        e.wjMark.material.opacity = 0.35 + 0.25 * k;
        e.wjMark.scale.set(e.wjR * 2 * k, e.wjR * 2 * k, 1);
      }
      if (e.wjT <= 0) {
        e.wjPhase = 2;
        e.wjT = WL_JUMP_AIR;
      }
      return;
    }
    if (e.wjPhase === 2) {
      e.wjT -= dt;
      if (e.wjT <= 0) {
        const R = e.wjR;
        spawnShockwave(e.wjX, e.wjZ, R * 2, 0xff6b6b, 0.55);
        burst(e.wjX, 0.6, e.wjZ, "#ff8a8a", 8, 20, 18);
        if (e.wjMark) {
          scene.remove(e.wjMark);
          e.wjMark = null;
        }
        e.x = e.wjX;
        e.z = e.wjZ;
        e.mesh.position.set(e.x, 0, e.z);
        const dx = player.x - e.wjX;
        const dz = player.z - e.wjZ;
        if (dx * dx + dz * dz <= (R * 2) * (R * 2)) {
          applySlow(player, 3, 0.8);
        }
        e.wjPhase = 0;
        e.wjCd = 5;
        tone("explode");
      }
      return;
    }
    e.wjCd = (e.wjCd || 0) - dt;
    if (e.wjCd <= 0) {
      e.wjCd = 6;
      e.wjPhase = 1;
      e.wjT = WL_JUMP_WIND;
      e.wjR = 9;
      e.wjX = player.x;
      e.wjZ = player.z;
      // Red ring showing exactly where the leap will land.
      if (e.wjMark) scene.remove(e.wjMark);
      const mark = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1, 40),
        new THREE.MeshBasicMaterial({
          color: 0xff2a2a,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(e.wjX, 0.08, e.wjZ);
      mark.scale.set(e.wjR * 2, e.wjR * 2, 1);
      scene.add(mark);
      e.wjMark = mark;
      tone("cool");
    }
  }

  function updateBossAbilities(e, dt) {
    if (e.warlord) {
      updateWarlord(e, dt);
      return;
    }
    if (!e.bossEnraged && e.hp <= e.maxHp * BOSS_RUSH_FRACTION) {
      e.bossEnraged = true;
      e.dashPhase = 0;
      e.mesh.rotation.x = 0;
      e.speed = BOSS_RUSH_SPEED;
      e.bossAtk = Infinity;
      clearBossLaser();
      banner = { text: "THE SENTINEL ENRAGES", timer: 1.8, color: "#ff6b7d" };
      burst(e.x, 2.4, e.z, "#ff5a5a", 5, 16, 26);
      tone("explode");
    }
    // The core only opens up while the Sentinel is attacking (dash or laser).
    const guarded = !bossCoreExposed(e);
    if (guarded !== e.bossGuarded) {
      e.bossGuarded = guarded;
      e.weakMesh.material = guarded ? weakMatShielded : weakMat;
    }

    if (e.bossEnraged) {
      e.bossFlashT += dt;
      const k = 0.5 + 0.5 * Math.sin(e.bossFlashT * 14);
      bossMat.emissive.setRGB(0.15 + 0.55 * k, 0.02, 0.02);
      return;
    }

    // Laser: the boss plants itself for the telegraph and the whole beam.
    if (bossLaser && bossLaser.e === e) {
      e.speed = 0;
      return;
    }

    if (e.dashPhase === 1) {
      e.speed = 0;
      e.dashT -= dt;
      e.mesh.rotation.x = -0.18;
      if (graphicsLevel >= 2 && Math.random() < dt * 20) {
        burst(
          e.x + rand(-1.6, 1.6),
          rand(0.5, 2.5),
          e.z + rand(-1.6, 1.6),
          "#8fc0ff",
          1.2,
          4,
          1
        );
      }
      if (e.dashT <= 0) {
        e.dashPhase = 2;
        e.dashT = BOSS_DASH_TIME;
        const dx = player.x - e.x;
        const dz = player.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        e.dashDx = dx / d;
        e.dashDz = dz / d;
        e.mesh.rotation.x = 0;
        tone("dash");
      }
      return;
    }

    if (e.dashPhase === 2) {
      e.speed = 0;
      e.dashT -= dt;
      const step = BOSS_DASH_SPEED * dt;
      const nx = e.x + e.dashDx * step;
      const nz = e.z + e.dashDz * step;
      if (circleWallHit(nx, nz, e.r * 0.7)) {
        e.dashPhase = 0;
        e.dashCd = BOSS_DASH_CD;
        burst(e.x, 1.4, e.z, "#8fc0ff", 3, 9, 8);
        tone("hurt");
        return;
      }
      e.x = clamp(nx, -HALF_W + e.r, HALF_W - e.r);
      e.z = clamp(nz, -HALF_D + e.r, HALF_D - e.r);
      e.mesh.position.set(e.x, 0, e.z);
      if (graphicsLevel >= 2) {
        burst(e.x, 1.2, e.z, "#8fc0ff", 1.5, 5, 1);
      }
      if (state === "playing" && player.alive && player.invuln <= 0) {
        const dx = player.x - e.x;
        const dz = player.z - e.z;
        const rr = e.r + player.r;
        if (dx * dx + dz * dz < rr * rr) {
          burst(player.x, 1, player.z, "#8fc0ff", 4, 12, 12);
          killPlayer();
        }
      }
      if (e.dashT <= 0) {
        e.dashPhase = 0;
        e.dashCd = BOSS_DASH_CD;
      }
      return;
    }

    e.dashCd = Math.max(0, (e.dashCd || 0) - dt);
    e.speed = BOSS_SPEED;
    const dist = Math.hypot(player.x - e.x, player.z - e.z);
    if (e.dashCd <= 0 && dist <= BOSS_DASH_RANGE * 0.5) {
      e.dashPhase = 1;
      e.dashT = BOSS_DASH_WINDUP;
      tone("cool");
      return;
    }

    e.bossAtk -= dt;
    if (e.bossAtk > 0) return;
    e.bossAtk = BOSS_ABILITY_GAP;
    e.bossCycle += 1;
    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const d = Math.hypot(dx, dz) || 1;
    const los = !segWallHit(e.x, e.z, player.x, player.z, 0.1);
    const pick = e.bossCycle % 3;
    if (pick === 0 && los) {
      startBossLaser(e);
      return;
    }
    if (pick === 2) {
      bossSummon(e);
      return;
    }
    // Too close to be fair: skip the wave and reposition instead.
    const SHOCK_MIN_DIST = 8;
    if (d < SHOCK_MIN_DIST) {
      e.bossAtk = 1.2;
      return;
    }
    spawnBossShockwave(e, dx / d, dz / d);
  }

  function bossExplosion(e) {
    screenFlash = 1;
    banner = { text: "SENTINEL DESTROYED", timer: 2.0, color: "#7fb4ff" };
    spawnShockwave(e.x, e.z, 34, 0x7fb4ff, 0.7);
    spawnShockwave(e.x, e.z, 22, 0xffffff, 0.55);
    for (let i = 0; i < 7; i++) {
      burst(
        e.x + rand(-2.2, 2.2),
        rand(0.8, 4.0),
        e.z + rand(-2.2, 2.2),
        i % 2 ? "#7fb4ff" : "#ffd95e",
        4,
        15,
        10
      );
    }
    const drops = 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < drops; i++) {
      spawnShardPickup(e.x + rand(-2.2, 2.2), e.z + rand(-2.2, 2.2));
    }
    clearBossLaser();
    bossRed = 0;
    tone("explode");
  }

  function explodeGrenade(g) {    if (g.dead) return;
    // A grenade is loud: it wakes everything nearby and sharpens their hearing.
    noiseT = NOISE_TIME;
    noiseMul = 2.5;
    for (let gi = 0; gi < enemies.length; gi++) {
      const ge = enemies[gi];
      if (ge.dead || !ge.dormant) continue;
      const gdx = ge.x - g.x;
      const gdz = ge.z - g.z;
      if (gdx * gdx + gdz * gdz <= 34 * 34) {
        ge.dormant = false;
        ge.aggroT = Math.max(ge.aggroT || 0, 5);
      }
    }
    g.dead = true;
    const x = g.x;
    const z = g.z;
    const radius = g.radius;
    const damage = g.damage;
    spawnShockwave(x, z, radius);
    burst(x, BULLET_Y, z, "#ffb24a", 4, 12, 16);
    burst(x, BULLET_Y, z, "#ffe873", 3, 10, 8);
    tone("explode");

    if (mode === "pvp") {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - x;
        const dz = r.z - z;
        if (dx * dx + dz * dz > radius * radius) continue;
        if (segWallHit(x, z, r.x, r.z, 0)) continue;
        sendPvpHit(id, false, damage);
      }
      return;
    }

    const coopClient = mode === "coop" && onlineRole === "client";
    for (let k = 0; k < enemies.length; k++) {
      const e = enemies[k];
      if (e.dead) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      if (dx * dx + dz * dz > radius * radius) continue;
      if (segWallHit(x, z, e.x, e.z, 0)) continue;
      if (flameBlockedByShield(x, z, e.x, e.z, e)) continue;
      const shield =
        hasDirShield(e) &&
        e.shieldHp > 0 &&
        shieldFacesPoint(e, x, z);
      if (coopClient) {
        sendCoopEnemyHit(
          e,
          false,
          damage,
          null,
          false,
          shield,
          "fire"
        );
        burst(e.x, BULLET_Y, e.z, "#ffb24a", 2, 6, 3);
      } else if (shield) {
        damageShield(e, damage, "fire");
        burst(e.x, BULLET_Y, e.z, "#a9e8ff", 2, 6, 3);
      } else {
        const applied = damageEnemyBody(e, damage, "fire");
        if (applied > 0) {
          burst(e.x, BULLET_Y, e.z, "#ffb24a", 2, 6, 3);
        } else if (applied === -2) {
          burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 3);
        }
      }
    }
  }

  function updateGrenades(dt) {
    if (state !== "playing" || grenades.length === 0) return;
    for (let i = 0; i < grenades.length; i++) {
      const g = grenades[i];
      if (g.dead) continue;
      g.px = g.x;
      g.pz = g.z;
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      g.mesh.position.set(g.x, BULLET_Y, g.z);
      g.fuse -= dt;
      if (g.fuse <= 0 && g.landX !== undefined) {
        g.x = g.landX;
        g.z = g.landZ;
        g.mesh.position.set(g.x, BULLET_Y, g.z);
      }

      let boom = g.fuse <= 0;
      if (
        g.x < -HALF_W + g.r ||
        g.x > HALF_W - g.r ||
        g.z < -HALF_D + g.r ||
        g.z > HALF_D - g.r
      ) {
        boom = true;
      }
      if (!boom && segWallHit(g.px, g.pz, g.x, g.z, g.r)) boom = true;

      if (!boom) {
        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          const rr = e.r + g.r;
          const dx = e.x - g.x;
          const dz = e.z - g.z;
          if (dx * dx + dz * dz < rr * rr) {
            boom = true;
            break;
          }
        }
      }

      if (!boom && mode === "pvp") {
        for (const id in onlineRemote) {
          const r = onlineRemote[id];
          if (!r || r.alive === false) continue;
          const rr = PVP_BODY_R + g.r;
          const dx = r.x - g.x;
          const dz = r.z - g.z;
          if (dx * dx + dz * dz < rr * rr) {
            boom = true;
            break;
          }
        }
      }

      if (boom) explodeGrenade(g);
    }

    let j = 0;
    for (let i = 0; i < grenades.length; i++) {
      const g = grenades[i];
      if (g.dead) gPool.give(g.mesh);
      else grenades[j++] = g;
    }
    grenades.length = j;
  }

  function callAirstrike(cx, cz) {
    const range = WEAPONS.sword.range;
    for (let i = 0; i < 5; i++) {
      const ang = Math.random() * TAU;
      const rad = Math.pow(Math.random(), 1.5) * range;
      bombs.push({
        x: clamp(cx + Math.cos(ang) * rad, -HALF_W + 1, HALF_W - 1),
        z: clamp(cz + Math.sin(ang) * rad, -HALF_D + 1, HALF_D - 1),
        fuse: rand(0.7, 1.1),
        radius: WEAPONS.grenade.grenadeRadius || 3.3,
        hostile: true,
        dead: false,
      });
    }
    tone("airstrike");
  }

  function callPlayerAirstrike(cx, cz) {
    const radius = 4.8;
    const scatter = 6.4;
    const count = AIRSTRIKE_BOMBS;
    let lastFuse = 0;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * TAU;
      const rad = Math.pow(Math.random(), 1.9) * scatter;
      const fuse = rand(1.3, 2.0);
      if (fuse > lastFuse) lastFuse = fuse;
      bombs.push({
        x: clamp(cx + Math.cos(ang) * rad, -HALF_W + 1, HALF_W - 1),
        z: clamp(cz + Math.sin(ang) * rad, -HALF_D + 1, HALF_D - 1),
        fuse: fuse,
        radius: radius,
        damage: 1,
        hostile: false,
        dead: false,
      });
    }
    // One marker for the whole strike instead of one per bomb.
    strikeMark = { x: cx, z: cz, t: lastFuse, total: lastFuse, radius: radius };
    spawnPlaneShadow(cx, cz);
    tone("airstrike");
  }

  function explodeBomb(b) {
    const hostile = !!b.hostile;
    spawnShockwave(
      b.x,
      b.z,
      b.radius,
      hostile ? 0xff6b3a : 0xffb24a,
      0.5
    );
    burst(b.x, BULLET_Y, b.z, "#ff8a3a", 4, 12, 14);
    burst(b.x, BULLET_Y, b.z, "#ffe873", 3, 9, 8);
    tone("explode");
    if (hostile) {
      if (state === "playing" && player.alive && player.invuln <= 0) {
        const dx = b.x - player.x;
        const dz = b.z - player.z;
        const rr = b.radius + player.r;
        if (dx * dx + dz * dz <= rr * rr) {
          player.stun = Math.min(5, (player.stun || 0) + 0.2);
          burst(player.x, 1, player.z, "#ffd95e", 2, 6, 6);
          tone("hurt");
        }
      }
      for (let k = 0; k < minions.length; k++) {
        const mm = minions[k];
        if (mm.dead) continue;
        const dx = mm.x - b.x;
        const dz = mm.z - b.z;
        const rr = b.radius + mm.r;
        if (dx * dx + dz * dz <= rr * rr) damageMinion(mm, 10);
      }
      return;
    }
    if (mode === "pvp") {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - b.x;
        const dz = r.z - b.z;
        if (dx * dx + dz * dz > b.radius * b.radius) continue;
        sendPvpHit(id, false, b.damage);
      }
      return;
    }
    const coopClient = mode === "coop" && onlineRole === "client";
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - b.x;
      const dz = e.z - b.z;
      if (dx * dx + dz * dz > b.radius * b.radius) continue;
      const shield =
        hasDirShield(e) &&
        e.shieldHp > 0 &&
        shieldFacesPoint(e, b.x, b.z);
      if (coopClient) {
        sendCoopEnemyHit(
          e,
          false,
          b.damage,
          null,
          false,
          shield,
          "fire"
        );
      } else if (shield) {
        damageShield(e, b.damage, "fire");
      } else {
        const applied = damageEnemyBody(e, b.damage, "fire");
        if (applied > 0) {
          burst(e.x, BULLET_Y, e.z, "#ffb24a", 2, 6, 3);
        } else if (applied === -2) {
          burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 3);
        }
      }
    }
    if (b.napalm) {
      igniteGround(
        b.x,
        b.z,
        NAPALM_FIRE_R,
        NAPALM_FIRE_LIFE,
        NAPALM_TICK_DMG,
        NAPALM_BURN
      );
    }
  }

  function updateBombs(dt) {
    if (state !== "playing") {
      strikeMark = null;
      return;
    }
    if (strikeMark) {
      strikeMark.t -= dt;
      if (strikeMark.t <= 0) strikeMark = null;
    }
    if (bombs.length === 0) return;
    for (let i = 0; i < bombs.length; i++) {
      const b = bombs[i];
      if (b.dead) continue;
      b.fuse -= dt;
      if (b.fuse <= 0) {
        explodeBomb(b);
        b.dead = true;
      }
    }
    let j = 0;
    for (let i = 0; i < bombs.length; i++) {
      if (!bombs[i].dead) bombs[j++] = bombs[i];
    }
    bombs.length = j;
  }

  // ---------------------------------------------------------------------------
  // Molotov: a thrown flask that shatters into a burning pool.
  // Fire ignores held shields (bulwark, shield, warden) because it burns on the
  // ground, but shield HEALTH (armoured, elitelead) still absorbs it.
  // ---------------------------------------------------------------------------

  const molotovGeo = new THREE.SphereGeometry(0.26, 6, 4);
  const molotovMat = new THREE.MeshBasicMaterial({ color: 0xffb24a });
  const fireGeo = new THREE.CircleGeometry(1, 24);

  // Burning pools are a graphics-tier presentation: level 1 is the plain dark
  // scorch patch with no particles at all, level 2 adds a few sparks, level 3
  // keeps the full glowing pool. Gameplay is identical at every tier.
  function fireFxTier() {
    return graphicsLevel >= 3 ? 3 : graphicsLevel >= 2 ? 2 : 1;
  }

  const molotovs = [];
  const fires = [];

  function throwMolotov(targetX, targetZ) {
    const tx = clamp(targetX, -HALF_W + 0.6, HALF_W - 0.6);
    const tz = clamp(targetZ, -HALF_D + 0.6, HALF_D - 0.6);
    const ox = player.x + player.aimX * (player.r + 0.35);
    const oz = player.z + player.aimZ * (player.r + 0.35);
    const dx = tx - ox;
    const dz = tz - oz;
    const dist = Math.hypot(dx, dz);
    const ux = dist > 0.001 ? dx / dist : player.aimX;
    const uz = dist > 0.001 ? dz / dist : player.aimZ;
    const mesh = new THREE.Mesh(molotovGeo, molotovMat);
    mesh.position.set(ox, 0.5, oz);
    scene.add(mesh);
    molotovs.push({
      x: ox,
      z: oz,
      px: ox,
      pz: oz,
      vx: ux * MOLOTOV_SPEED,
      vz: uz * MOLOTOV_SPEED,
      r: 0.26,
      fuse: Math.max(0.05, dist / MOLOTOV_SPEED),
      landX: tx,
      landZ: tz,
      trailT: 0,
      mesh: mesh,
      dead: false,
    });
    tone("grenade");
  }


  function tryNapalm() {
    if (selectedAbility !== "napalm" || player.stun > 0 || !player.alive) {
      return;
    }
    if (napalmCd > 0) return;
    napalmCd = NAPALM_CD;
    callPlayerNapalm(aimPoint.x, aimPoint.z);
  }

  function callPlayerNapalm(cx, cz) {
    let lastFuse = 0;
    const spots = [];
    for (let i = 0; i < NAPALM_BOMBS; i++) {
      // Rejection-sample a landing point that keeps clear of the bombs already
      // placed; if the strike is too cramped, take the roomiest candidate.
      let pickX = cx;
      let pickZ = cz;
      let pickGap = -1;
      for (let attempt = 0; attempt < 24; attempt++) {
        const ang = Math.random() * TAU;
        const rad = Math.pow(Math.random(), 0.9) * NAPALM_SCATTER;
        const x = clamp(cx + Math.cos(ang) * rad, -HALF_W + 1, HALF_W - 1);
        const z = clamp(cz + Math.sin(ang) * rad, -HALF_D + 1, HALF_D - 1);
        let gap = Infinity;
        for (let k = 0; k < spots.length; k++) {
          const d = Math.hypot(x - spots[k].x, z - spots[k].z);
          if (d < gap) gap = d;
        }
        if (gap > pickGap) {
          pickGap = gap;
          pickX = x;
          pickZ = z;
        }
        if (gap >= NAPALM_MIN_GAP) break;
      }
      spots.push({ x: pickX, z: pickZ });
      const fuse = rand(1.1, 1.5);
      if (fuse > lastFuse) lastFuse = fuse;
      bombs.push({
        x: pickX,
        z: pickZ,
        fuse: fuse,
        radius: NAPALM_BLAST,
        damage: NAPALM_DMG,
        napalm: true,
        hostile: false,
        dead: false,
      });
    }
    strikeMark = {
      x: cx,
      z: cz,
      t: lastFuse,
      total: lastFuse,
      radius: NAPALM_SCATTER,
    };
    spawnPlaneShadow(cx, cz);
    tone("airstrike");
  }

  function tryMolotov() {
    if (selectedAbility !== "molotov" || player.stun > 0 || !player.alive) {
      return;
    }
    if (molotovCd > 0) return;
    molotovCd = MOLOTOV_CD;
    throwMolotov(aimPoint.x, aimPoint.z);
  }

  function igniteGround(x, z, radius, life, tickDmg, burnDur) {
    const rad = radius || MOLOTOV_RADIUS;
    const dur = life || MOLOTOV_LIFE;
    const tier = fireFxTier();
    const glowing = tier >= 2;
    const mat = new THREE.MeshBasicMaterial({
      color: glowing ? 0xff7a2a : 0xb4531f,
      transparent: true,
      opacity: glowing ? 0.5 : 0.24,
      blending: glowing ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(fireGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.03, z);
    mesh.scale.setScalar(rad);
    scene.add(mesh);
    fires.push({
      x: x,
      z: z,
      radius: rad,
      t: dur,
      life: dur,
      dmg: tickDmg || MOLOTOV_DMG,
      burnDur: burnDur || MOLOTOV_BURN,
      tickT: 0,
      fx: tier,
      baseOpacity: glowing ? 0.5 : 0.24,
      mesh: mesh,
      mat: mat,
      dead: false,
    });
    if (tier >= 3) {
      burst(x, 0.4, z, "#ff8a3a", 4, 10, 12);
      burst(x, 0.4, z, "#ffd95e", 3, 8, 8);
    } else if (tier === 2) {
      burst(x, 0.35, z, "#ff8a3a", 2, 5, 3);
    }
    tone("explode");
  }

  function shatterMolotov(m) {
    if (m.dead) return;
    m.dead = true;
    scene.remove(m.mesh);
    igniteGround(m.x, m.z);
  }

  function clearMolotovs() {
    for (let i = 0; i < molotovs.length; i++) scene.remove(molotovs[i].mesh);
    molotovs.length = 0;
    for (let i = 0; i < fires.length; i++) {
      scene.remove(fires[i].mesh);
      fires[i].mat.dispose();
    }
    fires.length = 0;
  }

  function updateMolotovs(dt) {
    if (state !== "playing") {
      clearMolotovs();
      return;
    }
    for (let i = 0; i < molotovs.length; i++) {
      const m = molotovs[i];
      if (m.dead) continue;
      m.px = m.x;
      m.pz = m.z;
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.mesh.position.set(m.x, 0.5, m.z);
      m.fuse -= dt;
      m.trailT -= dt;
      if (m.trailT <= 0) {
        m.trailT = 0.05;
        burst(m.x, 0.5, m.z, "#ff9a3a", 1.4, 4, 2);
      }

      let shatter = false;
      if (m.fuse <= 0) {
        // Land exactly where the cursor was, rather than wherever this frame
        // happened to reach.
        m.x = m.landX;
        m.z = m.landZ;
        m.mesh.position.set(m.x, 0.5, m.z);
        shatter = true;
      }
      if (
        !shatter &&
        (m.x < -HALF_W + m.r ||
          m.x > HALF_W - m.r ||
          m.z < -HALF_D + m.r ||
          m.z > HALF_D - m.r)
      ) {
        shatter = true;
      }
      if (!shatter && segWallHit(m.px, m.pz, m.x, m.z, m.r)) shatter = true;
      if (!shatter) {
        // Break early on the first enemy it touches.
        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          const rr = e.r + m.r;
          const ex = e.x - m.x;
          const ez = e.z - m.z;
          if (ex * ex + ez * ez < rr * rr) {
            shatter = true;
            break;
          }
        }
      }
      if (shatter) shatterMolotov(m);
    }
    let j = 0;
    for (let i = 0; i < molotovs.length; i++) {
      if (!molotovs[i].dead) molotovs[j++] = molotovs[i];
    }
    molotovs.length = j;
  }

  function updateFires(dt) {
    if (state !== "playing") {
      clearMolotovs();
      return;
    }
    const coopClient = mode === "coop" && onlineRole === "client";
    for (let i = 0; i < fires.length; i++) {
      const f = fires[i];
      if (f.dead) continue;
      f.t -= dt;
      if (f.t <= 0) {
        f.dead = true;
        scene.remove(f.mesh);
        f.mat.dispose();
        continue;
      }
      f.tickT -= dt;
      if (f.tickT <= 0) {
        f.tickT += MOLOTOV_TICK;
        if (f.fx >= 3) {
          burst(
            f.x + rand(-f.radius * 0.6, f.radius * 0.6),
            0.3,
            f.z + rand(-f.radius * 0.6, f.radius * 0.6),
            "#ff7a2a",
            1.3,
            4,
            2
          );
        } else if (f.fx === 2) {
          burst(
            f.x + rand(-f.radius * 0.6, f.radius * 0.6),
            0.3,
            f.z + rand(-f.radius * 0.6, f.radius * 0.6),
            "#ff7a2a",
            0.9,
            2.6,
            1
          );
        }
        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          const dx = e.x - f.x;
          const dz = e.z - f.z;
          const rr = f.radius + e.r * 0.5;
          if (dx * dx + dz * dz > rr * rr) continue;
          if (coopClient) {
            sendCoopEnemyHit(e, false, f.dmg, null, false, false, "fire");
          } else {
            damageEnemyBody(e, f.dmg, "fire");
          }
          applyBurn(e, f.burnDur);
        }
      }
      const lifeFrac = clamp(f.t / f.life, 0, 1);
      const flicker = f.fx >= 3 ? 0.85 + 0.15 * Math.sin(time * 12) : 1;
      f.mat.opacity = f.baseOpacity * (0.55 + 0.45 * lifeFrac) * flicker;
    }
    let j = 0;
    for (let i = 0; i < fires.length; i++) {
      if (!fires[i].dead) fires[j++] = fires[i];
    }
    fires.length = j;
  }

  function laserCandidates(ax, az, range, usePvp, pierceShield) {
    const maxX = player.x + ax * range;
    const maxZ = player.z + az * range;
    const list = [];
    if (usePvp) {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        if (segWallHit(player.x, player.z, r.x, r.z, 0.05)) continue;
        const dx = r.x - player.x;
        const dz = r.z - player.z;
        const bodyT = dx * ax + dz * az;
        const bodyP = Math.abs(dx * az - dz * ax);
        const wx = r.x + Math.cos(r.weakAngle || 0) * PVP_WEAK_ORBIT;
        const wz = r.z + Math.sin(r.weakAngle || 0) * PVP_WEAK_ORBIT;
        const wdx = wx - player.x;
        const wdz = wz - player.z;
        const weakT = wdx * ax + wdz * az;
        const weakP = Math.abs(wdx * az - wdz * ax);
        const weak = weakT > 0 && weakP <= PVP_WEAK_R + 0.08;
        const body = bodyT > 0 && bodyP <= PVP_BODY_R;
        if (!weak && !body) continue;
        list.push({
          id: id,
          r: r,
          t: Math.min(weak ? weakT : Infinity, body ? bodyT : Infinity),
          weak: weak,
          body: body,
        });
      }
      list.sort((a, b) => a.t - b.t);
      return { list: list, maxX: maxX, maxZ: maxZ };
    }
    const client = mode === "coop" && onlineRole === "client";
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      if (segWallHit(player.x, player.z, e.x, e.z, 0.05)) continue;
      if (flameBlockedByShield(player.x, player.z, e.x, e.z, e)) {
        continue;
      }
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const bodyT = dx * ax + dz * az;
      const bodyP = Math.abs(dx * az - dz * ax);
      const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
      const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
      const wdx = wx - player.x;
      const wdz = wz - player.z;
      const weakT = wdx * ax + wdz * az;
      const weakP = Math.abs(wdx * az - wdz * ax);
      const weak = weakSpotOpen(e) && weakT > 0 && weakP <= e.weakR + 0.08;
      const body = bodyT > 0 && bodyP <= e.r;
      if (
        !pierceShield &&
        hasDirShield(e) &&
        e.shieldHp > 0 &&
        shieldBlocksBullet(e, player.x, player.z, maxX, maxZ)
      ) {
        const c = shieldCenter(e);
        const t = (c.x - player.x) * ax + (c.z - player.z) * az;
        list.push({ e: e, t: t, shield: true, client: client });
        continue;
      }
      if (weak) {
        list.push({
          e: e,
          t: weakT,
          weak: true,
          body: body,
          client: client,
        });
        continue;
      }
      if (!body) continue;
      list.push({
        e: e,
        t: bodyT,
        weak: false,
        body: true,
        client: client,
      });
    }
    list.sort((a, b) => a.t - b.t);
    return { list: list, maxX: maxX, maxZ: maxZ };
  }

  function performLaser(w) {
    const range = w.range || 120;
    const ax = player.aimX;
    const az = player.aimZ;
    const pvp = mode === "pvp";
    const pierceShield = (w.pierce || 0) > 0;
    const data = laserCandidates(ax, az, range, pvp, pierceShield);
    hitBeam.x = data.maxX;
    hitBeam.z = data.maxZ;
    hitscanBeamT = 0.08;
    tone("laser");
    const maxHits = 1 + (w.pierce || 0);
    let hits = 0;
    let weakUsed = false;

    for (let i = 0; i < data.list.length; i++) {
      if (hits >= maxHits) break;
      const c = data.list[i];
      if (c.shield) {
        if (c.client) {
          sendCoopEnemyHit(c.e, false, w.damage, null, false, true, "laser");
        } else {
          damageShield(c.e, w.damage, "laser");
        }
        const sc = shieldCenter(c.e);
        burst(sc.x, 1.05, sc.z, "#ff9b9b", 2, 7, 5);
        hitBeam.x = player.x + ax * c.t;
        hitBeam.z = player.z + az * c.t;
        hits++;
        break;
      }
      if (c.r) {
        if (c.r.alive === false) continue;
        const weak = c.weak && !weakUsed;
        if (weak) {
          weakUsed = true;
          sendPvpHit(c.id, true, 0);
          burst(
            c.r.x + Math.cos(c.r.weakAngle || 0) * PVP_WEAK_ORBIT,
            BULLET_Y,
            c.r.z + Math.sin(c.r.weakAngle || 0) * PVP_WEAK_ORBIT,
            "#ffe873",
            2,
            7,
            5
          );
        } else if (c.body) {
          sendPvpHit(c.id, false, w.damage);
          burst(c.r.x, BULLET_Y, c.r.z, "#ffb0b0", 2, 6, 4);
        } else {
          continue;
        }
        hitBeam.x = player.x + ax * c.t;
        hitBeam.z = player.z + az * c.t;
        hits++;
        continue;
      }
      const e = c.e;
      if (e.dead) continue;
      const weak = c.weak && !weakUsed;
      if (weak) {
        weakUsed = true;
        if (c.client) {
          sendCoopEnemyHit(e, true, w.damage, null, false, false, "laser");
        } else {
          weakSpotHit(e, w.damage, "laser");
        }
        const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
        const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
        burst(wx, BULLET_Y, wz, "#ffe873", 2, 7, 5);
      } else if (c.body) {
        if (c.client) {
          sendCoopEnemyHit(e, false, w.damage, null, false, false, "laser");
          burst(e.x, BULLET_Y, e.z, "#ffb0b0", 2, 6, 4);
        } else {
          const applied = damageEnemyBody(e, w.damage, "laser");
          if (applied > 0) {
            burst(e.x, BULLET_Y, e.z, "#ffb0b0", 2, 6, 4);
            tone("body");
          } else if (applied === -2) {
            burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 4);
          }
        }
      } else {
        continue;
      }
      hitBeam.x = player.x + ax * c.t;
      hitBeam.z = player.z + az * c.t;
      hits++;
    }
  }

  function performHitscan() {
    const range = 120;
    const x1 = player.x;
    const z1 = player.z;
    const x2 = player.x + player.aimX * range;
    const z2 = player.z + player.aimZ * range;
    hitBeam.x = x2;
    hitBeam.z = z2;
    hitscanBeamT = 0.08;
    if (mode === "pvp") {
      pvpHitscanHitPlayers(x1, z1, x2, z2);
      tone("sniper");
      return;
    }
    if (mode === "coop" && onlineRole === "client") {
      coopHitscanHitEnemies(x1, z1, x2, z2);
      tone("sniper");
      return;
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) continue;
      if (flameBlockedByShield(x1, z1, e.x, e.z, e)) continue;
      const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
      const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
      const wr = e.weakR + 0.08;
      if (weakSpotOpen(e) && segDist2(x1, z1, x2, z2, wx, wz) < wr * wr) {
        weakSpotHit(e, activeWeapon.damage, "laser");
        continue;
      }
      if (segDist2(x1, z1, x2, z2, e.x, e.z) < e.r * e.r) {
        const applied = damageEnemyBody(e, activeWeapon.damage, "laser");
        if (applied > 0) {
          if (LOW_HP_TYPES.has(e.type)) {
            killEnemy(e);
          } else {
            e.sniperHits = (e.sniperHits || 0) + 1;
            if (e.sniperHits >= 2) {
              killEnemy(e);
            } else {
              burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
              tone("body");
            }
          }
        } else if (applied === -2) {
          burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 3);
        }
      }
    }
    tone("sniper");
  }

  function flameFalloff(d, range) {
    return 1.75 - 1.25 * clamp(d / range, 0, 1);
  }

  function spawnFlameFx(w) {
    const base = Math.atan2(player.aimZ, player.aimX);
    const cone = w.cone || Math.PI / 6;
    const rangeScale = (w.range || WEAPONS.flame.range) / WEAPONS.flame.range;
    for (let i = 0; i < 6; i++) {
      if (particles.length >= particleCap) break;
      const a = base + (Math.random() - 0.5) * cone * 0.95;
      const s = rand(16, 28) * rangeScale;
      const life = rand(0.3, 0.6);
      const roll = Math.random();
      const color =
        roll < 0.34 ? "#fff2a8" : roll < 0.7 ? "#ffb028" : "#ff5a1f";
      particles.push({
        x: player.x + Math.cos(a) * (player.r + 0.2 + Math.random() * 0.5),
        y: BULLET_Y + rand(-0.1, 0.25),
        z: player.z + Math.sin(a) * (player.r + 0.2 + Math.random() * 0.5),
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: rand(1.2, 3.2),
        life,
        max: life,
        size: rand(4, 11),
        color,
        flame: true,
        dead: false,
      });
    }
  }

  function performFlame(w) {
    const ax = player.aimX;
    const az = player.aimZ;
    const range = w.range;
    const cosHalf = Math.cos((w.cone || Math.PI / 6) / 2);
    const damage = w.damage;
    const coopClient = mode === "coop" && onlineRole === "client";
    tone("flame");
    spawnFlameFx(w);

    if (mode === "pvp") {
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (!r || r.alive === false) continue;
        const dx = r.x - player.x;
        const dz = r.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > range + PVP_BODY_R) continue;
        if ((dx * ax + dz * az) / d < cosHalf) continue;
        if (segWallHit(player.x, player.z, r.x, r.z, 0.1)) continue;
        sendPvpHit(id, false, damage * flameFalloff(d, range));
      }
      return;
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > range + e.r) continue;
      if ((dx * ax + dz * az) / d < cosHalf) continue;
      if (segWallHit(player.x, player.z, e.x, e.z, 0.1)) continue;
      const shield =
        hasDirShield(e) &&
        e.shieldHp > 0 &&
        shieldFacesPoint(e, player.x, player.z);
      if (!shield && flameBlockedByShield(player.x, player.z, e.x, e.z, e)) {
        continue;
      }
      const dmg = damage * flameFalloff(d, range);
      const slowDur = w.slow ? w.slowDur || 1 : 0;
      const burnDur = w.burnDur || 0;
      if (coopClient) {
        sendCoopEnemyHit(
          e,
          false,
          dmg,
          null,
          false,
          shield,
          "fire",
          slowDur,
          burnDur,
          0,
          w.slow
        );
      } else if (shield) {
        damageShield(e, dmg, "fire");
      } else {
        const applied = damageEnemyBody(e, dmg, "fire");
        if (applied > 0) {
          if (slowDur) applySlow(e, slowDur, w.slow);
          applyBurn(e, burnDur);
        }
      }
      burst(
        e.x,
        BULLET_Y,
        e.z,
        shield ? "#a9e8ff" : "#ff8a3a",
        2,
        6,
        2
      );
    }
  }

  function fireWeaponShot() {
    if (state !== "playing" || paused || player.overheated) return false;
    const ramp = rampageTime > 0;
    shoot();
    if (activeWeapon.cooldownBar) {
      player.heat = 0;
      player.overheated = false;
    } else {
      const cap = heatCapacity();
      const heatGain =
        activeWeapon.heatFrac != null
          ? activeWeapon.heatFrac * cap
          : activeWeapon.heat;
      const modHeat =
        activeWeapon.gatling && modsAbilityActive() ? 1.5 : 1;
      player.heat += heatGain * modHeat * (ramp ? RAMPAGE_HEAT_GAIN : 1);
      if (player.heat >= cap) {
        player.heat = cap;
        player.overheated = true;
        burstShots = 0;
        tone("overheat");
      }
    }
    if (!activeWeapon.melee && !activeWeapon.flame) {
      const heatAdd =
        activeWeapon.heat != null
          ? activeWeapon.heat
          : activeWeapon.heatFrac != null
          ? activeWeapon.heatFrac
          : 0.08;
      const kick = 0.5 + heatAdd * 4.5;
      gunRecoil = Math.min(2.4, gunRecoil + kick);
    }
    shotHold = 0.06;
    return true;
  }

  function fireOnce() {
    if (player.stun > 0) return false;
    if (state !== "playing" || paused || player.overheated || burstShots > 0) {
      return false;
    }
    if (apc && apc.landed && apc.mounted) return false;
    if (gunTurret && gunTurret.mounted) return false;
    if (activeWeapon.gatling && gatlingRev < 0.999) {
      // Still spinning up: hold fire.
      return false;
    }
    const chest = chestNear();
    if (chest) {
      openChest(chest);
      return false;
    }
    const ramp = rampageTime > 0;
    if (activeWeapon.burst) {
      if (player.cool > 0) return false;
      player.cool = activeWeapon.fireRate * (ramp ? 0.5 : 1);
      burstShots = activeWeapon.burst - 1;
      burstTimer = activeWeapon.burstDelay * (ramp ? 0.5 : 1);
      fireWeaponShot();
      return true;
    }
    if (activeWeapon.cooldownBar) {
      if (!(activeWeapon.fireRate > 0)) return false;
      const cap = cooldownCapacity();
      let slot = -1;
      if (player.cool <= 0) slot = 0;
      else if (cap > 1 && player.cool2 <= 0) slot = 1;
      if (slot < 0) return false;
      if (!fireWeaponShot()) return false;
      const t = cooldownReloadTime();
      if (slot === 0) player.cool = t;
      else player.cool2 = t;
      return true;
    }
    if (player.cool > 0) return false;
    if (!fireWeaponShot()) return false;
    player.cool = activeWeapon.fireRate * (ramp ? 0.5 : 1);
    return true;
  }

  function updateBurst(dt) {
    if (burstShots <= 0 || player.stun > 0) return;
    if (player.overheated) {
      burstShots = 0;
      return;
    }
    burstTimer -= dt;
    if (burstTimer <= 0) {
      if (fireWeaponShot()) {
        burstShots--;
        burstTimer =
          activeWeapon.burstDelay * (rampageTime > 0 ? 0.5 : 1);
      } else {
        burstShots = 0;
      }
    }
  }

  function burst(x, y, z, color, sMin, sMax, count) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= particleCap) return;
      const a = Math.random() * TAU;
      const s = rand(sMin, sMax);
      const life = rand(0.35, 0.7);
      particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: rand(1.5, 5),
        life,
        max: life,
        size: rand(2, 6),
        color,
        dead: false,
      });
    }
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    // 0.01% logbook drop; bosses never drop one.
    if (
      e.type !== BOSS_TYPE &&
      !e.warlord &&
      !hasLogbook(e.type) &&
      Math.random() < 0.0001
    ) {
      spawnLogbook(e.type, e.x, e.z);
    }
    if (!cardsActive) {
      addScore(1);
      kills++;
      totalKills++;
      if (selectedWeapon) {
        weaponKills[selectedWeapon] =
          (weaponKills[selectedWeapon] || 0) + 1;
      }
    }
    burst(e.x, 1, e.z, e.color, 3, 9, 9);
    burst(e.x, 1, e.z, "#ffe873", 2, 7, 4);
    if (e.type === "brute") {
      for (let k = 0; k < 2; k++) {
        markers.push({
          x: clamp(e.x + (k ? 0.9 : -0.9), -HALF_W + 1, HALF_W - 1),
          z: clamp(e.z + (k ? 0.6 : -0.6), -HALF_D + 1, HALF_D - 1),
          type: "runner",
          timer: 0.5,
          area: e.area,
        });
      }
    } else if (e.type === "splitter") {
      // dirt kicked up as the shell breaks apart
      burst(e.x, 0.45, e.z, "#6b4a2a", 2, 7, 10);
      burst(e.x, 0.45, e.z, "#8a6a44", 1.5, 5, 8);
      burst(e.x, 0.6, e.z, "#c9b79a", 1, 4, 6);
      markers.push({
        x: clamp(e.x, -HALF_W + 1, HALF_W - 1),
        z: clamp(e.z, -HALF_D + 1, HALF_D - 1),
        type: "grunt",
        timer: 0.5,
        area: e.area,
      });
    } else if (e.type === "breaker") {
      // confetti
      const confetti = [
        "#ff8fc4",
        "#ffe873",
        "#7be6ff",
        "#9fe8a8",
        "#c08bff",
      ];
      for (let c = 0; c < confetti.length; c++) {
        burst(e.x, 0.9, e.z, confetti[c], 2, 8, 8);
      }
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        markers.push({
          x: clamp(e.x + Math.cos(a) * 1.2, -HALF_W + 1, HALF_W - 1),
          z: clamp(e.z + Math.sin(a) * 1.2, -HALF_D + 1, HALF_D - 1),
          type: "splitter",
          timer: 0.5,
          area: e.area,
        });
      }
    } else if (e.type === BOSS_TYPE) {
      // Big finish: shockwave rings and a particle burst, no damage at all.
      bossExplosion(e);
      if (!level2) {
        level2Unlocked = true;
        try {
          localStorage.setItem("weakspot3d_l2", "1");
        } catch (err) {}
        if (mode === "waves" && !doorCutShown) startDoorCut();
      }
    }
    scene.remove(e.mesh);
    if (mode === "coop" && onlineRole === "host" && e.netId) {
      broadcastNet({
        t: "ekill",
        i: e.netId,
        x: e.x,
        z: e.z,
        type: e.type,
        score: e.score,
      });
    }
    tone("kill");
  }

  function bodyHit(b) {
    burst(b.x, BULLET_Y, b.z, "#cfe8ff", 2, 6, 3);
    tone("body");
  }

  function triggerSecondWind() {
    player.invuln = Math.max(player.invuln, 1.0);
    screenFlash = 1;
    banner = { text: "SECOND WIND", timer: 1.4, color: "#bfe9ff" };
    spawnShockwave(player.x, player.z, 30, 0xbfe9ff, 0.5);
    spawnShockwave(player.x, player.z, 52, 0x7be6ff, 0.65);
    spawnShockwave(player.x, player.z, 75, 0xffffff, 0.8);
    burst(player.x, 0.7, player.z, "#eaffff", 8, 24, 40);
    burst(player.x, 0.7, player.z, "#bfe9ff", 6, 18, 30);
    tone("shockwave");
    for (let i = 0; i < ebullets.length; i++) {
      const b = ebullets[i];
      if (b.dead) continue;
      b.dead = true;
      burst(b.x, BULLET_Y, b.z, "#bfe9ff", 2, 6, 3);
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      killEnemy(e);
    }
    markers.length = 0;
    bombs.length = 0;
    staffBeams.length = 0;
  }

  function killPlayer() {
    if (state !== "playing") return;
    if (sandboxMode && sandboxGod) return;
    if (cardsActive && player.cardHp > 1) {
      player.cardHp = 1;
      player.invuln = Math.max(player.invuln, 1.0);
      burst(player.x, 1, player.z, "#8fe6ff", 3, 9, 14);
      tone("shield");
      return;
    }
    if (selectedAbility === "secondwind" && player.secondWindHp > 1) {
      player.secondWindHp = 1;
      triggerSecondWind();
      return;
    }
    state = "dead";
    player.alive = false;
    playerShoveActive = false;
    playerShockSlowT = 0;
    playerShockSlowDelay = 0;
    playerGroup.visible = false;
    playerRing.visible = false;
    clearBossLaser();
    bossRed = 0;
    view.style.filter = "";
    bossBlurShown = -1;
    burst(player.x, 1, player.z, "#eaf7ff", 3, 12, 22);
    burst(player.x, 1, player.z, "#2b8cff", 2, 9, 8);
    addScore(0);
    persistBest();
    tone("hurt");
  }

  function fireEnemyBullet(e, ux, uz, speed, stun) {
    const m = ePool.take();
    if (!m) return;
    const sp = speed || 18 * e.speedScale;
    const x = e.x + ux * e.r;
    const z = e.z + uz * e.r;
    const vx = ux * sp;
    const vz = uz * sp;
    m.visible = true;
    m.position.set(x, BULLET_Y, z);
    ebullets.push({
      x,
      z,
      vx,
      vz,
      r: 0.36,
      stun: stun || 0,
      mesh: m,
      dead: false,
    });
    if (mode === "coop" && onlineRole === "host") {
      broadcastNet({
        t: "eshot",
        x: x,
        z: z,
        vx: vx,
        vz: vz,
        stun: stun || 0,
      });
    }
    tone("espit");
  }

  // ---------------------------------------------------------------------------
  // Enemy drift: kicked-up leaves and grass
  //
  // Moving enemies displace a little green debris: small quads (leaves and
  // blades) that drift, spin and fade out. One shared non-indexed quad soup
  // with per-vertex alpha, and deliberately faint so it reads as disturbed
  // ground rather than as a bright effect.
  // ---------------------------------------------------------------------------

  const DRIFT_MAX = 640;
  const DRIFT_VERTS = DRIFT_MAX * 6;
  const DRIFT_ALPHA = 0.3;
  const DRIFT_Y = 0.014;
  const DRIFT_SPAWN_INTERVAL = 0.055;
  const DRIFT_GREENS = ["#4f9c3c", "#5aa844", "#6fc04a", "#7ccb57", "#3f8a34"];
  const DRIFT_RGB = DRIFT_GREENS.map(function (hex) {
    return [
      parseInt(hex.slice(1, 3), 16) / 255,
      parseInt(hex.slice(3, 5), 16) / 255,
      parseInt(hex.slice(5, 7), 16) / 255,
    ];
  });
  const driftPos = new Float32Array(DRIFT_VERTS * 3);
  const driftCol = new Float32Array(DRIFT_VERTS * 4);
  const driftPosAttr = new THREE.BufferAttribute(driftPos, 3);
  const driftColAttr = new THREE.BufferAttribute(driftCol, 4);
  driftPosAttr.setUsage(THREE.DynamicDrawUsage);
  driftColAttr.setUsage(THREE.DynamicDrawUsage);
  const driftGeo = new THREE.BufferGeometry();
  driftGeo.setAttribute("position", driftPosAttr);
  driftGeo.setAttribute("color", driftColAttr);
  driftGeo.setDrawRange(0, 0);
  const driftMesh = new THREE.Mesh(
    driftGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  driftMesh.frustumCulled = false;
  scene.add(driftMesh);

  const drift = [];

  function spawnDrift(e, dx, dz) {
    if (drift.length >= DRIFT_MAX) return;
    const len = Math.hypot(dx, dz);
    const backX = len > 0.0001 ? -dx / len : 0;
    const backZ = len > 0.0001 ? -dz / len : 0;
    const perpX = -backZ;
    const perpZ = backX;
    const side = rand(-0.9, 0.9);
    drift.push({
      x: e.x + backX * e.r * 0.75 + perpX * side * 0.25,
      z: e.z + backZ * e.r * 0.75 + perpZ * side * 0.25,
      vx: backX * rand(0.8, 2.4) + perpX * side,
      vz: backZ * rand(0.8, 2.4) + perpZ * side,
      rot: Math.random() * TAU,
      rotV: rand(-2.4, 2.4),
      w: rand(0.07, 0.15),
      h: rand(0.13, 0.3),
      life: rand(0.6, 1.1),
      age: 0,
      rgb: DRIFT_RGB[(Math.random() * DRIFT_RGB.length) | 0],
    });
  }

  function clearDrift() {
    if (drift.length) drift.length = 0;
    if (driftGeo.drawRange.count) driftGeo.setDrawRange(0, 0);
  }

  function updateEnemyDrift(dt) {
    if (state !== "playing" || paused) {
      clearDrift();
      return;
    }

    // Emit only while an enemy is actually moving.
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.type === "ghost") continue;
      if (e.driftPX === undefined) {
        e.driftPX = e.x;
        e.driftPZ = e.z;
        e.driftT = 0;
      }
      const dx = e.x - e.driftPX;
      const dz = e.z - e.driftPZ;
      e.driftPX = e.x;
      e.driftPZ = e.z;
      const inv = 1 / Math.max(dt, 0.0001);
      const speed2 = (dx * dx + dz * dz) * inv * inv;
      if (speed2 > 0.3) {
        e.driftT -= dt;
        let guard = 0;
        while (e.driftT <= 0 && guard++ < 4) {
          spawnDrift(e, dx, dz);
          e.driftT += DRIFT_SPAWN_INTERVAL;
        }
      } else {
        e.driftT = 0;
      }
    }

    for (let i = drift.length - 1; i >= 0; i--) {
      const d = drift[i];
      d.age += dt;
      if (d.age >= d.life) {
        drift.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      const drag = 1 - Math.min(1, dt * 3.2);
      d.vx *= drag;
      d.vz *= drag;
      d.rot += d.rotV * dt;
    }

    let verts = 0;
    for (let i = 0; i < drift.length; i++) {
      if (verts + 6 > DRIFT_VERTS) break;
      const d = drift[i];
      const fade = 1 - d.age / d.life;
      const a = DRIFT_ALPHA * fade * fade;
      if (a <= 0.003) continue;
      const c = Math.cos(d.rot);
      const s = Math.sin(d.rot);
      const ax = c * d.w * 0.5;
      const az = s * d.w * 0.5;
      const bx = -s * d.h * 0.5;
      const bz = c * d.h * 0.5;
      const x1 = d.x + ax + bx;
      const z1 = d.z + az + bz;
      const x2 = d.x - ax + bx;
      const z2 = d.z - az + bz;
      const x3 = d.x - ax - bx;
      const z3 = d.z - az - bz;
      const x4 = d.x + ax - bx;
      const z4 = d.z + az - bz;
      const p = verts * 3;
      const q = verts * 4;
      // triangle 1: 1,2,3
      driftPos[p] = x1;
      driftPos[p + 1] = DRIFT_Y;
      driftPos[p + 2] = z1;
      driftPos[p + 3] = x2;
      driftPos[p + 4] = DRIFT_Y;
      driftPos[p + 5] = z2;
      driftPos[p + 6] = x3;
      driftPos[p + 7] = DRIFT_Y;
      driftPos[p + 8] = z3;
      // triangle 2: 1,3,4
      driftPos[p + 9] = x1;
      driftPos[p + 10] = DRIFT_Y;
      driftPos[p + 11] = z1;
      driftPos[p + 12] = x3;
      driftPos[p + 13] = DRIFT_Y;
      driftPos[p + 14] = z3;
      driftPos[p + 15] = x4;
      driftPos[p + 16] = DRIFT_Y;
      driftPos[p + 17] = z4;
      for (let k = 0; k < 6; k++) {
        driftCol[q + k * 4] = d.rgb[0];
        driftCol[q + k * 4 + 1] = d.rgb[1];
        driftCol[q + k * 4 + 2] = d.rgb[2];
        driftCol[q + k * 4 + 3] = a;
      }
      verts += 6;
    }

    driftGeo.setDrawRange(0, verts);
    driftPosAttr.needsUpdate = true;
    driftColAttr.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------
  // Airstrike flyover: the shadow of a plane crossing the strike point.
  // Part of the graphics 2/3 presentation, like the grass map.
  // ---------------------------------------------------------------------------

  const PLANE_SPEED = 58;
  const PLANE_DELAY = 1; // shows up a second after the ability is used
  const PLANE_LEAD = 28; // then reaches the strike point in ~0.5s
  const PLANE_TAIL = 62;
  const planeShadowMat = new THREE.MeshBasicMaterial({
    color: 0x04060a,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const planeShadow = new THREE.Group();
  {
    const fuselage = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.02, 4.4),
      planeShadowMat
    );
    planeShadow.add(fuselage);
    const wings = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.02, 0.92),
      planeShadowMat
    );
    wings.position.z = 0.25;
    planeShadow.add(wings);
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.02, 0.55),
      planeShadowMat
    );
    tail.position.z = -1.8;
    planeShadow.add(tail);
  }
  planeShadow.visible = false;
  scene.add(planeShadow);

  // A heavier transport shadow for the warden reinforcement drop: same shape,
  // nearly twice the size, always shown (it is a scripted beat, not an ability).
  const bigPlaneShadow = planeShadow.clone(true);
  const bigPlaneMat = planeShadowMat.clone();
  bigPlaneMat.opacity = 0.9;
  bigPlaneShadow.traverse((o) => {
    if (o.isMesh) o.material = bigPlaneMat;
  });
  bigPlaneShadow.scale.setScalar(2.2);
  bigPlaneShadow.visible = false;
  scene.add(bigPlaneShadow);

  let planeFlight = null;
  let planePending = null;

  function spawnPlaneShadow(cx, cz) {
    if (graphicsLevel < 2) return;
    planePending = { x: cx, z: cz, t: PLANE_DELAY };
  }

  function startPlaneFlight(cx, cz) {
    const ang = Math.random() * TAU;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    planeFlight = {
      x: cx - dx * PLANE_LEAD,
      z: cz - dz * PLANE_LEAD,
      dx: dx,
      dz: dz,
      age: 0,
      dur: (PLANE_LEAD + PLANE_TAIL) / PLANE_SPEED,
    };
    planeShadow.rotation.y = Math.atan2(dx, dz);
    planeShadow.position.set(planeFlight.x, 0.021, planeFlight.z);
    planeShadow.visible = true;
  }

  function updatePlaneShadow(dt) {
    if (state !== "playing" || paused || graphicsLevel < 2) {
      planePending = null;
      planeFlight = null;
      planeShadow.visible = false;
      return;
    }
    if (planePending) {
      planePending.t -= dt;
      if (planePending.t <= 0) {
        startPlaneFlight(planePending.x, planePending.z);
        planePending = null;
      }
    }
    if (!planeFlight) {
      if (planeShadow.visible) planeShadow.visible = false;
      return;
    }
    const f = planeFlight;
    f.age += dt;
    if (f.age >= f.dur) {
      planeFlight = null;
      planeShadow.visible = false;
      return;
    }
    f.x += f.dx * PLANE_SPEED * dt;
    f.z += f.dz * PLANE_SPEED * dt;
    planeShadow.position.set(f.x, 0.021, f.z);
    const t = f.age / f.dur;
    const fade = Math.min(1, t / 0.12, (1 - t) / 0.18);
    planeShadow.visible = fade > 0;
    planeShadowMat.opacity = 0.26 * Math.max(0, fade);
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------

  // A ghost is only drawn while it is revealed: close to the player, or briefly
  // after taking a hit. Its core is untargetable the whole time it is hidden.
  function updateGhostState(e, dt) {
    if (e.type !== "ghost") return;
    if (e.ghostRevealT > 0) {
      e.ghostRevealT = Math.max(0, e.ghostRevealT - dt);
    }
    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const near =
      dx * dx + dz * dz <= GHOST_REVEAL_RANGE * GHOST_REVEAL_RANGE;
    const vis = near || e.ghostRevealT > 0;
    if (vis !== e.ghostVisible) {
      e.ghostVisible = vis;
      e.mesh.visible = vis;
    }
  }

  function bossCoreExposed(e) {
    if (e.warlord) return !(e.stunT > 0);
    if (e.dashPhase > 0) return true;
    if (bossLaser && bossLaser.e === e) return true;
    return false;
  }

  function weakSpotOpen(e) {
    if (e.type === BOSS_TYPE && !bossCoreExposed(e)) return false;
    return e.type !== "ghost" || e.ghostVisible === true;
  }

  function sirenAlert(e) {
    const seenX = player.x;
    const seenZ = player.z;
    for (let i = 0; i < enemies.length; i++) {
      const o = enemies[i];
      if (o === e || o.dead || !o.dormant) continue;
      const dx = o.x - e.x;
      const dz = o.z - e.z;
      if (dx * dx + dz * dz <= 30 * 30) {
        o.dormant = false;
        o.alertX = seenX;
        o.alertZ = seenZ;
        o.alertT = 5;
      }
    }
    burst(e.x, 1.3, e.z, "#ffe08a", 4, 10, 8);
    tone("summon");
  }

  function updateEnemy(e, dt, tx, tz, targetId) {
    // Wardens under a parachute hang until they touch down.
    if (e.parachute) return;
    if (e.aggroT > 0) {
      e.aggroT -= dt;
      if (e.dormant) e.dormant = false;
    }
    if (e.dormant) {
      const ax = tx - e.x;
      const az = tz - e.z;
      const heard = noiseT > 0 ? noiseMul : 1;
      const range =
        (e.type === "siren" ? AGGRO_RANGE * 2 : AGGRO_RANGE) * heard;
      if (ax * ax + az * az > range * range) {
        wanderEnemy(e, dt);
        return;
      }
      // Walls block sight: nothing wakes up through a wall.
      if (segWallHit(e.x, e.z, tx, tz, 0.12)) {
        wanderEnemy(e, dt);
        return;
      }
      e.dormant = false;
      e.losLostT = 0;
      e.lastSeenX = tx;
      e.lastSeenZ = tz;
      if (e.type === "siren") sirenAlert(e);
    } else if (e.type !== BOSS_TYPE && !(e.aggroT > 0)) {
      const ax = tx - e.x;
      const az = tz - e.z;
      if (ax * ax + az * az > AGGRO_LEASH * AGGRO_LEASH) {
        // Out of range: give up at once.
        e.dormant = true;
        e.losLostT = 0;
        return;
      }
      if (segWallHit(e.x, e.z, tx, tz, 0.12)) {
        // Player ducked behind a wall: keep hunting the last seen spot for 10s.
        e.losLostT = (e.losLostT || 0) + dt;
        if (e.losLostT > 10) {
          e.dormant = true;
          e.losLostT = 0;
          return;
        }
        // Ghosts break off and flank the other way.
        if (e.type === "ghost") {
          e.strafe = (e.strafe || 0) > 0 ? -1 : 1;
          e.flankT = 6;
        }
        if (e.lastSeenX != null) {
          tx = e.lastSeenX;
          tz = e.lastSeenZ;
        }
      } else {
        e.losLostT = 0;
        e.lastSeenX = tx;
        e.lastSeenZ = tz;
      }
    }
    if (e.type === "siren") {
      e.pingT = (e.pingT == null ? 2.5 : e.pingT) - dt;
      if (e.pingT <= 0) {
        e.pingT = 2.5;
        sirenAlert(e);
      }
    }
    if (e.alertT > 0) {
      e.alertT -= dt;
      const adx = e.alertX - e.x;
      const adz = e.alertZ - e.z;
      if (adx * adx + adz * adz > 7) {
        tx = e.alertX;
        tz = e.alertZ;
      } else {
        e.alertT = 0;
      }
    }
    updateGhostState(e, dt);
    if (e.freezeT > 0) {
      e.freezeT = Math.max(0, e.freezeT - dt);
      if (e.freezeT <= 0) thawEnemy(e);
      return;
    }
    if (e.laserStunT > 0) {
      e.laserStunT = Math.max(0, e.laserStunT - dt);
      return;
    }
    if (e.type === BOSS_TYPE) updateBossAbilities(e, dt);
    e.t += dt;
    e.weakAngle += e.weakSpd * dt;

    const dx = tx - e.x;
    const dz = tz - e.z;
    const d = Math.hypot(dx, dz) || 1;
    const nx = dx / d;
    const nz = dz / d;

    if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - dt);
    if (e.chillNoHitT > 0) {
      e.chillNoHitT = Math.max(0, e.chillNoHitT - dt);
    } else if (e.chill > 0) {
      e.chill = Math.max(0, e.chill - CHILL_DECAY * dt);
    }
    const slowMul =
      e.slowT > 0 ? clamp(e.slowMul != null ? e.slowMul : 0.85, 0, 1) : 1;
    let spd = e.speed * slowMul * (1 - clamp(e.chill || 0, 0, 1));
    if (e.type === "warden" && !(e.shieldHp > 0)) spd += 2;
    if (e.type === "shield" && hasNearbyBulwark(e, 8)) spd *= 1.5;

    if (!e.dead && e.burnT > 0) {
      e.burnT = Math.max(0, e.burnT - dt);
      e.burnTickT -= dt;
      if (e.burnTickT <= 0) {
        e.burnTickT += BURN_TICK;
        const burned = damageEnemyBody(e, BURN_DAMAGE, "fire");
        burst(e.x, BULLET_Y, e.z, "#ff8a3a", 1, 3, 1);
        if (burned === -1) return;
      }
    }

    if (e.type === "bulwark" && e.shieldMax > 0) {
      if (e.bulwarkHasteT > 0) {
        e.bulwarkHasteT = Math.max(0, e.bulwarkHasteT - dt);
        if (e.bulwarkHasteT <= 0) e.speed = 4;
      }
      e.shieldIdleT = (e.shieldIdleT || 0) + dt;
      if (e.shieldIdleT < 2) {
        e.shieldRegenT = 0;
      } else if (e.shieldHp < e.shieldMax) {
        if ((e.shieldRegenT || 0) <= 0) {
          e.shieldHp = Math.min(e.shieldMax, e.shieldHp + 3);
          e.shieldRegenT = 0.5;
          poseShield(e);
          burst(e.x, 1, e.z, "#9fe8ff", 2, 6, 5);
        } else {
          e.shieldRegenT -= dt;
        }
      } else {
        e.shieldRegenT = 0.5;
      }
    }

    if (
      e.type === "grunt" ||
      e.type === "runner" ||
      e.type === "brute" ||
      e.type === "shield" ||
      e.type === "lead" ||
      e.type === "armored" ||
      e.type === "rusher" ||
      e.type === "elitelead" ||
      e.type === "ravager" ||
      e.type === "bulwark" ||
      e.type === "ghost" ||
      e.type === "splitter" ||
      e.type === "breaker" ||
      e.type === BOSS_TYPE
    ) {
      const steer = navDir(e, tx, tz, targetId);
      let sx = steer ? steer.x : nx;
      let sz = steer ? steer.z : nz;
      let formation = null;
      if (e.type === "rusher") {
        formation = rusherFormationMove(e, tx, tz);
      } else if (e.type === "ravager") {
        formation = ravagerFormationMove(e, tx, tz, dt);
      }
      let cover = null;
      if (formation) {
        sx = formation.x;
        sz = formation.z;
      } else if (e.type === "shield") {
        const b = findFriendlyCover(e, "bulwark");
        if (b && b.shieldHp > b.shieldMax * 0.25) cover = b;
      } else if (e.type === "bulwark") {
        if (!e.bulwarkHiding && e.shieldHp <= e.shieldMax * 0.25) {
          e.bulwarkHiding = true;
        }
        if (e.bulwarkHiding && e.shieldHp >= e.shieldMax * 0.75) {
          e.bulwarkHiding = false;
        }
        if (e.bulwarkHiding) {
          cover = findAnyTankCover(e);
        }
      } else if (
        SWARM_TYPES[e.type] ||
        e.type === "ravager" ||
        e.type === BOSS_TYPE ||
        e.type === "ghost" ||
        e.type === "splitter" ||
        e.type === "breaker"
      ) {
        e.coverHide = false;
        e.coverTarget = null;
      } else {
        let c = null;
        if (e.coverHide && e.coverTarget && !e.coverTarget.dead) {
          const t = e.coverTarget;
          const toCover = Math.hypot(t.x - e.x, t.z - e.z);
          const dSelf = Math.hypot(e.x - tx, e.z - tz);
          const shielded = hasDirShield(t) && t.shieldHp > 0;
          if (toCover < 14 && shielded && dSelf >= WEAPONS.sword.range && t.type !== e.type)
            c = t;
        }
        if (!c) {
          const cand = findAnyTankCover(e);
          if (cand) {
            const toCover = Math.hypot(cand.x - e.x, cand.z - e.z);
            const dCover = Math.hypot(cand.x - tx, cand.z - tz);
            const dSelf = Math.hypot(e.x - tx, e.z - tz);
            if (toCover < 10 && dSelf < dCover) c = cand;
          }
        }
        if (c && hasDirShield(c) && c.shieldHp > 0) {
          e.coverHide = true;
          e.coverTarget = c;
          cover = c;
        } else {
          e.coverHide = false;
          e.coverTarget = null;
          cover = c;
        }
      }
      if (cover && Math.hypot(e.x - tx, e.z - tz) < WEAPONS.sword.range) {
        cover = null;
      }
      if (cover) {
        const bp = coverBehindPoint(cover, e, tx, tz);
        if (!circleWallHit(bp.x, bp.z, e.r)) {
          const cx = bp.x - e.x;
          const cz = bp.z - e.z;
          const cd = Math.hypot(cx, cz);
          if (cd > 1.2) {
            sx = cx / cd;
            sz = cz / cd;
            const steered = avoidCoverSteer(e, sx, sz, cover);
            sx = steered.x;
            sz = steered.z;
          }
        }
      }
      let moveSpd = spd;
      if (e.type === "ravager" || e.type === "rusher") {
        if (rusherFormationActive()) {
          moveSpd *= e.type === "ravager" ? 0.8 : 1.2;
        }
      }
      if (cover && e.type === "bulwark" && !(e.bulwarkHasteT > 0)) {
        moveSpd = spd * 0.5;
      }
      if (
        cover &&
        hasDirShield(cover) &&
        cover.shieldHp > 0 &&
        !coverShieldsPoint(cover, tx, tz, e.x, e.z)
      ) {
        const capSpd = Math.max(0.6, (cover.speed || 0) * 0.85);
        moveSpd = Math.min(moveSpd, capSpd);
      }
      if (e.stunT > 0) {
        e.stunT = Math.max(0, e.stunT - dt);
        if (e.type === "ravager" && e.stunT <= 0) {
          e.shieldIdleT = 0;
          e.shieldRegenT = 0.5;
          poseShield(e);
          for (let k = 0; k < enemies.length; k++) {
            const ally = enemies[k];
            if (ally === e || ally.dead) continue;
            const ax = ally.x - e.x;
            const az = ally.z - e.z;
            if (ax * ax + az * az <= HEAL_RADIUS * HEAL_RADIUS) {
              grantOverheal(ally, 1);
            }
          }
          burst(e.x, 1, e.z, "#9fd8ff", 3, 9, 14);
          tone("shield");
        }
      } else {
        moveCircle(e, sx * moveSpd * dt, sz * moveSpd * dt, e.r);
      }
      if (e.type === "rusher" || e.type === "ravager") {
        e.faceX = nx;
        e.faceZ = nz;
      } else if (
        e.type === "shield" ||
        e.type === "bulwark"
      ) {
        const cur = Math.atan2(e.faceX || 0, e.faceZ || 1);
        const want = Math.atan2(nx, nz);
        let diff = want - cur;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const maxTurn = SHIELD_TURN_RATE * dt;
        const ang = cur + clamp(diff, -maxTurn, maxTurn);
        e.faceX = Math.sin(ang);
        e.faceZ = Math.cos(ang);
      } else {
        e.faceX = sx;
        e.faceZ = sz;
      }
    } else if (e.type === "spitter") {
      if (e.st === "wind") {
        e.stT -= dt;
        if (e.stT <= 0) {
          const ax = tx - e.x;
          const az = tz - e.z;
          const ad = Math.hypot(ax, az) || 1;
          fireEnemyBullet(e, ax / ad, az / ad);
          e.st = "idle";
          e.fireT = rand(2.2, 3.5);
        }
      } else {
        const want = 15 * e.sizeScale;
        if (d > want + 2) {
          const steer = navDir(e, tx, tz, targetId);
          const sx = steer ? steer.x : nx;
          const sz = steer ? steer.z : nz;
          moveCircle(e, sx * spd * dt, sz * spd * dt, e.r);
        } else if (d < want - 5) {
          moveCircle(e, -nx * spd * dt, -nz * spd * dt, e.r);
        } else {
          moveCircle(e, -nz * spd * 0.7 * e.strafe * dt, nx * spd * 0.7 * e.strafe * dt, e.r);
        }
        e.faceX = nx;
        e.faceZ = nz;
        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.st = "wind";
          e.stT = 0.6;
        }
      }
    } else if (e.type === "healer") {
      e.faceX = nx;
      e.faceZ = nz;
      e.healT -= dt;
      if (e.healT <= 0) {
        e.healT = HEAL_INTERVAL;
        let healed = false;
        for (let k = 0; k < enemies.length; k++) {
          const ally = enemies[k];
          if (ally.dead || ally.hp >= ally.maxHp) continue;
          const hx = ally.x - e.x;
          const hz = ally.z - e.z;
          if (hx * hx + hz * hz > HEAL_RADIUS * HEAL_RADIUS) continue;
          ally.hp = Math.min(ally.maxHp, ally.hp + 1);
          burst(ally.x, BULLET_Y, ally.z, "#6ee7a0", 2, 6, 5);
          healed = true;
        }
        if (healed) tone("cool");
      }
      if (d < 10) {
        const flee = navFleeDir(e, targetId);
        if (flee) {
          moveCircle(e, flee.x * spd * dt, flee.z * spd * dt, e.r);
        } else {
          moveCircle(e, -nx * spd * dt, -nz * spd * dt, e.r);
        }
      } else {
        let target = null;
        let bestD = Infinity;
        for (let k = 0; k < enemies.length; k++) {
          const ally = enemies[k];
          if (ally === e || ally.dead) continue;
          if (ally.hp >= ally.maxHp) continue;
          const ax = ally.x - e.x;
          const az = ally.z - e.z;
          const d2 = ax * ax + az * az;
          if (d2 < 25 || d2 > 625) continue;
          if (d2 < bestD) {
            bestD = d2;
            target = ally;
          }
        }
        if (target) {
          const mx = target.x - e.x;
          const mz = target.z - e.z;
          const md = Math.hypot(mx, mz) || 1;
          moveCircle(
            e,
            (mx / md) * spd * dt,
            (mz / md) * spd * dt,
            e.r
          );
        } else if (d > 16) {
          moveCircle(e, nx * spd * dt, nz * spd * dt, e.r);
        }
      }
    } else if (e.type === "warden") {
      e.faceX = nx;
      e.faceZ = nz;
      if (e.st === "wind") {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.st = "swing";
          e.stT = 0.15;
          e.swingNow = true;
        }
      } else if (e.st === "swing") {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.st = "idle";
          e.fireT = rand(2.8, 4.0);
        }
      } else {
        if (d > 1.8) {
          const steer = navDir(e, tx, tz, targetId);
          const sx = steer ? steer.x : nx;
          const sz = steer ? steer.z : nz;
          moveCircle(e, sx * spd * dt, sz * spd * dt, e.r);
        }
        e.fireT -= dt;
        if (e.fireT <= 0 && d <= WARDEN_RANGE) {
          e.st = "wind";
          e.stT = WARDEN_WINDUP;
        }
      }
    } else if (e.type === "necromancer") {
      e.faceX = nx;
      e.faceZ = nz;
      if (e.st === "summon") {
        e.stT -= dt;
        e.fireT = Math.max(e.fireT, 0);
        e.summonFxT = (e.summonFxT || 0) - dt;
        if (e.summonFxT <= 0) {
          e.summonFxT = 0.2;
          burst(e.x, 1, e.z, "#c08bff", 2, 5, 3);
        }
        if (e.stT <= 0) {
          summonMinions(e);
          e.st = "idle";
          e.fireT = 4;
        }
      } else {
        const want = 9 * e.sizeScale;
        if (d > want + 2) {
          const steer = navDir(e, tx, tz, targetId);
          const sx = steer ? steer.x : nx;
          const sz = steer ? steer.z : nz;
          moveCircle(e, sx * spd * dt, sz * spd * dt, e.r);
        } else if (d < want - 3) {
          moveCircle(e, -nx * spd * dt, -nz * spd * dt, e.r);
        }
        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.st = "summon";
          e.stT = 2.0;
          e.summonFxT = 0;
          burst(e.x, 1, e.z, "#c08bff", 3, 9, 12);
          tone("summon");
        }
      }
    } else if (e.type === "gunner") {
      e.faceX = nx;
      e.faceZ = nz;
      if (e.st === "burst") {
        e.stT -= dt;
        if (e.stT <= 0 && (e.burstShots || 0) < 5) {
          const cone = (25 * Math.PI) / 180;
          const half = cone / 2;
          const a =
            e.burstAngle + half - ((e.burstShots || 0) / 4) * cone;
          fireEnemyBullet(
            e,
            Math.cos(a),
            Math.sin(a),
            WEAPONS.rifle.speed,
            0.1
          );
          e.burstShots = (e.burstShots || 0) + 1;
          e.stT = 0.075;
          if (e.burstShots >= 5) {
            e.st = "idle";
            e.fireT = rand(1.9, 2.8);
          }
        }
      } else {
        const want = 12 * e.sizeScale;
        if (d > want + 2) {
          const steer = navDir(e, tx, tz, targetId);
          const sx = steer ? steer.x : nx;
          const sz = steer ? steer.z : nz;
          moveCircle(e, sx * spd * dt, sz * spd * dt, e.r);
        } else if (d < want - 3) {
          moveCircle(e, -nx * spd * dt, -nz * spd * dt, e.r);
        } else {
          moveCircle(
            e,
            -nz * spd * 0.5 * e.strafe * dt,
            nx * spd * 0.5 * e.strafe * dt,
            e.r
          );
        }
        e.fireT -= dt;
        if (e.fireT <= 0) {
          if (d > 22 || segWallHit(e.x, e.z, tx, tz, 0.2)) {
            e.fireT = 0.25;
          } else {
            e.st = "burst";
            e.burstShots = 0;
            e.burstAngle = Math.atan2(nz, nx);
            e.stT = 0;
          }
        }
      }
    } else if (e.type === "general") {
      e.faceX = nx;
      e.faceZ = nz;
      e.airCd = Math.max(0, (e.airCd || 0) - dt);
      const los = !segWallHit(e.x, e.z, tx, tz, 0.2);
      if (e.st === "burst") {
        e.stT -= dt;
        if (e.stT <= 0 && (e.burstShots || 0) < 5) {
          const cone = (25 * Math.PI) / 180;
          const half = cone / 2;
          const a =
            e.burstAngle + half - ((e.burstShots || 0) / 4) * cone;
          fireEnemyBullet(
            e,
            Math.cos(a),
            Math.sin(a),
            WEAPONS.rifle.speed,
            0.1
          );
          e.burstShots = (e.burstShots || 0) + 1;
          e.stT = 0.075;
          if (e.burstShots >= 5) {
            e.volleysLeft = (e.volleysLeft || 1) - 1;
            if (e.volleysLeft > 0) {
              e.st = "volleyWait";
              e.stT = 0.35;
            } else {
              e.st = "idle";
              e.fireT = rand(2.2, 3.4);
            }
          }
        }
      } else if (e.st === "volleyWait") {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.st = "burst";
          e.burstShots = 0;
          e.burstAngle = Math.atan2(nz, nx);
          e.stT = 0;
        }
      } else {
        if (d < 18) {
          const flee = navFleeDir(e, targetId);
          if (flee) {
            moveCircle(e, flee.x * spd * dt, flee.z * spd * dt, e.r);
          } else {
            moveCircle(e, -nx * spd * dt, -nz * spd * dt, e.r);
          }
        } else {
          moveCircle(
            e,
            -nz * spd * 0.3 * e.strafe * dt,
            nx * spd * 0.3 * e.strafe * dt,
            e.r
          );
        }
        if (los) {
          e.fireT -= dt;
          if (e.fireT <= 0) {
            e.st = "burst";
            e.burstShots = 0;
            e.burstAngle = Math.atan2(nz, nx);
            e.volleysLeft = 2;
            e.stT = 0;
          }
        } else if (e.airCd <= 0) {
          callAirstrike(tx, tz);
          e.airCd = 6;
        }
      }
    } else if (e.type === "charger") {
      if (e.st === "idle") {
        const steer = navDir(e, tx, tz, targetId);
        const sx = steer ? steer.x : nx;
        const sz = steer ? steer.z : nz;
        moveCircle(e, sx * spd * dt, sz * spd * dt, e.r);
        e.faceX = sx;
        e.faceZ = sz;
        e.fireT -= dt;
        if (e.fireT <= 0 && d < 26) {
          e.st = "wind";
          e.stT = 0.65;
          e.dvx = nx;
          e.dvz = nz;
        }
      } else if (e.st === "wind") {
        e.stT -= dt;
        e.dvx = nx;
        e.dvz = nz;
        e.faceX = e.dvx;
        e.faceZ = e.dvz;
        if (e.stT <= 0) {
          e.st = "dash";
          e.stT = 0.3;
        }
      } else if (e.st === "dash") {
        e.stT -= dt;
        const dashSpeed = 33 * e.speedScale * slowMul;
        moveCircle(e, e.dvx * dashSpeed * dt, e.dvz * dashSpeed * dt, e.r);
        e.faceX = e.dvx;
        e.faceZ = e.dvz;
        if (e.stT <= 0) {
          e.st = "recover";
          e.stT = 0.6;
        }
      } else {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.st = "idle";
          e.fireT = rand(1.4, 2.6);
        }
      }
    }

    e.mesh.position.set(e.x, 0, e.z);
    if (
      e.type === "shield" ||
      e.type === "rusher" ||
      e.type === "ravager" ||
      e.type === "warden" ||
      e.type === "bulwark" ||
      e.type === "necromancer" ||
      e.type === "gunner"
    ) {
      const fx = typeof e.faceX === "number" ? e.faceX : 0;
      const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
      e.body.rotation.y = Math.atan2(fx, fz);
      if (
        e.type === "shield" ||
        e.type === "rusher" ||
        e.type === "ravager" ||
        e.type === "warden" ||
        e.type === "bulwark"
      ) {
        poseShield(e);
      }
      if (e.type === "warden") animateWarden(e);
    } else if (e.type === "charger") {
      e.body.rotation.y = Math.atan2(e.faceX, e.faceZ);
    } else if (e.spin) {
      e.body.rotation.y += e.spin * dt;
    }

    e.weakMesh.position.set(
      Math.cos(e.weakAngle) * e.orbit,
      WEAK_Y + Math.sin(e.t * 4 + e.orbit) * 0.08,
      Math.sin(e.weakAngle) * e.orbit
    );
  }

  function separate() {
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (a.dormant || b.dormant) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const rr = a.r + b.r;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0 && d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const push = (rr - d) * 0.5;
          const ux = dx / d;
          const uz = dz / d;
          a.x -= ux * push;
          a.z -= uz * push;
          b.x += ux * push;
          b.z += uz * push;
        }
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      e.x = clamp(e.x, -HALF_W + e.r, HALF_W - e.r);
      e.z = clamp(e.z, -HALF_D + e.r, HALF_D - e.r);
      resolveWall(e, e.r);
    }
  }

  function nextAreaAhead() {
    for (let i = LEVEL_AREAS.length - 1; i > areaIndex; i--) {
      if (roomContains(LEVEL_AREAS[i].room, player.x, player.z)) return i;
    }
    return -1;
  }

  function areaEnemiesLeft(area) {
    let n = 0;
    const areaDef = LEVEL_AREAS[area];
    const room = areaDef ? ROOM_BY_ID[areaDef.room] : null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.area !== area) continue;
      // Side-dungeon ambushers belong to their own room, not to this wave.
      if (e.branch != null || e.ambush) continue;
      // A wave enemy that somehow left its room is pulled back in, well away
      // from the player, so the wave can always be finished.
      // Only pull them home when they are stuck, or not hunting you at all.
      let movedLittle = false;
      if (e.px != null) {
        const mdx = e.x - e.px;
        const mdz = e.z - e.pz;
        movedLittle = mdx * mdx + mdz * mdz < 0.0004;
      }
      e.px = e.x;
      e.pz = e.z;
      e.stuckT = movedLittle ? (e.stuckT || 0) + 1 / 60 : 0;
      const shouldRecover =
        room && !roomContains(room.id, e.x, e.z) && ((e.stuckT || 0) > 1.2 || e.dormant);
      if (shouldRecover) {
        let px = e.x;
        let pz = e.z;
        for (let t = 0; t < 60; t++) {
          const cx2 = rand(room.minX + 2, room.maxX - 2);
          const cz2 = rand(room.minZ + 2, room.maxZ - 2);
          if (!walkableAt(cx2, cz2)) continue;
          if (circleWallHit(cx2, cz2, e.r)) continue;
          const dx = cx2 - player.x;
          const dz = cz2 - player.z;
          if (dx * dx + dz * dz < 9 * 9) continue;
          px = cx2;
          pz = cz2;
          break;
        }
        burst(e.x, 1, e.z, "#9fd8ff", 3, 8, 6);
        e.x = px;
        e.z = pz;
        e.mesh.position.set(px, e.mesh.position.y, pz);
        burst(px, 1, pz, "#9fd8ff", 3, 8, 6);
      }
      n++;
    }
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      if (m.area !== area) continue;
      if (m.branch != null || m.ambush) continue;
      n++;
    }
    return n;
  }

  function beginArea(i) {
    const area = LEVEL_AREAS[i];
    wave = i;
    banner = { text: area.name, timer: 2.3, color: C.text };
    if (i === LEVEL_AREAS.length - 1) {
      // The hall opens on a short scene: a shield is salvaged from the dead,
      // then the Sentinel arrives and breaks it.
      if (!sentinelCutDone && mode !== "pvp" && mode !== "coop") {
        startSentinelCut();
        return;
      }
      markers.push({
        x: BOSS_POS.x,
        z: BOSS_POS.z,
        type: BOSS_TYPE,
        timer: 2.0,
        area: i,
      });
      for (let k = 0; k < 4; k++) {
        const pt = randomRoomPoint(area.room, 5);
        markers.push({
          x: pt.x,
          z: pt.z,
          type: pickType(11),
          timer: 0.7 + k * 0.25,
          area: i,
        });
      }
      tone("explode");
    } else if (SPAWN_WAVES.indexOf(i) !== -1) {
      startWave(i);
      sealHordeGates(i, false);
      banner = {
        text: area.name + "  ·  WAVE " + i,
        timer: 2.6,
        color: C.text,
      };
      tone("wave");
    } else {
      tone("wave");
    }
  }

  // Enemies stand on the route from the start; the rooms without a horde wave
  // carry a few extra so nothing feels empty.
  function populateLevel() {
    for (let i = 1; i < LEVEL_AREAS.length - 1; i++) {
      const area = LEVEL_AREAS[i];
      const baseN =
        3 +
        Math.floor(i * 0.45) +
        (SPAWN_WAVES.indexOf(i) === -1 ? 2 : 0);
      // Past the big dungeon (room 10 onward) the route is sparser.
      const n = i >= 10 ? Math.max(1, Math.round(baseN * 0.5)) : baseN;
      for (let k = 0; k < n; k++) {
        const pt = randomRoomPoint(area.room, 3.2);
        const e = spawnEnemy(pickType(i), pt.x, pt.z);
        if (e) {
          e.dormant = true;
          e.area = i;
          e.homeRoom = area.room;
        }
      }
    }
    // Sub-dungeons: their own guards, and sometimes a few smashable pots.
    for (let b = 0; b < LEVEL_BRANCHES.length; b++) {
      const br = LEVEL_BRANCHES[b];
      if (!br.door || !br.door.mesh.visible) continue;
      // Two guards in the entry room, the rest deeper in the hall.
      for (let k = 0; k < 2; k++) {
        const pt = randomRoomPoint(br.room, 2.6);
        const e = spawnEnemy(pickType(br.area), pt.x, pt.z);
        if (e) {
          e.dormant = true;
          e.area = -1;
          e.homeRoom = br.room;
        }
      }
      const guards = 2 + b;
      for (let k = 0; k < guards; k++) {
        const pt = randomRoomPoint(br.hall, 2.8);
        const e = spawnEnemy(pickType(br.area), pt.x, pt.z);
        if (e) {
          e.dormant = true;
          e.area = -1;
          e.homeRoom = br.hall;
        }
      }
      // Per dungeon: at most 10 pots and at most one chest.
      let potsHere = 0;
      const POT_CAP = 10;
      if (Math.random() < 0.2) {
        const cpt = randomRoomPoint(br.hall, 2.6);
        spawnChest(cpt.x, cpt.z);
      }
      if (Math.random() < 0.98) {
        const potCount = 5 + ((Math.random() * 5) | 0);
        for (let k = 0; k < potCount && potsHere < POT_CAP; k++) {
          const pt = randomRoomPoint(br.hall, 2.6);
          spawnPot(pt.x, pt.z);
          potsHere++;
        }
      }
      if (Math.random() < 0.85) {
        const entryPots = 1 + ((Math.random() * 3) | 0);
        for (let k = 0; k < entryPots && potsHere < POT_CAP; k++) {
          const pt = randomRoomPoint(br.room, 2.4);
          spawnPot(pt.x, pt.z);
          potsHere++;
        }
      }
    }
    // Guards on the longer approach corridors.
    for (let i = 0; i < LEVEL_ROOMS.length; i++) {
      const r = LEVEL_ROOMS[i];
      if (r.id.charAt(0) !== "c") continue;
      const idx = parseInt(r.id.slice(1), 10);
      if (!isFinite(idx)) continue;
      if (!(r.d >= 24)) continue;
      // c9 is the chasm approach: kept clear for the detonator scene.
      if (r.id === "c9") continue;
      for (let k = 0; k < 2; k++) {
        const pt = randomRoomPoint(r.id, 3);
        const e = spawnEnemy(pickType(idx), pt.x, pt.z);
        if (e) {
          e.dormant = true;
          e.area = -1;
          e.homeRoom = r.id;
        }
      }
    }
    // The big dungeon: two guards per room, none of them count for waves.
    const DUNGEON_IDS = ["d1", "d2", "d3", "d4", "d5"];
    let bigPotsHere = 0;
    let bigChestDone = false;
    for (let i = 0; i < DUNGEON_IDS.length; i++) {
      for (let k = 0; k < 2; k++) {
        const pt = randomRoomPoint(DUNGEON_IDS[i], 3);
        const e = spawnEnemy(pickType(8), pt.x, pt.z);
        if (e) {
          e.dormant = true;
          e.area = -1;
          e.homeRoom = DUNGEON_IDS[i];
        }
      }
      if (!bigChestDone && Math.random() < 0.15) {
        bigChestDone = true;
        const cpt = randomRoomPoint(DUNGEON_IDS[i], 2.6);
        spawnChest(cpt.x, cpt.z);
      }
      const bigPots = 2 + ((Math.random() * 4) | 0);
      for (let k = 0; k < bigPots && bigPotsHere < 10; k++) {
        const pt = randomRoomPoint(DUNGEON_IDS[i], 2.4);
        spawnPot(pt.x, pt.z);
        bigPotsHere++;
      }
    }
    // Both fork passages hold the same two guards.
    for (let f = 0; f < FORK_CONNECTORS.length; f++) {
      const cid = "c" + FORK_CONNECTORS[f];
      for (let side = 0; side < 2; side++) {
        const rid = cid + (side ? "r" : "l");
        for (let k = 0; k < 2; k++) {
          const pt = randomRoomPoint(rid, 2.5);
          const e = spawnEnemy(pickType(FORK_CONNECTORS[f]), pt.x, pt.z);
          if (e) {
            e.dormant = true;
            e.area = -1;
            e.homeRoom = rid;
          }
        }
      }
    }
    // Two grunts on each side of every bridge — except the chasm, which is
    // left empty so the detonator grunt is the only one out there.
    for (let r = 0; r < RIVERS.length; r++) {
      const rv = RIVERS[r];
      if (rv.chasm) continue;
      const banks = [rv.z0 - 2.6, rv.z1 + 2.6];
      for (let s = 0; s < 2; s++) {
        for (let k = 0; k < 2; k++) {
          const e = spawnEnemy("grunt", rv.bridgeX + (k ? 3 : -3), banks[s]);
          if (e) {
            e.dormant = true;
            e.area = -1;
            e.homeRoom = "c" + rv.connector;
          }
        }
      }
    }
  }

  function snapCamera() {
    const tx = state === "title" ? 0 : player.x;
    const tz = state === "title" ? -112 : player.z;
    camX = clamp(tx, -HALF_W + 8, HALF_W - 8);
    camZ = clamp(tz, -HALF_D + CAM_HALF_H, HALF_D - CAM_HALF_H);
    camera.position.set(camX, 64, camZ + 30);
    camera.lookAt(camX, 0, camZ);
    camera.updateMatrixWorld(true);
  }

  function updateCamera(dt) {
    if (doorCut && state === "playing") {
      const t = doorCut.t;
      const px = clamp(player.x, -HALF_W + 8, HALF_W - 8);
      const pz = clamp(player.z, -HALF_D + CAM_HALF_H, HALF_D - CAM_HALF_H);
      const w = cutEase(t / 1.4);
      camX = px * (1 - w);
      camZ = pz * (1 - w) + (doorZ() - 6.5) * w;
      camera.zoom = 1 + 1.2 * w;
      camera.updateProjectionMatrix();
      camera.position.set(camX, 64, camZ + 30);
      camera.lookAt(camX, 0, camZ);
      camera.updateMatrixWorld(true);
      return;
    }
    if (sentinelCut && state === "playing") {
      const t = sentinelCut.t;
      const px = clamp(player.x, -HALF_W + 8, HALF_W - 8);
      const pz = clamp(player.z, -HALF_D + CAM_HALF_H, HALF_D - CAM_HALF_H);
      let w = cutEase(t / 1.3);
      if (t > SENT_RETURN) {
        w = 1 - cutEase((t - SENT_RETURN) / (SENT_END - SENT_RETURN));
      }
      camX = px * (1 - w);
      camZ = pz * (1 - w) + (BOSS_POS.z - 5) * w;
      camera.zoom = 1 + (1.4 - 1) * w;
      camera.updateProjectionMatrix();
      const sh = sentinelShake * 1.6;
      const ox = rand(-sh, sh);
      const oy = rand(-sh, sh) * 0.35;
      const oz = rand(-sh, sh);
      camera.position.set(camX + ox, 64 + oy, camZ + 30 + oz);
      camera.lookAt(camX + ox * 0.4, 0, camZ + oz * 0.4);
      camera.updateMatrixWorld(true);
      return;
    }
    if (bridgeCut && state === "playing") {
      const t = bridgeCut.t;
      const px = clamp(player.x, -HALF_W + 8, HALF_W - 8);
      const pz = clamp(player.z, -HALF_D + CAM_HALF_H, HALF_D - CAM_HALF_H);
      let w = cutEase(t / 1.4);
      if (t > BRIDGE_CUT_RETURN) {
        w =
          1 -
          cutEase(
            (t - BRIDGE_CUT_RETURN) / (BRIDGE_CUT_END - BRIDGE_CUT_RETURN)
          );
      }
      camX = px * (1 - w);
      camZ = pz * (1 - w) + BRIDGE_CUT_FOCUS_Z * w;
      camera.zoom = 1 + (BRIDGE_CUT_ZOOM - 1) * w;
      camera.updateProjectionMatrix();
      const sh = bridgeShake * 1.6;
      const ox = rand(-sh, sh);
      const oy = rand(-sh, sh) * 0.35;
      const oz = rand(-sh, sh);
      camera.position.set(camX + ox, 64 + oy, camZ + 30 + oz);
      camera.lookAt(camX + ox * 0.4, 0, camZ + oz * 0.4);
      camera.updateMatrixWorld(true);
      return;
    }
    const tzPlayer = state === "title" ? -112 : player.z;
    const txPlayer = state === "title" ? 0 : player.x;
    const tx = clamp(txPlayer, -HALF_W + 8, HALF_W - 8);
    const tz = clamp(tzPlayer, -HALF_D + CAM_HALF_H, HALF_D - CAM_HALF_H);
    const k = Math.min(1, dt * 8);
    camX += (tx - camX) * k;
    camZ += (tz - camZ) * k;
    // Screen shake during normal play too (bridge blasts, boss slams).
    const shk = bridgeShake * 1.6;
    const sox = rand(-shk, shk);
    const soy = rand(-shk, shk) * 0.35;
    const soz = rand(-shk, shk);
    camera.position.set(camX + sox, 64 + soy, camZ + 30 + soz);
    camera.lookAt(camX + sox * 0.4, 0, camZ + soz * 0.4);
    if (bridgeShake > 0) bridgeShake = Math.max(0, bridgeShake - dt * 1.25);
    camera.updateMatrixWorld(true);
  }

  function resetLevelGates(open) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      const present = g.alwaysPresent
        ? true
        : g.door
        ? !open && Math.random() < 0.6
        : false;
      g.open = !present;
      g.opening = false;
      g.t = 0;
      g.mesh.visible = present;
      g.mesh.position.y = 1.6;
    }
    buildNav();
  }

  function openGate(area) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (g.area !== area || g.open) continue;
      g.open = true;
      g.opening = true;
      g.t = 0;
      buildNav();
      burst(g.x, 1.6, g.z, "#dfefff", 4, 8, 10);
      tone("shield");
      return;
    }
  }

  function updateGates(dt) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (!g.opening) continue;
      g.t += dt;
      const k = Math.min(1, g.t / 0.7);
      g.mesh.position.y = 1.6 + k * 4.4;
      if (k >= 1) {
        g.opening = false;
        g.mesh.visible = false;
      }
    }
  }

  function sealHordeGates(area, open) {
    let any = false;
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (g.hordeGate !== area) continue;
      g.open = open;
      g.opening = false;
      g.t = 0;
      g.mesh.visible = !open;
      g.mesh.position.y = 1.6;
      any = true;
    }
    if (any) buildNav();
  }

  function sealArenaGates(open) {
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (!g.arenaSeal) continue;
      g.open = open;
      g.opening = false;
      g.t = 0;
      g.mesh.visible = !open;
      g.mesh.position.y = 1.6;
    }
    buildNav();
  }

  // Reinforcement drop: a big transport shadow crosses the hall, then five
  // wardens come down under parachutes that vanish on touchdown.
  const ARENA_PLANE_SPEED = 46;
  const ARENA_PLANE_LEAD = 38;
  const ARENA_PLANE_TAIL = 62;

  function startArenaPlaneFlyover(cx, cz) {
    const ang = Math.random() * TAU;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    arenaPlane = {
      x: cx - dx * ARENA_PLANE_LEAD,
      z: cz - dz * ARENA_PLANE_LEAD,
      dx: dx,
      dz: dz,
      age: 0,
      dur: (ARENA_PLANE_LEAD + ARENA_PLANE_TAIL) / ARENA_PLANE_SPEED,
    };
    bigPlaneShadow.rotation.y = Math.atan2(dx, dz);
    bigPlaneShadow.position.set(arenaPlane.x, 0.022, arenaPlane.z);
    bigPlaneShadow.visible = true;
  }

  function updateArenaPlane(dt) {
    if (!arenaPlane) {
      if (bigPlaneShadow.visible) bigPlaneShadow.visible = false;
      return;
    }
    const f = arenaPlane;
    f.age += dt;
    if (f.age >= f.dur) {
      arenaPlane = null;
      bigPlaneShadow.visible = false;
      return;
    }
    f.x += f.dx * ARENA_PLANE_SPEED * dt;
    f.z += f.dz * ARENA_PLANE_SPEED * dt;
    bigPlaneShadow.position.set(f.x, 0.022, f.z);
  }

  function makeParachute(x, y, z) {
    const g = new THREE.Group();
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 1.15, 10),
      new THREE.MeshLambertMaterial({ color: 0xeef3fa, emissive: 0x2a323c })
    );
    g.add(canopy);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 0.1, 12, 1, true),
      new THREE.MeshLambertMaterial({
        color: 0xd9547a,
        emissive: 0x3a1220,
        side: THREE.DoubleSide,
      })
    );
    rim.position.y = -0.5;
    g.add(rim);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x9aa8b8 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const line = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 2.6, 3),
        lineMat
      );
      line.position.set(Math.cos(a) * 1.2, -1.8, Math.sin(a) * 1.2);
      g.add(line);
    }
    g.position.set(x, y + 3.2, z);
    scene.add(g);
    return g;
  }

  function dropArenaParachutes(n) {
    for (let i = 0; i < n; i++) {
      let pt = randomRoomPoint("r15", 4);
      for (let tries = 0; tries < 30; tries++) {
        const cand = randomRoomPoint("r15", 4);
        const dx = cand.x - player.x;
        const dz = cand.z - player.z;
        if (dx * dx + dz * dz >= 10 * 10) {
          pt = cand;
          break;
        }
      }
      const e = spawnEnemy("warden", pt.x, pt.z);
      if (!e) continue;
      e.area = 15;
      e.arena = true;
      e.dormant = true;
      e.parachute = true;
      e.noWander = true;
      const y0 = 15 + i * 0.8;
      const chute = makeParachute(e.x, y0, e.z);
      e.mesh.position.set(e.x, y0, e.z);
      arenaChutes.push({
        e: e,
        group: chute,
        t: 0,
        dur: 2.6 + i * 0.12,
        y0: y0,
        phase: rand(0, TAU),
      });
    }
    tone("airstrike");
  }

  function updateArenaChutes(dt) {
    for (let i = arenaChutes.length - 1; i >= 0; i--) {
      const c = arenaChutes[i];
      if (c.e.dead) {
        scene.remove(c.group);
        arenaChutes.splice(i, 1);
        continue;
      }
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const y = c.y0 * (1 - k);
      const sway = Math.sin(time * 1.7 + c.phase) * (0.6 - 0.3 * k);
      c.group.position.set(c.e.x + sway, y + 3.2, c.e.z);
      c.group.rotation.y += dt * 0.6;
      c.e.mesh.position.set(c.e.x, y, c.e.z);
      if (k >= 1) {
        scene.remove(c.group);
        c.e.mesh.position.set(c.e.x, 0, c.e.z);
        c.e.parachute = false;
        c.e.dormant = false;
        burst(c.e.x, 0.35, c.e.z, "#cfd6e0", 3, 8, 8);
        tone("body");
        arenaChutes.splice(i, 1);
      }
    }
  }

  function clearArenaChutes() {
    for (let i = 0; i < arenaChutes.length; i++) {
      scene.remove(arenaChutes[i].group);
    }
    arenaChutes.length = 0;
  }

  function startArena() {
    arenaState = 1;
    arenaWave = 1;
    arenaToSpawn = 10;
    arenaSpawnT = 0;
    arenaDrop = 0;
    arenaDropT = 0;
    arenaPlane = null;
    bigPlaneShadow.visible = false;
    clearArenaChutes();
    sealArenaGates(false);
    // Everything still on the map is removed without counting as kills.
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.dead) {
        e.dead = true;
        scene.remove(e.mesh);
      }
    }
    enemies.length = 0;
    markers.length = 0;
    banner = { text: "THE HALL SEALS  ·  WARDENS", timer: 2.2, color: "#ff8a8a" };
    tone("explode");
  }

  function updateArena(dt) {
    updateArenaPlane(dt);
    if (arenaState === 0) {
      if (
        state === "playing" &&
        areaIndex === 15 &&
        roomContains("r15", player.x, player.z)
      ) {
        startArena();
      }
      return;
    }
    if (arenaState !== 1) return;
    if (arenaToSpawn > 0) {
      arenaSpawnT -= dt;
      if (arenaSpawnT <= 0) {
        arenaSpawnT = 0.2;
        // Never drop a warden inside the player's lap: keep 14 units clear.
        let pt = randomRoomPoint("r15", 2.5);
        for (let tries = 0; tries < 40; tries++) {
          const cand = randomRoomPoint("r15", 2.5);
          const dx = cand.x - player.x;
          const dz = cand.z - player.z;
          if (dx * dx + dz * dz >= 14 * 14) {
            pt = cand;
            break;
          }
        }
        const e = spawnEnemy("warden", pt.x, pt.z);
        if (e) {
          e.area = 15;
          e.arena = true;
          e.dormant = false;
        }
        arenaToSpawn--;
      }
      return;
    }
    let alive = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (!enemies[i].dead && enemies[i].arena) alive++;
    }
    // Last wave: once five of the fifteen are down, a transport crosses and
    // drops five more in under parachutes.
    if (arenaWave >= 3 && arenaDrop === 0 && alive > 0 && alive <= 10) {
      arenaDrop = 1;
      arenaDropT = 3;
      const room = ROOM_BY_ID["r15"];
      startArenaPlaneFlyover(room.x, room.z);
      banner = {
        text: "REINFORCEMENTS INBOUND",
        timer: 2.2,
        color: "#ffd95e",
      };
      tone("airstrike");
    }
    if (arenaDrop === 1) {
      arenaDropT -= dt;
      if (arenaDropT <= 0) {
        arenaDrop = 2;
        dropArenaParachutes(5);
      }
    }
    if (alive > 0 || arenaDrop === 1) return;
    if (arenaWave >= 3) {
      arenaState = 2;
      arenaDrop = 0;
      arenaPlane = null;
      bigPlaneShadow.visible = false;
      clearArenaChutes();
      sealArenaGates(true);
      banner = { text: "WARDENS FALLEN", timer: 2.6, color: C.gold };
      tone("wave");
    } else {
      arenaWave++;
      arenaToSpawn = 15;
      arenaDrop = 0;
      sealArenaGates(false);
      banner = {
        text: "WARDEN WAVE " + arenaWave,
        timer: 1.8,
        color: "#ff8a8a",
      };
      tone("wave");
    }
  }

  function bridgeRubble() {
    for (let i = 0; i < GATES.length; i++) {
      if (GATES[i].bridgeGate) return GATES[i];
    }
    return null;
  }

  function startBridgeTrap() {
    bridgeState = 1;
    bridgeT = 0;
    bridgeCut = { t: 0, blown: false };
    bridgeShake = 0;
    bridgeBeep = -1;
    keys.clear();
    mouseDown = false;
    // He comes over the far bank and walks to the middle of the span.
    const e = spawnEnemy("grunt", 0, 326.5);
    if (e) {
      e.dormant = true;
      e.noWander = true;
      e.area = -1;
      e.homeRoom = "c9";
      // A stubby remote held up in both hands: arms, body, big red button,
      // antenna and a small red glow so it reads at cutscene distance.
      const armMat = new THREE.MeshLambertMaterial({ color: 0x6b5bd6 });
      for (let side = -1; side <= 1; side += 2) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.2, 0.55),
          armMat
        );
        arm.position.set(side * 0.52, 0.92, 0.45);
        e.mesh.add(arm);
      }
      const remote = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.3, 0.42),
        new THREE.MeshLambertMaterial({ color: 0x3d454f, emissive: 0x11161c })
      );
      remote.position.set(0, 0.98, 0.55);
      remote.rotation.x = 0.3;
      e.mesh.add(remote);
      const buttonMat = new THREE.MeshLambertMaterial({
        color: 0xff4646,
        emissive: 0xb01818,
      });
      const button = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.1, 0.3),
        buttonMat
      );
      button.position.set(0, 0.2, 0.03);
      remote.add(button);
      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.62, 4),
        new THREE.MeshLambertMaterial({ color: 0x222a33 })
      );
      antenna.position.set(0.24, 0.4, 0);
      remote.add(antenna);
      const tipMat = new THREE.MeshLambertMaterial({
        color: 0xff4646,
        emissive: 0xb01818,
      });
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), tipMat);
      tip.position.set(0, 0.32, 0);
      antenna.add(tip);
      const glow = new THREE.PointLight(0xff3a3a, 0.6, 7);
      glow.position.set(0, 0.45, 0.15);
      remote.add(glow);
      bridgeRemote = remote;
      bridgeButtonMat = buttonMat;
      bridgeLight = glow;
      bridgeGrunt = e;
    }
    tone("cool");
  }

  function showBridgeRubble() {
    if (bridgeRubbleShown) return;
    bridgeRubbleShown = true;
    if (CHASM_BRIDGE) CHASM_BRIDGE.visible = false;
    const g = bridgeRubble();
    if (g) {
      g.open = false;
      g.opening = false;
      g.t = 0;
      g.mesh.visible = true;
      // A collapsed heap instead of a slab filling the whole chasm, so the
      // water and the planks floating in it stay visible from the bank.
      g.mesh.position.y = 0.8;
      g.mesh.scale.set(1, 0.5, 0.25);
      g.mesh.position.z = g.z;
    }
    buildNav();
  }

  function explodeBridge() {
    bridgeState = 2;
    bridgeT = 0;
    if (CHASM_BRIDGE) CHASM_BRIDGE.visible = false;
    // A chain of big blasts walks the length of the bridge.
    for (let i = 0; i < 9; i++) {
      bridgeBlasts.push({ x: rand(-5, 5), z: 309 + i * 2.4, delay: i * 0.1 });
    }
    // The detonator grunt goes up with the bridge.
    if (bridgeGrunt && !bridgeGrunt.dead) {
      const gx = bridgeGrunt.x;
      const gz = bridgeGrunt.z;
      bridgeGrunt.dead = true;
      scene.remove(bridgeGrunt.mesh);
      burst(gx, 1.1, gz, "#ffd95e", 6, 14, 16);
      burst(gx, 1.1, gz, "#ff8a3a", 5, 12, 12);
      bridgeGrunt = null;
      bridgeLight = null;
    }
    // Anything still standing on the span goes down with it (no kill credit:
    // this is a scripted demolition, not a shot).
    if (CHASM_BRIDGE) {
      const cz = CHASM_BRIDGE.position.z;
      const hd = CHASM_BRIDGE.geometry.parameters.depth * 0.5;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.dead) continue;
        if (Math.abs(e.x) > 7 || e.z < cz - hd || e.z > cz + hd) continue;
        e.dead = true;
        scene.remove(e.mesh);
        burst(e.x, 1, e.z, e.color || "#ffd95e", 4, 10, 8);
      }
    }
    screenFlash = Math.max(screenFlash, 0.9);
    tone("explode");
    if (!bridgeCut) {
      banner = { text: "THE BRIDGE IS GONE", timer: 2.2, color: "#ff8a8a" };
    }
  }

  function spawnBridgeDebris() {
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(
          rand(0.35, 0.85),
          rand(0.14, 0.3),
          rand(0.3, 0.65)
        ),
        new THREE.MeshLambertMaterial({ color: i % 3 ? 0x6b4a2a : 0x8a6a44 })
      );
      m.position.set(rand(-8, 8), rand(0.35, 1.3), rand(308, 331));
      m.rotation.set(rand(-0.4, 0.4), Math.random() * TAU, rand(-0.4, 0.4));
      scene.add(m);
      bridgeChunks.push({
        mesh: m,
        vx: rand(-1.6, 1.6),
        vy: rand(0.5, 3.5),
        vz: rand(-1.2, 1.2),
        settled: false,
        phase: Math.random() * TAU,
      });
    }
  }

  function updateBridgeEvent(dt) {
    if (bridgeState === 0) {
      const inZone =
        !sandboxMode &&
        areaIndex >= 8 &&
        Math.abs(player.x) < 20 &&
        player.z > 300 &&
        player.z < 324;
      if (!inZone) {
        bridgeWaitT = 0;
        return;
      }
      // The trap only springs once the player has shaken the pursuit: every
      // enemy still awake and within reach has to be dead first.
      if (bridgeApproachClear()) {
        startBridgeTrap();
        return;
      }
      if (bridgeWaitT > 0) {
        bridgeWaitT -= dt;
        return;
      }
      bridgeWaitT = 6;
      banner = { text: "CLEAR THE BRIDGE FIRST", timer: 1.6, color: "#ffb36b" };
      return;
    }
    updateBridgeFx(dt);
  }

  function bridgeApproachClear() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.dormant) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      if (dx * dx + dz * dz < 60 * 60) return false;
    }
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      const dx = m.x - player.x;
      const dz = m.z - player.z;
      if (dx * dx + dz * dz < 40 * 40) return false;
    }
    return true;
  }

  function updateBridgeFx(dt) {
    for (let i = bridgeBlasts.length - 1; i >= 0; i--) {
      const b = bridgeBlasts[i];
      b.delay -= dt;
      if (b.delay > 0) continue;
      bridgeBlasts.splice(i, 1);
      burst(b.x, 0.7, b.z, "#ffd95e", 8, 16, 22);
      burst(b.x, 1.0, b.z, "#ff8a3a", 7, 14, 18);
      burst(b.x, 1.2, b.z, "#6b4a2a", 6, 11, 14);
      spawnShockwave(b.x, b.z, 3.4, 0xffb24a, 0.42);
      screenFlash = Math.max(screenFlash, 0.45);
      bridgeShake = Math.max(bridgeShake, 0.6);
      tone("explode");
      if (bridgeBlasts.length === 0) spawnBridgeDebris();
    }
    // The rubble only drops in once the dust has settled (and never mid-shot,
    // so the blast chain is not hidden behind the slab).
    if (
      !bridgeCut &&
      bridgeState === 2 &&
      !bridgeRubbleShown &&
      bridgeBlasts.length === 0
    ) {
      showBridgeRubble();
    }
    for (let i = bridgeChunks.length - 1; i >= 0; i--) {
      const c = bridgeChunks[i];
      if (c.settled) {
        c.mesh.position.y = 0.07 + Math.sin(time * 2 + c.phase) * 0.02;
        c.mesh.rotation.y += dt * 0.05;
        continue;
      }
      c.vy -= 9 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += dt * 3;
      c.mesh.rotation.z += dt * 2;
      if (c.mesh.position.y <= 0.07) {
        c.mesh.position.y = 0.07;
        c.settled = true;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Bridge cutscene
  //
  // A short, skippable in-engine cinematic: the grunt walks to the middle of
  // the span, arms the detonator, the charge walks the bridge and the camera
  // comes back. Any key or click jumps straight to the explosion.
  // ---------------------------------------------------------------------------

  const BRIDGE_CUT_WALK = 2.05;
  const BRIDGE_CUT_PRESS = 3.05;
  const BRIDGE_CUT_BLAST = 3.55;
  const BRIDGE_CUT_RETURN = 5.75;
  const BRIDGE_CUT_END = 7.2;
  const BRIDGE_CUT_ZOOM = 1.6;
  const BRIDGE_CUT_FOCUS_Z = 321;

  function cutEase(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function updateBridgeCut(dt) {
    if (!bridgeCut) return;
    bridgeCut.t += dt;
    time += dt;
    const t = bridgeCut.t;

    const g = bridgeGrunt;
    if (g && !g.dead) {
      const w = cutEase(t / BRIDGE_CUT_WALK);
      const z = 326.5 + (318.5 - 326.5) * w;
      g.x = 0;
      g.z = z;
      g.mesh.position.set(0, 0, z);
      const stride =
        t < BRIDGE_CUT_WALK ? Math.abs(Math.sin(t * 10)) * 0.055 : 0;
      const hop =
        t > BRIDGE_CUT_PRESS && t < BRIDGE_CUT_PRESS + 0.45
          ? Math.sin(((t - BRIDGE_CUT_PRESS) / 0.45) * Math.PI) * 0.17
          : 0;
      g.mesh.position.y = stride + hop;
      if (bridgeRemote) {
        // He lifts the remote and points the antenna at the player.
        const raise = cutEase((t - 2.15) / 0.5);
        bridgeRemote.rotation.x = 0.3 + 0.45 * raise;
      }
    }

    if (bridgeButtonMat) {
      const armed = t > 2.0 && t < BRIDGE_CUT_BLAST;
      const on = armed && Math.sin(t * 16) > 0;
      bridgeButtonMat.emissive.setHex(on ? 0xff3838 : 0x5a0c0c);
      if (bridgeLight) bridgeLight.intensity = armed ? (on ? 6 : 1.2) : 0.5;
    }
    if (t > 2.0 && t < BRIDGE_CUT_BLAST) {
      const beat = Math.floor((t - 2.0) / 0.4);
      if (beat !== bridgeBeep) {
        bridgeBeep = beat;
        tone("beep");
      }
    }

    if (!bridgeCut.blown && t >= BRIDGE_CUT_BLAST) {
      bridgeCut.blown = true;
      explodeBridge();
      bridgeShake = 1.25;
      if (bridgeButtonMat) bridgeButtonMat.emissive.setHex(0x5a0c0c);
    }
    if (bridgeShake > 0) bridgeShake = Math.max(0, bridgeShake - dt * 1.25);

    // The blast chain runs at half speed for the first second of the hit.
    const slow = bridgeCut.blown && t < BRIDGE_CUT_BLAST + 1.0 ? 0.45 : 1;
    updateBridgeFx(dt * slow);

    if (t >= BRIDGE_CUT_END) endBridgeCut();
  }

  function skipBridgeCut() {
    if (!bridgeCut) return;
    if (!bridgeCut.blown) {
      bridgeCut.blown = true;
      explodeBridge();
      bridgeShake = 1;
    }
    endBridgeCut();
  }

  function endBridgeCut() {
    if (!bridgeCut) return;
    const blown = bridgeCut.blown;
    bridgeCut = null;
    bridgeShake = 0;
    bridgeBeep = -1;
    bridgeLight = null;
    keys.clear();
    mouseDown = false;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    player.invuln = Math.max(player.invuln, 1.0);
    if (blown) {
      // Whatever the player skipped past still lands: no pending booms behind
      // the rubble, and no bridge pieces missing from the water.
      bridgeBlasts.length = 0;
      if (bridgeChunks.length === 0) spawnBridgeDebris();
      showBridgeRubble();
    }
  }

  // ---------------------------------------------------------------------------
  // Sentinel spawn cutscene
  //
  // The hall opens on the aftermath: the player salvages a shield from the
  // fallen, the Sentinel drops in, and its opening shockwave shatters the
  // shield before the fight starts.
  // ---------------------------------------------------------------------------

  const SENT_PICK = 2.2;
  const SENT_PICK_END = 3.4;
  const SENT_DROP_START = 4.6;
  const SENT_DROP_END = 6.0;
  const SENT_WAVE_START = 6.2;
  const SENT_HIT = 6.9;
  const SENT_RETURN = 8.8;
  const SENT_END = 9.8;

  function removeSentinelProps() {
    for (let i = 0; i < sentinelProps.length; i++) {
      scene.remove(sentinelProps[i]);
    }
    sentinelProps.length = 0;
  }

  function addSentinelProp(obj) {
    scene.add(obj);
    sentinelProps.push(obj);
    return obj;
  }

  function makeCorpse(x, z, rot, tint) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.42, 1.7),
      new THREE.MeshLambertMaterial({ color: tint, emissive: 0x080a0d })
    );
    body.position.y = 0.21;
    g.add(body);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.4, 0.46),
      new THREE.MeshLambertMaterial({ color: 0x8a7a6a, emissive: 0x0a0806 })
    );
    head.position.set(0, 0.24, 0.98);
    g.add(head);
    g.position.set(x, 0, z);
    g.rotation.set(0, rot, 0.06);
    return addSentinelProp(g);
  }

  function makeGroundShield(x, z, rot) {
    const g = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.5, 0.12),
      new THREE.MeshLambertMaterial({ color: 0x8fa3b8, emissive: 0x0a1016 })
    );
    g.add(board);
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 1.66, 0.07),
      new THREE.MeshLambertMaterial({ color: 0x5b6b7c, emissive: 0x080c10 })
    );
    rim.position.z = -0.07;
    g.add(rim);
    const boss = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xd9e6f2, emissive: 0x223040 })
    );
    boss.position.z = 0.08;
    g.add(boss);
    g.position.set(x, 0.12, z);
    g.rotation.set(-Math.PI / 2, rot, 0);
    g.userData.gx = x;
    g.userData.gz = z;
    g.userData.baseRot = rot;
    return addSentinelProp(g);
  }

  function sentinelShieldTarget() {
    const yaw = player.yaw || 0;
    const lx = -Math.cos(yaw) * 0.82;
    const lz = Math.sin(yaw) * 0.82;
    const fx = Math.sin(yaw) * 0.16;
    const fz = Math.cos(yaw) * 0.16;
    return { x: player.x + lx + fx, z: player.z + lz + fz };
  }

  function createSentinelRing() {
    const geo = new THREE.RingGeometry(0.55, 0.72, 48);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9fd0ff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(BOSS_POS.x, 0.55, BOSS_POS.z);
    scene.add(mesh);
    sentinelWaveRing = mesh;
  }

  function startSentinelCut() {
    sentinelCut = { t: 0, dropped: false, hit: false };
    sentinelCutDone = true;
    sentinelShake = 0;
    keys.clear();
    mouseDown = false;
    banner = null;
    const bz = BOSS_POS.z;
    makeCorpse(-9, bz - 9.5, 0.6, 0x4a4f57);
    makeCorpse(-5.2, bz - 11.2, -0.7, 0x5a3f3f);
    makeCorpse(6.4, bz - 9.2, 2.4, 0x4a4f57);
    makeCorpse(2.2, bz - 12.1, 1.2, 0x464b52);
    sentinelShield = makeGroundShield(-6.8, bz - 10.1, 0.3);
    makeGroundShield(5.6, bz - 10.0, -0.5);
    makeGroundShield(-2.4, bz - 11.4, 1.9);
    sentinelBoss = spawnEnemy(BOSS_TYPE, BOSS_POS.x, BOSS_POS.z);
    if (sentinelBoss && level2) {
      sentinelBoss.warlord = true;
      applyWarlordLook();
      sentinelBoss.hp = 400;
      sentinelBoss.maxHp = 400;
      sentinelBoss.wjCd = 4;
      sentinelBoss.doomT = 0;
      sentinelBoss.doomHp = 0;
      sentinelBoss.stunT = 0;
      sentinelBoss.bossGuarded = false;
    }
    if (sentinelBoss) {
      sentinelBoss.dormant = true;
      sentinelBoss.area = LEVEL_AREAS.length - 1;
      sentinelBoss.homeRoom = "boss";
      sentinelBoss.mesh.position.set(BOSS_POS.x, 46, BOSS_POS.z);
      sentinelBoss.mesh.visible = false;
    }
    tone("summon");
  }

  function shatterSentinelShield() {
    if (!sentinelCut || sentinelCut.hit) return;
    sentinelCut.hit = true;
    if (sentinelShield) {
      scene.remove(sentinelShield);
      sentinelShield = null;
    }
    if (sentinelWaveRing) {
      scene.remove(sentinelWaveRing);
      sentinelWaveRing.geometry.dispose();
      sentinelWaveRing.material.dispose();
      sentinelWaveRing = null;
    }
    sentinelShake = 1.2;
    screenFlash = Math.max(screenFlash, 0.7);
    burst(player.x, 1.1, player.z, "#cfdfee", 6, 16, 22);
    burst(player.x, 1.1, player.z, "#8fa3b8", 5, 13, 16);
    tone("shield");
    const dx = player.x - BOSS_POS.x;
    const dz = player.z - BOSS_POS.z;
    const d = Math.hypot(dx, dz) || 1;
    const room = ROOM_BY_ID["boss"];
    player.x = clamp(player.x + (dx / d) * 1.8, room.minX + 1.5, room.maxX - 1.5);
    player.z = clamp(player.z + (dz / d) * 1.8, room.minZ + 1.5, room.maxZ - 1.5);
  }

  function updateSentinelCut(dt) {
    if (!sentinelCut) return;
    sentinelCut.t += dt;
    time += dt;
    const t = sentinelCut.t;
    const bz = BOSS_POS.z;

    if (sentinelShield) {
      const target = sentinelShieldTarget();
      if (t < SENT_PICK) {
        sentinelShield.position.set(
          sentinelShield.userData.gx,
          0.12,
          sentinelShield.userData.gz
        );
      } else if (t < SENT_PICK_END) {
        const k = cutEase((t - SENT_PICK) / (SENT_PICK_END - SENT_PICK));
        sentinelShield.position.set(
          sentinelShield.userData.gx +
            (target.x - sentinelShield.userData.gx) * k,
          0.12 + 0.95 * k,
          sentinelShield.userData.gz +
            (target.z - sentinelShield.userData.gz) * k
        );
        sentinelShield.rotation.set(
          -Math.PI / 2 + (Math.PI / 2 + 0.06) * k,
          sentinelShield.userData.baseRot +
            (player.yaw - Math.PI / 2 - sentinelShield.userData.baseRot) * k,
          0
        );
      } else {
        sentinelShield.position.set(target.x, 1.05, target.z);
        sentinelShield.rotation.set(0.06, player.yaw - Math.PI / 2, 0);
      }
    }

    if (sentinelBoss && !sentinelBoss.dead) {
      if (t >= SENT_DROP_START && t < SENT_DROP_END) {
        if (sentinelBoss.mesh.visible === false) {
          sentinelBoss.mesh.visible = true;
          tone("wave");
        }
        const k = cutEase(
          (t - SENT_DROP_START) / (SENT_DROP_END - SENT_DROP_START)
        );
        sentinelBoss.mesh.position.set(BOSS_POS.x, 46 * (1 - k), BOSS_POS.z);
      } else if (t >= SENT_DROP_END) {
        sentinelBoss.mesh.position.set(BOSS_POS.x, 0, BOSS_POS.z);
        if (!sentinelCut.dropped) {
          sentinelCut.dropped = true;
          sentinelShake = 1.5;
          screenFlash = Math.max(screenFlash, 0.55);
          tone("explode");
          burst(BOSS_POS.x, 1.2, BOSS_POS.z, "#8fc0ff", 8, 18, 26);
          spawnShockwave(BOSS_POS.x, BOSS_POS.z, 9, 0x8fc0ff, 0.55);
        }
      }
    }

    if (sentinelCut.dropped && !sentinelCut.hit) {
      if (!sentinelWaveRing && t >= SENT_WAVE_START) {
        createSentinelRing();
        tone("shockwave");
      }
      if (sentinelWaveRing) {
        const d = Math.hypot(player.x - BOSS_POS.x, player.z - BOSS_POS.z);
        const k = clamp(
          (t - SENT_WAVE_START) / (SENT_HIT - SENT_WAVE_START),
          0,
          1
        );
        const reach = 1.2 + (d + 0.9) * k;
        sentinelWaveRing.scale.setScalar(reach / 0.72);
        sentinelWaveRing.material.opacity = 0.95 - 0.35 * k;
      }
    }
    if (!sentinelCut.hit && t >= SENT_HIT) shatterSentinelShield();

    if (sentinelShake > 0) {
      sentinelShake = Math.max(0, sentinelShake - dt * 1.3);
    }
    if (t >= SENT_END) endSentinelCut();
  }

  function skipSentinelCut() {
    if (!sentinelCut) return;
    if (sentinelBoss) sentinelBoss.mesh.position.set(BOSS_POS.x, 0, BOSS_POS.z);
    endSentinelCut();
  }

  function endSentinelCut() {
    if (!sentinelCut) return;
    sentinelCut = null;
    sentinelShake = 0;
    removeSentinelProps();
    if (sentinelShield) {
      scene.remove(sentinelShield);
      sentinelShield = null;
    }
    if (sentinelWaveRing) {
      scene.remove(sentinelWaveRing);
      sentinelWaveRing.geometry.dispose();
      sentinelWaveRing.material.dispose();
      sentinelWaveRing = null;
    }
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    keys.clear();
    mouseDown = false;
    player.invuln = Math.max(player.invuln, 1.6);
    if (sentinelBoss && !sentinelBoss.dead) {
      sentinelBoss.mesh.visible = true;
      sentinelBoss.mesh.position.set(BOSS_POS.x, 0, BOSS_POS.z);
      sentinelBoss.dormant = false;
    }
    const i = LEVEL_AREAS.length - 1;
    const area = LEVEL_AREAS[i];
    for (let k = 0; k < 4; k++) {
      const pt = randomRoomPoint(area.room, 5);
      markers.push({
        x: pt.x,
        z: pt.z,
        type: pickType(11),
        timer: 0.7 + k * 0.25,
        area: i,
      });
    }
    banner = { text: "THE SENTINEL", timer: 2.0, color: "#7fb4ff" };
    tone("wave");
  }

  // ---------------------------------------------------------------------------
  // Exit-door cutscene
  //
  // The Sentinel is down: a sealed door at the far end of the hall grinds open
  // and the player walks through it into level 2.
  // ---------------------------------------------------------------------------

  const DOOR_OPEN_START = 1.0;
  const DOOR_OPEN_END = 2.6;
  const DOOR_WALK_START = 2.8;
  const DOOR_WALK_END = 5.6;
  const DOOR_FADE_START = 5.8;
  const DOOR_END = 6.9;

  function doorZ() {
    return BOSS_POS.z + 13.0;
  }

  function buildDoorProp() {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshLambertMaterial({
      color: 0x39455a,
      emissive: 0x0a1018,
    });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.0, 0.9), frameMat);
    leftP.position.set(-2.4, 3.0, 0);
    g.add(leftP);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.0, 0.9), frameMat);
    rightP.position.set(2.4, 3.0, 0);
    g.add(rightP);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.2, 0.9), frameMat);
    lintel.position.set(0, 5.4, 0);
    g.add(lintel);
    const panelMat = new THREE.MeshLambertMaterial({
      color: 0x6a5842,
      emissive: 0x120c06,
    });
    const left = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.8, 0.35), panelMat);
    left.position.set(-1.02, 2.4, 0.12);
    g.add(left);
    const right = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.8, 0.35), panelMat);
    right.position.set(1.02, 2.4, 0.12);
    g.add(right);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xcfeaff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 4.6), glowMat);
    glow.position.set(0, 2.4, 0);
    g.add(glow);
    const light = new THREE.PointLight(0xcfeaff, 0, 16);
    light.position.set(0, 2.8, 1.6);
    g.add(light);
    g.position.set(0, 0, doorZ());
    g.scale.setScalar(1.9);
    scene.add(g);
    doorProp = {
      group: g,
      left: left,
      right: right,
      glow: glowMat,
      light: light,
      baseL: -1.02,
      baseR: 1.02,
    };
  }

  function startDoorCut() {
    if (doorCut || doorCutShown) return;
    doorCut = { t: 0, fromX: player.x, fromZ: player.z, opened: false };
    doorCutShown = true;
    keys.clear();
    mouseDown = false;
    // Sweep up any shards the Sentinel dropped so the transition costs nothing.
    for (let i = shardPickups.length - 1; i >= 0; i--) {
      shards += 1;
      scene.remove(shardPickups[i].mesh);
      shardPickups.splice(i, 1);
    }
    buildDoorProp();
    tone("cool");
  }

  function updateDoorCut(dt) {
    if (!doorCut) return;
    doorCut.t += dt;
    time += dt;
    const t = doorCut.t;
    if (doorProp) {
      const k = cutEase(
        (t - DOOR_OPEN_START) / (DOOR_OPEN_END - DOOR_OPEN_START)
      );
      doorProp.left.position.x = doorProp.baseL - 1.45 * k;
      doorProp.right.position.x = doorProp.baseR + 1.45 * k;
      doorProp.glow.opacity = 0.85 * k;
      doorProp.light.intensity = 10 * k;
      if (!doorCut.opened && k > 0.02) {
        doorCut.opened = true;
        tone("shield");
        burst(0, 1.2, doorZ() - 0.6, "#cfeaff", 3, 9, 10);
      }
    }
    if (t > DOOR_WALK_START) {
      const k = cutEase(
        (t - DOOR_WALK_START) / (DOOR_WALK_END - DOOR_WALK_START)
      );
      player.x = doorCut.fromX * (1 - k);
      player.z = doorCut.fromZ + (doorZ() - 1.0 - doorCut.fromZ) * k;
      player.yaw = 0;
      player.aimX = 0;
      player.aimZ = 1;
    }
    doorFade = clamp(
      (t - DOOR_FADE_START) / (DOOR_END - 0.25 - DOOR_FADE_START),
      0,
      1
    );
    if (t >= DOOR_END) endDoorCut(true);
  }

  function skipDoorCut() {
    endDoorCut(true);
  }

  function endDoorCut(goNext) {
    if (!doorCut) return;
    doorCut = null;
    doorFade = 0;
    if (doorProp) {
      scene.remove(doorProp.group);
      doorProp = null;
    }
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    keys.clear();
    mouseDown = false;
    if (goNext) startLevel2();
  }

  function sealAmbushGates(open) {
    // Ambush gates stay open: the player can always back out of a fight.
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (!g.ambushGate) continue;
      g.open = true;
      g.opening = false;
      g.t = 0;
      g.mesh.visible = false;
      g.mesh.position.y = 1.6;
    }
    buildNav();
  }

  // The exit gate sits at z 592: anything spawned south of it would be stuck
  // behind the bars, so ambush spawns are pulled back into the room.
  const AMBUSH_GATE_Z = 592;

  function ambushPoint() {
    for (let i = 0; i < 40; i++) {
      const pt = randomRoomPoint("d5", 3);
      if (pt.z < AMBUSH_GATE_Z - 5) return pt;
    }
    const r = ROOM_BY_ID["d5"];
    return { x: r.x, z: AMBUSH_GATE_Z - 7 };
  }

  function pullBehindGate() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || !e.ambush) continue;
      if (e.z <= AMBUSH_GATE_Z - 3) continue;
      const pt = ambushPoint();
      burst(e.x, 1, e.z, "#ffe08a", 4, 8, 8);
      e.x = pt.x;
      e.z = pt.z;
      e.mesh.position.set(pt.x, e.mesh.position.y, pt.z);
      burst(pt.x, 1, pt.z, "#86d9ff", 4, 8, 8);
      tone("summon");
    }
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      if (!m.ambush) continue;
      if (m.z <= AMBUSH_GATE_Z - 3) continue;
      const pt = ambushPoint();
      m.x = pt.x;
      m.z = pt.z;
    }
  }

  function updateDungeonAmbush(dt) {
    if (dungeonAmbush === 0) {
      if (!roomContains("d5", player.x, player.z)) return;
      dungeonAmbush = 1;
      dungeonTimer = 20;
      sealAmbushGates(false);
      for (let k = 0; k < 5; k++) {
        const pt = ambushPoint();
        markers.push({
          x: pt.x,
          z: pt.z,
          type: pickType(9),
          timer: 0.4 + k * 0.18,
          area: -1,
          ambush: true,
        });
      }
      banner = { text: "THE WAY SEALS", timer: 1.8, color: "#ff8a8a" };
      tone("explode");
    } else if (dungeonAmbush === 1) {
      pullBehindGate();
      let alive = 0;
      for (let i = 0; i < enemies.length; i++) {
        if (!enemies[i].dead && enemies[i].ambush) alive++;
      }
      for (let i = 0; i < markers.length; i++) {
        if (markers[i].ambush) alive++;
      }
      dungeonTimer -= dt;
      if (alive === 0 || dungeonTimer <= 0) {
        dungeonAmbush = 2;
        sealAmbushGates(true);
        banner = { text: "THE DOOR OPENS", timer: 1.8, color: C.gold };
        tone("cool");
      }
    }
  }

  function gunInRange() {
    if (!gunTurret || gunTurret.mounted || gunTurret.carried) return false;
    const dx = player.x - gunTurret.x;
    const dz = player.z - gunTurret.z;
    return dx * dx + dz * dz <= 5.5 * 5.5;
  }

  function tryInteract() {
    // While carrying the gun on your back you cannot man it (interact does nothing).
    if (gunInRange()) {
      // Man it: a placed gun stands back up where it lies.
      gunTurret.mounted = true;
      gunTurret.placed = false;
      gunTurret.mesh.rotation.set(0, 0, 0);
      gunTurret.mesh.position.set(gunTurret.x, 0, gunTurret.z);
      player.invuln = Math.max(player.invuln, 0.3);
      tone("cool");
      return true;
    }
    const portal = portalNear();
    if (portal) {
      usePortal(portal);
      return true;
    }
    return false;
  }

  function portalNear() {
    if (portalCd > 0) return null;
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (!g.portal || !g.mesh.visible || g.open) continue;
      const dx = player.x - g.x;
      const dz = player.z - g.z;
      if (dx * dx + dz * dz < 12) return g;
    }
    return null;
  }

  function usePortal(g) {
    if (!g || portalCd > 0) return false;
    portalCd = 0.8;
    burst(player.x, 1, player.z, "#bfe9ff", 4, 10, 10);
    player.x = g.tx;
    player.z = g.tz;
    player.dashTime = 0;
    player.invuln = Math.max(player.invuln, 0.8);
    // Nothing may be waiting on the other side of a door: shove nearby enemies
    // clear of the arrival point.
    for (let di = 0; di < enemies.length; di++) {
      const de = enemies[di];
      if (de.dead) continue;
      const ddx = de.x - player.x;
      const ddz = de.z - player.z;
      const dd = Math.hypot(ddx, ddz);
      if (dd > 7 || dd < 1e-3) continue;
      const push = 7 - dd + 0.6;
      let nx = de.x + (ddx / dd) * push;
      let nz = de.z + (ddz / dd) * push;
      if (circleWallHit(nx, nz, de.r)) {
        nx = player.x - (ddx / dd) * 7.5;
        nz = player.z - (ddz / dd) * 7.5;
      }
      if (!circleWallHit(nx, nz, de.r)) {
        de.x = nx;
        de.z = nz;
        de.mesh.position.set(nx, de.mesh.position.y, nz);
      }
      de.aggroT = 0;
      de.dormant = true;
    }
    burst(player.x, 1, player.z, "#dff3ff", 4, 10, 10);
    snapCamera();
    tone("cool");
    return true;
  }

  function randomRoomPoint(id, margin) {
    const r = ROOM_BY_ID[id];
    for (let i = 0; i < 60; i++) {
      const x = rand(r.minX + margin, r.maxX - margin);
      const z = rand(r.minZ + margin, r.maxZ - margin);
      if (!walkableAt(x, z)) continue;
      if (navBlocked[navIndexAt(x, z)]) continue;
      return { x, z };
    }
    return { x: r.x, z: r.z };
  }

  // Wave 3 is an arena lock: walking towards room 4 slams a gate down across
  // the corridor, summons the wave, and the gate lifts once the room is empty.
  function updateArenaGate() {
    const g = ARENA_GATE;
    if (!g) return;
    if (!arenaGateSummoned) {
      if (
        areaIndex === 3 &&
        player.z < g.z - 1 &&
        Math.abs(player.x - g.x) < 18 &&
        g.z - player.z < 11
      ) {
        arenaGateSummoned = true;
        g.open = false;
        g.opening = false;
        g.t = 0;
        g.mesh.visible = true;
        g.mesh.position.y = 1.6;
        buildNav();
        areaActive = true;
        startWave(3);
        burst(g.x, 1, g.z, "#bfe9ff", 5, 10, 12);
        tone("shield");
        banner = {
          text: "THE WAY SEALS  ·  WAVE 3",
          timer: 2.2,
          color: "#ffb36b",
        };
        return;
      }
    } else if (!g.open && areaEnemiesLeft(3) === 0) {
      g.open = true;
      g.opening = true;
      g.t = 0;
      buildNav();
      burst(g.x, 1.2, g.z, "#dfefff", 4, 8, 10);
      tone("cool");
      banner = { text: "THE GATE OPENS", timer: 1.8, color: C.gold };
    }
  }

  function sealBranchGate(gate, open) {
    if (!gate) return;
    gate.open = open;
    gate.opening = false;
    gate.t = 0;
    gate.mesh.visible = !open;
    gate.mesh.position.y = 1.6;
    buildNav();
  }

  function branchAmbushLeft(i) {
    let alive = 0;
    for (let k = 0; k < enemies.length; k++) {
      if (!enemies[k].dead && enemies[k].branch === i) alive++;
    }
    for (let k = 0; k < markers.length; k++) {
      if (markers[k].branch === i) alive++;
    }
    return alive;
  }

  function pointsAroundPlayer(n) {
    const out = [];
    for (let k = 0; k < n; k++) {
      let pt = null;
      for (let t = 0; t < 30 && !pt; t++) {
        const a = Math.random() * TAU;
        const r = 2.6 + Math.random() * 3.4;
        const x = player.x + Math.cos(a) * r;
        const z = player.z + Math.sin(a) * r;
        if (walkableAt(x, z)) pt = { x: x, z: z };
      }
      out.push(pt || { x: player.x, z: player.z });
    }
    return out;
  }

  function updateBranchAmbush() {
    for (let i = 0; i < LEVEL_BRANCHES.length; i++) {
      const b = LEVEL_BRANCHES[i];
      if (b.done) {
        if (!b.cleared && branchAmbushLeft(i) === 0) {
          b.cleared = true;
          sealBranchGate(b.gate, true);
          banner = { text: "THE WAY OPENS", timer: 1.6, color: C.gold };
          tone("cool");
        }
        continue;
      }
      const inside = roomContains(b.room, player.x, player.z);
      if (b.onExit) {
        // The trap springs once you turn around and leave the sub-dungeon.
        if (inside) {
          b.armed = true;
          continue;
        }
        if (!b.armed) continue;
      } else if (!inside) {
        continue;
      }
      b.done = true;
      b.cleared = false;
      sealBranchGate(b.gate, false);
      const typeWave = Math.max(1, wave);
      const around = b.onExit ? pointsAroundPlayer(b.count) : [];
      for (let k = 0; k < b.count; k++) {
        const pt = b.onExit ? around[k] : randomRoomPoint(b.room, 2.4);
        markers.push({
          x: pt.x,
          z: pt.z,
          type: pickType(typeWave),
          timer: 0.4 + k * 0.16,
          area: b.area,
          branch: i,
        });
      }
      banner = {
        text: b.onExit ? "AMBUSH  ·  BEHIND YOU" : "AMBUSH  ·  SUB-DUNGEON",
        timer: 1.6,
        color: "#ff8a8a",
      };
      tone("wave");
    }
  }

  // Smashable pots and their pottery. The shards are pure decoration: they
  // settle, and the player can nudge them around.
  const POT_GEO = new THREE.CylinderGeometry(0.58, 0.44, 1.15, 8);
  const POT_MAT = new THREE.MeshLambertMaterial({
    color: 0x9c5a33,
    emissive: 0x201008,
  });
  const SHARD_GEO = new THREE.BoxGeometry(0.22, 0.07, 0.28);
  const SHARD_MAT = new THREE.MeshLambertMaterial({
    color: 0x8a4a28,
    emissive: 0x1a0c06,
  });
  const pots = [];
  const pottery = [];

  function spawnPot(x, z) {
    const m = new THREE.Mesh(POT_GEO, POT_MAT);
    m.position.set(x, 0.58, z);
    m.rotation.y = Math.random() * TAU;
    scene.add(m);
    pots.push({ x: x, z: z, r: 0.78, mesh: m, dead: false });
  }

  function clearPots() {
    for (let i = 0; i < pots.length; i++) scene.remove(pots[i].mesh);
    pots.length = 0;
    for (let i = 0; i < pottery.length; i++) scene.remove(pottery[i].mesh);
    pottery.length = 0;
  }

  const SHARD_GEM_GEO = new THREE.OctahedronGeometry(0.26, 0);
  const SHARD_GEM_MAT = new THREE.MeshLambertMaterial({
    color: 0xff9ae6,
    emissive: 0xb02a86,
  });
  const SHARD_HALO_GEO = new THREE.SphereGeometry(0.5, 10, 8);
  const SHARD_HALO_MAT = new THREE.MeshBasicMaterial({
    color: 0xff7ad9,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shardPickups = [];

  const LOGBOOK_GEO = new THREE.BoxGeometry(0.5, 0.62, 0.16);
  const LOGBOOK_MAT = new THREE.MeshLambertMaterial({
    color: 0xffd95e,
    emissive: 0x6a4a00,
  });
  const logbookDrops = [];

  function spawnLogbook(type, x, z) {
    const m = new THREE.Mesh(LOGBOOK_GEO, LOGBOOK_MAT);
    m.position.set(x, 0.6, z);
    m.rotation.y = Math.random() * TAU;
    scene.add(m);
    logbookDrops.push({ x: x, z: z, type: type, mesh: m, t: Math.random() * TAU });
  }

  function clearLogbooks() {
    for (let i = 0; i < logbookDrops.length; i++) scene.remove(logbookDrops[i].mesh);
    logbookDrops.length = 0;
  }

  function updateLogbooks(dt) {
    for (let i = logbookDrops.length - 1; i >= 0; i--) {
      const lb = logbookDrops[i];
      lb.t += dt;
      lb.mesh.position.y = 0.6 + Math.sin(lb.t * 2.6) * 0.1;
      lb.mesh.rotation.y += dt * 2;
      const dx = player.x - lb.x;
      const dz = player.z - lb.z;
      if (dx * dx + dz * dz > 1.4 * 1.4) continue;
      logbooks[lb.type] = true;
      saveLogbooks();
      scene.remove(lb.mesh);
      logbookDrops.splice(i, 1);
      burst(lb.x, 0.8, lb.z, "#ffd95e", 6, 12, 10);
      tone("cool");
      banner = {
        text: "LOGBOOK  ·  " + lb.type.toUpperCase(),
        timer: 1.8,
        color: C.gold,
      };
    }
  }

  function spawnShardPickup(x, z) {
    const m = new THREE.Mesh(SHARD_GEM_GEO, SHARD_GEM_MAT);
    m.position.set(x, 0.55, z);
    m.scale.set(0.8, 1.3, 0.8);
    m.rotation.y = Math.random() * TAU;
    const halo = new THREE.Mesh(SHARD_HALO_GEO, SHARD_HALO_MAT);
    halo.position.y = 0.0;
    m.add(halo);
    m.userData.halo = halo;
    scene.add(m);
    shardPickups.push({ x: x, z: z, mesh: m, t: Math.random() * TAU });
  }

  function clearShardPickups() {
    for (let i = 0; i < shardPickups.length; i++) scene.remove(shardPickups[i].mesh);
    shardPickups.length = 0;
  }

  function updateShards(dt) {
    for (let i = shardPickups.length - 1; i >= 0; i--) {
      const s = shardPickups[i];
      s.t += dt;
      s.mesh.position.y = 0.55 + Math.sin(s.t * 2.4) * 0.12;
      s.mesh.rotation.y += dt * 2.2;
      if (s.mesh.userData.halo) {
        const k = 0.85 + 0.25 * Math.sin(s.t * 3.4);
        s.mesh.userData.halo.scale.setScalar(k);
        s.mesh.userData.halo.material.opacity = 0.18 + 0.14 * (k - 0.6);
      }
      const dx = player.x - s.x;
      const dz = player.z - s.z;
      if (dx * dx + dz * dz < 1.2 * 1.2) {
        shards += 1;
        burst(s.x, 0.7, s.z, "#ff9ae6", 5, 10, 8);
        burst(s.x, 0.7, s.z, "#ffffff", 2, 5, 4);
        tone("cool");
        scene.remove(s.mesh);
        shardPickups.splice(i, 1);
        persistBest();
        banner = { text: "SHARD  ·  " + shards, timer: 1.0, color: "#ff9ae6" };
      }
    }
  }

  let potDryStreak = 0;

  const CHEST_GEO = new THREE.BoxGeometry(1.15, 0.78, 0.85);
  const CHEST_MAT = new THREE.MeshLambertMaterial({
    color: 0x8a5a2a,
    emissive: 0x2a1405,
  });
  const CHEST_LID_GEO = new THREE.BoxGeometry(1.2, 0.18, 0.9);
  const CHEST_LID_MAT = new THREE.MeshLambertMaterial({
    color: 0xffcf6a,
    emissive: 0x4a3208,
  });
  const chests = [];

  function spawnChest(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(CHEST_GEO, CHEST_MAT);
    body.position.y = 0.39;
    g.add(body);
    const lid = new THREE.Mesh(CHEST_LID_GEO, CHEST_LID_MAT);
    lid.position.set(0, 0.82, -0.02);
    g.add(lid);
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * TAU;
    scene.add(g);
    chests.push({ x: x, z: z, mesh: g, lid: lid, opened: false, t: 0 });
  }

  function clearChests() {
    for (let i = 0; i < chests.length; i++) scene.remove(chests[i].mesh);
    chests.length = 0;
  }

  function chestNear() {
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.opened) continue;
      const dx = player.x - c.x;
      const dz = player.z - c.z;
      if (dx * dx + dz * dz < 2.2 * 2.2) return c;
    }
    return null;
  }

  function openChest(c) {
    if (!c || c.opened) return;
    c.opened = true;
    c.lid.position.y = 1.15;
    c.lid.rotation.x = -0.9;
    const n = 2 + ((Math.random() * 2) | 0);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + Math.random() * 0.4;
      spawnShardPickup(c.x + Math.cos(a) * 1.1, c.z + Math.sin(a) * 1.1);
    }
    burst(c.x, 2.2, c.z, "#ffd95e", 6, 14, 10);
    tone("cool");
    banner = { text: "CHEST  ·  " + n + " SHARDS", timer: 1.8, color: C.gold };
  }

  function updateChests(dt) {
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.opened) continue;
      c.t += dt;
      c.lid.position.y = 0.82 + Math.sin(c.t * 2.2) * 0.03;
    }
  }

  function smashPot(p) {
    if (p.dead) return;
    p.dead = true;
    scene.remove(p.mesh);
    burst(p.x, 0.7, p.z, "#c98a5a", 3, 7, 8);
    tone("body");
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(SHARD_GEO, SHARD_MAT);
      const a = Math.random() * TAU;
      const sp = rand(1.2, 3.0);
      m.position.set(p.x + rand(-0.2, 0.2), 0.06, p.z + rand(-0.2, 0.2));
      m.rotation.set(rand(-0.3, 0.3), Math.random() * TAU, rand(-0.3, 0.3));
      scene.add(m);
      pottery.push({
        x: m.position.x,
        z: m.position.z,
        vx: Math.cos(a) * sp,
        vz: Math.sin(a) * sp,
        mesh: m,
        life: 26,
      });
    }
    while (pottery.length > 64) {
      const old = pottery.shift();
      scene.remove(old.mesh);
    }
    // One shard in ten.
    potDryStreak++;
    if (potDryStreak >= 30 || Math.random() < 0.05) {
      potDryStreak = 0;
      spawnShardPickup(p.x, p.z);
    }
  }

  function updatePots(dt) {
    for (let i = 0; i < pots.length; i++) {
      const p = pots[i];
      if (p.dead) continue;
      let hit = false;
      for (let b = 0; b < pbullets.length; b++) {
        const bl = pbullets[b];
        if (bl.dead) continue;
        const rr = p.r + (bl.r || 0.2);
        const dx = bl.x - p.x;
        const dz = bl.z - p.z;
        if (dx * dx + dz * dz < rr * rr) {
          bl.dead = true;
          hit = true;
          break;
        }
      }
      if (!hit && swordArcT > 0) {
        const dx = p.x - player.x;
        const dz = p.z - player.z;
        const d = Math.hypot(dx, dz) || 1;
        const range = WEAPONS.sword.range + 0.6;
        const cosHalf = Math.cos(WEAPONS.sword.cone / 2);
        if (d <= range && (dx * player.aimX + dz * player.aimZ) / d >= cosHalf) {
          hit = true;
        }
      }
      if (hit) smashPot(p);
    }
    for (let i = pots.length - 1; i >= 0; i--) {
      if (pots[i].dead) pots.splice(i, 1);
    }
    for (let i = pottery.length - 1; i >= 0; i--) {
      const s = pottery[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        pottery.splice(i, 1);
        continue;
      }
      const pdx = s.x - player.x;
      const pdz = s.z - player.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < player.r + 0.45 && pd > 0.0001) {
        s.vx = (pdx / pd) * 2.6;
        s.vz = (pdz / pd) * 2.6;
      }
      const f = Math.max(0, 1 - dt * 5);
      s.vx *= f;
      s.vz *= f;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      if (circleWallHit(s.x, s.z, 0.12)) {
        s.vx *= -0.4;
        s.vz *= -0.4;
        s.x -= s.vx * dt;
        s.z -= s.vz * dt;
      }
      s.mesh.position.x = s.x;
      s.mesh.position.z = s.z;
    }
  }

  // Dormant enemies drift around where they were placed instead of standing
  // frozen. They stay inside their room and never wander through a wall.
  function wanderEnemy(e, dt) {
    e.wanderT = (e.wanderT || 0) - dt;
    if (e.wanderT <= 0) {
      e.wanderT = rand(1.2, 3.4);
      const a = Math.random() * TAU;
      e.wanderDx = Math.cos(a);
      e.wanderDz = Math.sin(a);
      e.wanderMoving = Math.random() < 0.6;
    }
    if (!e.wanderMoving) return;
    const spd = 1.1;
    const nx = e.x + e.wanderDx * spd * dt;
    const nz = e.z + e.wanderDz * spd * dt;
    if (circleWallHit(nx, nz, e.r)) {
      e.wanderT = 0;
      return;
    }
    const r = e.homeRoom ? ROOM_BY_ID[e.homeRoom] : null;
    if (r) {
      const m = e.r + 0.3;
      if (
        nx < r.minX + m ||
        nx > r.maxX - m ||
        nz < r.minZ + m ||
        nz > r.maxZ - m
      ) {
        e.wanderT = 0;
        return;
      }
    } else if (e.homeX != null) {
      const dx = nx - e.homeX;
      const dz = nz - e.homeZ;
      if (dx * dx + dz * dz > 36) {
        e.wanderT = 0;
        return;
      }
    }
    e.x = nx;
    e.z = nz;
    e.mesh.position.set(e.x, 0, e.z);
  }

  function update(dt) {
    if (mode === "pvp") {
      updatePvp(dt);
      return;
    }
    if (mode === "coop") {
      updateCoop(dt);
      return;
    }
    time += dt;

    if (sandboxMsgT > 0) sandboxMsgT = Math.max(0, sandboxMsgT - dt);
    offhandCool = Math.max(0, offhandCool - dt);
    playerSlowT = Math.max(0, playerSlowT - dt);
    portalCd = Math.max(0, portalCd - dt);
    updatePlayerShockSlow(dt);
    shieldStunT = Math.max(0, shieldStunT - dt);
    if (offhandOverheated) {
      offhandHeat -= OVERHEAT_COOL * dt;
      if (offhandHeat <= OVERHEAT_RESET * heatCapacity()) {
        offhandHeat = 0;
        offhandOverheated = false;
      }
    } else if (offhandHeat > 0) {
      offhandHeat = Math.max(0, offhandHeat - HEAT_COOL * dt);
    }

    if (banner) {
      banner.timer -= dt;
      if (banner.timer <= 0) banner = null;
    }

    updateBossWaves(dt);
    updateBossLaser(dt);
    updateGates(dt);
    updatePots(dt);
    updateShards(dt);
    updateChests(dt);
    updateDungeonCull();
    updateEnergyCells(dt);
    updateFirePatches(dt);
    tickBossMusic();
    // Safety net: a player who leaves the map is returned to the first room.
    if (state === "playing" && player.alive) {
      if (
        Math.abs(player.x) > HALF_W - 0.5 ||
        Math.abs(player.z) > HALF_D - 0.5 ||
        !walkableAt(player.x, player.z)
      ) {
        const startRoom = ROOM_BY_ID["entry"] || ROOM_BY_ID["r1"];
        if (startRoom) {
          player.x = startRoom.x;
          player.z = startRoom.z;
          player.invuln = Math.max(player.invuln, 1);
          burst(player.x, 1, player.z, "#bfe9ff", 6, 14, 10);
          banner = { text: "BACK TO THE START", timer: 1.6, color: C.gold };
          snapCamera();
        }
      }
    }
    updateLogbooks(dt);
    updateBurningWrecks(dt);
    try {
      updateGunTurret(dt);
    } catch (err) {
      console.error("turret update failed", err);
      if (gunTurret && gunTurret.mesh) scene.remove(gunTurret.mesh);
      gunTurret = null;
    }
    try {
      updateAPC(dt);
    } catch (err) {
      console.error("APC update failed", err);
      apc = null;
    }
    updateMolotovs(dt);
    for (let ci = 0; ci < 2; ci++) {
      if (consumableCool[ci] > 0) consumableCool[ci] -= dt;
    }
    if (noiseT > 0) noiseT -= dt;
    if (playerSpinT > 0) {
      playerSpinT -= dt;
      spinAngle += playerSpinVel * dt;
      playerSpinVel *= 0.96;
    }
    if (selectedWeapon === "gatling") {
      if (mouseDown && player.alive) {
        gatlingBloom = Math.min(1, gatlingBloom + dt / 2.2);
      } else {
        gatlingBloom = Math.max(0, gatlingBloom - dt / 1.1);
      }
      if ((mouseDown || gatlingRightHeld) && player.alive) {
        const upTime = gatlingRevUpTime();
        gatlingRev = upTime <= 0 ? 1 : Math.min(1, gatlingRev + dt / upTime);
        // Revving up spins the player too.
        playerSpinVel = 11;
        playerSpinT = Math.max(playerSpinT, 0.2);
      } else {
        gatlingRev = Math.max(0, gatlingRev - dt / GATLING_REV_DOWN);
        if (gatlingRev > 0.01) {
          // Winding down keeps the body turning until it stops.
          playerSpinVel = 11 * (0.4 + gatlingRev * 0.6);
          playerSpinT = Math.max(playerSpinT, 0.2);
        }
      }
    } else {
      gatlingRev = 0;
    }
    updateBridgeEvent(dt);
    updateDungeonAmbush(dt);
    updateArena(dt);
    applyBossScreenFx();

    if (rampageTime > 0) rampageTime = Math.max(0, rampageTime - dt);
    if (rampageCd > 0) rampageCd = Math.max(0, rampageCd - dt);

    updateAim();

    player.dashCool = Math.max(0, player.dashCool - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.stun = Math.max(0, player.stun - dt);

    if (playerShoveActive) {
      updatePlayerShove(dt);
    } else if (player.stun > 0) {
      // stunned: no movement
    } else if (player.dashTime > 0) {
      player.dashTime -= dt;
      const dashSpeed = 44 * PLAYER_SPEED_SCALE;
      moveCircle(player, player.dashDx * dashSpeed * dt, player.dashDz * dashSpeed * dt, player.r);
      chargeSweep();
    } else if (gunTurret && gunTurret.mounted) {
      // Manning the gun: turn only, no walking.
    } else if (apc && apc.landed && apc.mounted) {
      // The APC drives itself in updateAPC.
    } else {
      let mx = 0;
      let mz = 0;
      if (actionDown("right")) mx += 1;
      if (actionDown("left")) mx -= 1;
      if (actionDown("down")) mz += 1;
      if (actionDown("up")) mz -= 1;
      if (mx || mz) {
        const l = Math.hypot(mx, mz);
        let moveMul = playerSlowT > 0 ? 0.5 : 1;
        if (playerShockSlowT > 0) moveMul *= BOSS_SHOCK_SLOW_MUL;
        moveCircle(
          player,
          (mx / l) * player.speed * moveMul * gatlingSpeedMul() * dt,
          (mz / l) * player.speed * moveMul * gatlingSpeedMul() * dt,
          player.r
        );
      }
    }
    player.x = clamp(player.x, -HALF_W + player.r, HALF_W - player.r);
    player.z = clamp(player.z, -HALF_D + player.r, HALF_D - player.r);
    resolveWall(player, player.r);

    if (rampageTime > 0) {
      rampageFxT -= dt;
      if (rampageFxT <= 0) {
        rampageFxT = 0.06;
        burst(player.x, 0.35, player.z, "#ff8a2a", 1.5, 3, 1);
      }
    }

    updateNav();

    player.cool -= dt;
    if (player.cool2 > 0) player.cool2 = Math.max(0, player.cool2 - dt);
    updateBurst(dt);
    if (mouseDown && !activeWeapon.semi && !activeWeapon.burst) fireOnce();
    const coolBonus = ABILITIES[selectedAbility].coolBonus;
    const drainMul = rampageTime > 0 ? RAMPAGE_HEAT_DRAIN : 1;
    const cap = heatCapacity();
    if (player.overheated) {
      player.heat -= OVERHEAT_COOL * coolBonus * drainMul * dt;
      if (player.heat <= 0) player.heat = 0;
      if (player.heat <= OVERHEAT_RESET * cap) {
        player.overheated = false;
        tone("cool");
      }
    } else if (shotHold <= 0) {
      player.heat -= HEAT_COOL * coolBonus * drainMul * dt;
      if (player.heat < 0) player.heat = 0;
    }

    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        let sx = m.x;
        let sz = m.z;
        if (!walkableAt(sx, sz) || circleWallHit(sx, sz, 0.6)) {
          const rid =
            m.homeRoom ||
            (LEVEL_AREAS[m.area] && LEVEL_AREAS[m.area].room) ||
            null;
          const room = rid ? ROOM_BY_ID[rid] : null;
          if (room) {
            for (let t = 0; t < 60; t++) {
              const px2 = rand(room.minX + 2, room.maxX - 2);
              const pz2 = rand(room.minZ + 2, room.maxZ - 2);
              if (!walkableAt(px2, pz2)) continue;
              if (circleWallHit(px2, pz2, 0.6)) continue;
              const ddx = px2 - player.x;
              const ddz = pz2 - player.z;
              if (ddx * ddx + ddz * ddz < 10 * 10) continue;
              sx = px2;
              sz = pz2;
              break;
            }
          }
        }
        const e = spawnEnemy(m.type, sx, sz);
        if (e) {
          e.area = m.area != null ? m.area : areaIndex;
          e.dormant = m.dormant === true;
          if (m.ambush) e.ambush = true;
          if (m.branch != null) e.branch = m.branch;
        }
        markers.splice(i, 1);
      }
    }

    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.homing && !b.dead) staffSteer(b, dt);
      b.px = b.x;
      b.pz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (b.life !== undefined) {
        b.life -= dt;
        if (b.life <= 0) b.dead = true;
      }
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.minionAtkCd > 0) e.minionAtkCd = Math.max(0, e.minionAtkCd - dt);
      let tx = player.x;
      let tz = player.z;
      const tm = nearestMinionTo(e.x, e.z);
      if (tm) {
        tx = tm.x;
        tz = tm.z;
      } else if (turret && turret.ability) {
        const dtx = turret.x - e.x;
        const dtz = turret.z - e.z;
        const dpx = player.x - e.x;
        const dpz = player.z - e.z;
        if (
          dtx * dtx + dtz * dtz <
          dpx * dpx + dpz * dpz
        ) {
          tx = turret.x;
          tz = turret.z;
        }
      }
      updateEnemy(e, dt, tx, tz);
      if (e.swingNow) {
        e.swingNow = false;
        const sm = nearestMinionTo(e.x, e.z);
        if (sm && wardenHits(e, sm.x, sm.z, sm.r)) {
          damageMinion(sm, 10);
          burst(sm.x, 1, sm.z, "#ffd95e", 2, 6, 6);
        } else if (
          state === "playing" &&
          player.alive &&
          player.invuln <= 0 &&
          wardenHits(e, player.x, player.z, player.r)
        ) {
          stunLocalPlayer();
          killPlayer();
        } else if (
          turret &&
          turret.ability &&
          wardenHits(e, turret.x, turret.z, 0.6)
        ) {
          damageTurret(TURRET_HIT_DAMAGE * 1.5);
        }
      }
    }
    updateMinions(dt, true);
    separate();
    updateArenaChutes(dt);
    updateTurret(dt);

    if (turret && turret.ability) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const dx = e.x - turret.x;
        const dz = e.z - turret.z;
        const rr = e.r + 0.6;
        if (dx * dx + dz * dz < rr * rr) {
          damageTurret(TURRET_HIT_DAMAGE);
          break;
        }
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const m = minionOverlap(e.x, e.z, e.r);
      if (m) {
        if (!(e.minionAtkCd > 0)) {
          damageMinion(m, 10);
          e.minionAtkCd = 0.6;
          burst(m.x, 1, m.z, "#e8e2d0", 2, 6, 4);
        }
        continue;
      }
      if (player.invuln > 0) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const rr = e.r + player.r;
      if (dx * dx + dz * dz < rr * rr) {
        killPlayer();
        break;
      }
    }

    for (let i = 0; i < ebullets.length; i++) {
      const b = ebullets[i];
      const bx = b.x;
      const bz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
        continue;
      }
      if (segWallHit(bx, bz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
        continue;
      }
      if (turret && turret.ability) {
        const dx = b.x - turret.x;
        const dz = b.z - turret.z;
        const rr = b.r + 0.6;
        if (dx * dx + dz * dz < rr * rr) {
          b.dead = true;
          damageTurret(TURRET_HIT_DAMAGE);
          continue;
        }
      }
      const bm = minionOverlap(b.x, b.z, b.r);
      if (bm) {
        b.dead = true;
        damageMinion(bm, 10);
        burst(bm.x, 1, bm.z, "#e8e2d0", 2, 6, 4);
        continue;
      }
      if (player.invuln <= 0) {
        const dx = b.x - player.x;
        const dz = b.z - player.z;
        const rr = b.r + player.r;
        if (dx * dx + dz * dz < rr * rr) {
          b.dead = true;
          if (playerShieldBlocks(bx, bz)) {
            shieldOnHit();
            burst(b.x, BULLET_Y, b.z, "#dfefff", 2, 6, 5);
            tone("shield");
          } else if (b.stun > 0) {
            player.stun = Math.max(player.stun, b.stun);
            burst(player.x, 1, player.z, "#ffd95e", 2, 6, 6);
            tone("hurt");
          } else {
            killPlayer();
          }
        }
      }
    }

    if (state === "playing") {
      for (let i = 0; i < pbullets.length; i++) {
        const b = pbullets[i];
        if (b.dead) continue;

        if (!b.sniper && segWallHit(b.px, b.pz, b.x, b.z, b.r)) {
          b.dead = true;
          wallHit(b);
          continue;
        }

        if (!b.sniper && !b.rail) {
          const cover = findCoverShieldHit(b);
          if (cover) {
            b.dead = true;
            damageShield(cover, b.damage, b.staff ? "laser" : "bullet");
            continue;
          }
        }

        if (b.rail) {
          for (let k = 0; k < enemies.length; k++) {
            const e = enemies[k];
            if (e.dead) continue;
            if (b.hitEnemies.indexOf(e) !== -1) continue;
            const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
            const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
            const wr = e.weakR + b.r;
            if (weakSpotOpen(e) && segDist2(b.px, b.pz, b.x, b.z, wx, wz) < wr * wr) {
              b.hitEnemies.push(e);
              b.railHits++;
              weakSpotHit(e, b.damage, "bullet");
              if (b.railHits >= 2) {
                b.dead = true;
                break;
              }
              continue;
            }
            const rr = e.r + b.r;
            if (segDist2(b.px, b.pz, b.x, b.z, e.x, e.z) < rr * rr) {
              b.hitEnemies.push(e);
              b.railHits++;
              const applied = damageEnemyBody(e, b.damage, "bullet");
              if (e.type === "lead") leadSparks(b.x, b.z);
              if (applied >= 0) bodyHit(b);
              else if (applied === -2) {
                burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 4);
              }
              if (b.railHits >= 2) {
                b.dead = true;
                break;
              }
            }
          }
          continue;
        }

        let hit = false;
        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          if (
            hasDirShield(e) &&
            !b.sniper &&
            !b.rail &&
            shieldBlocksBullet(e, b.px, b.pz, b.x, b.z)
          ) {
            b.dead = true;
            damageShield(e, b.damage, b.staff ? "laser" : "bullet");
            hit = true;
            break;
          }
          if (!b.noWeak && weakSpotOpen(e)) {
            const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
            const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
            const rr = e.weakR + b.r;
            if (segDist2(b.px, b.pz, b.x, b.z, wx, wz) < rr * rr) {
              weakSpotHit(
                e,
                b.sniper ? bossShotDamage(e) : b.damage,
                b.staff ? "laser" : "bullet"
              );
              b.dead = true;
              hit = true;
              break;
            }
          }
        }
        if (hit) continue;

        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          const rr = e.r + b.r;
          if (segDist2(b.px, b.pz, b.x, b.z, e.x, e.z) < rr * rr) {
            b.dead = true;
            const applied = damageEnemyBody(
              e,
              b.sniper ? bossShotDamage(e) : b.damage,
              b.staff ? "laser" : "bullet"
            );
            if (e.type === "lead" && !b.staff) leadSparks(b.x, b.z);
            if (applied > 0) {
              if (b.sniper) {
                if (LOW_HP_TYPES.has(e.type)) {
                  killEnemy(e);
                } else {
                  e.sniperHits = (e.sniperHits || 0) + 1;
                  if (e.sniperHits >= 2) {
                    killEnemy(e);
                  } else {
                    bodyHit(b);
                  }
                }
              } else if (b.blast) {
                const hitCount = (b.blast.hits.get(e) || 0) + 1;
                b.blast.hits.set(e, hitCount);
                if (hitCount >= b.blast.total) {
                  killEnemy(e);
                } else {
                  bodyHit(b);
                }
              } else {
                bodyHit(b);
              }
            } else if (applied === 0) {
              bodyHit(b);
            } else if (applied === -2) {
              burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 4);
            }
            break;
          }
        }
      }
    }

    compactBullets(pbullets, pPool);
    compactBullets(ebullets, ePool);
    compact(enemies);

    if (state === "playing") {
      if (sandboxMode) {
        // sandbox: free roam, no wave progression
      } else if (cardChoice) {
        // wait for the player to pick a card
      } else if (nextAreaAhead() > areaIndex) {
        // Walking into any later battle room skips whatever is left behind.
        const ahead = nextAreaAhead();
        if (areaActive) {
          for (let i = markers.length - 1; i >= 0; i--) {
            const a = markers[i].area;
            if (a != null && a >= areaIndex && a < ahead) markers.splice(i, 1);
          }
          for (let a = areaIndex; a < ahead; a++) sealHordeGates(a, true);
          banner = { text: "WAVE SKIPPED", timer: 1.4, color: "#9fb0c6" };
        }
        areaIndex = ahead;
        areaActive = true;
        wave = areaIndex;
        beginArea(areaIndex);
      } else if (areaActive && areaEnemiesLeft(areaIndex) === 0) {
        areaActive = false;
        if (areaIndex >= LEVEL_AREAS.length - 1) {
          banner = { text: "DUNGEON CLEAR", timer: 3.4, color: C.gold };
          tone("wave");
        } else {
          openGate(areaIndex);
          sealHordeGates(areaIndex, true);
          if (cardsActive && wave >= 3 && wave % 3 === 0) {
            cardChoice = { options: rollCards(3) };
            banner = {
              text: "AREA CLEAR  ·  CHOOSE A CARD",
              timer: 2.2,
              color: C.gold,
            };
          } else {
            banner = {
              text: "AREA CLEAR",
              timer: 2.0,
              color: C.gold,
            };
          }
          tone("wave");
        }
      }
    }

    if (state === "playing" && !sandboxMode) {
      updateBranchAmbush();
      updateArenaGate();
    }
  }

  function updateFx(dt) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.flame) {
        p.vy += 1.5 * dt;
        p.vx *= 0.995;
        p.vz *= 0.995;
        if (p.life <= 0) p.dead = true;
        continue;
      }
      p.vy -= 16 * dt;
      p.vx *= 0.94;
      p.vz *= 0.94;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      if (p.life <= 0) p.dead = true;
    }
    if (hitscanBeamT > 0) hitscanBeamT -= dt;
    for (let i = staffBeams.length - 1; i >= 0; i--) {
      staffBeams[i].t -= dt;
      if (staffBeams[i].t <= 0) staffBeams.splice(i, 1);
    }
    if (shockwaveCd > 0) shockwaveCd = Math.max(0, shockwaveCd - dt);
    if (turretCd > 0) turretCd = Math.max(0, turretCd - dt);
    if (grenadeTurretCd > 0) {
      grenadeTurretCd = Math.max(0, grenadeTurretCd - dt);
    }
    if (emergencyCd > 0) emergencyCd = Math.max(0, emergencyCd - dt);
    if (airstrikeCd > 0) {
      airstrikeCd = Math.max(0, airstrikeCd - dt);
    }
    if (molotovCd > 0) {
      molotovCd = Math.max(0, molotovCd - dt);
    }
    if (napalmCd > 0) {
      napalmCd = Math.max(0, napalmCd - dt);
    }
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 1.6);
    if (gunRecoil > 0) {
      gunRecoil *= Math.exp(-dt * 15);
      if (gunRecoil < 0.002) gunRecoil = 0;
    }
    if (shotHold > 0) shotHold = Math.max(0, shotHold - dt);
    if (swordArcT > 0) {
      swordArcT = Math.max(0, swordArcT - dt);
      const a = swordArcT / SWORD_FX_DURATION;
      swordConeGroup.visible = swordArcT > 0;
      swordConeGroup.position.set(player.x, 0.04, player.z);
      swordConeGroup.rotation.y = Math.atan2(player.aimX, player.aimZ);
      swordConeGroup.children[1].material.opacity = 0.45 * a;
      if (swordSlashMesh) {
        swordSlashMesh.material.opacity = 0.95 * a;
        const p = 1 - a;
        swordSlashGroup.rotation.y =
          swordSlashFrom + (swordSlashTo - swordSlashFrom) * p;
      }
    }
    updateGrenades(dt);
    updateShockwaves(dt);
    updateBombs(dt);
    updateMolotovs(dt);
    updateFires(dt);
    compact(particles);
  }

  function syncPlayerMesh() {
    const show = player.alive || state === "title";
    playerGroup.visible = show;
    playerRing.visible = show;
    rampageRing.visible = false;
    localWeakSprite.visible = false;
    flameGroup.visible = false;
    if (!show) return;

    const kick = Math.min(2.2, gunRecoil);
    playerGroup.position.set(
      player.x - player.aimX * kick * 0.22,
      0.12 * Math.sin(time * 4) + kick * 0.03,
      player.z - player.aimZ * kick * 0.22
    );
    playerGroup.rotation.y = player.yaw;
    if (shipMesh) {
      // Spin about the vertical axis: the pyramid's tip-to-base axle, which is
      // also the only axis a reader can see on the caged bulb.
      shipMesh.rotation.y = spinAngle;
      shipMesh.position.y = 1.15 + Math.sin(time * 2.2) * 0.08;
    }

    if (gunMesh) {
      const r = Math.min(1.5, gunRecoil);
      gunMesh.position.set(0, 0.95 + r * 0.10, 0.55 - r * 0.26);
      gunMesh.rotation.x = -r * 0.35;
    }
    ballisticGroup.visible = shieldHeld();
    if (ballisticGroup.visible) {
      swetPlane.visible = graphicsLevel >= 2;
      ballisticGroup.rotation.y = 0;
    }

    const ramp = rampageTime > 0;
    if (ramp) {
      coreMat.color.setHex(0xff7a2a);
      gunMat.emissive.setHex(0x5a2200);
      coreMesh.scale.setScalar(1 + 0.22 * Math.sin(time * 20));
    } else {
      // Fixed colour: heat is only shown on the heat bar now, not on the body.
      coreMat.color.setHex(0x9fd8ff);
      gunMat.emissive.setHex(0x0a1a24);
      if (player.overheated) {
        coreMesh.scale.setScalar(1 + 0.25 * Math.sin(time * 22));
      } else {
        coreMesh.scale.setScalar(1);
      }
    }

    playerRing.position.set(player.x, 0.02, player.z);
    if (player.dashCool > 0) {
      ringMat.color.setHex(0x2a455c);
    } else {
      ringMat.color.setHex(0x2b8cff);
    }
    const ringPulse = player.dashCool > 0 ? 1 : 1 + 0.06 * Math.sin(time * 6);
    playerRing.scale.setScalar(PLAYER_SCALE * ringPulse);

    if (ramp) {
      rampageRing.visible = true;
      rampageRing.position.set(player.x, 0.04, player.z);
      const rp = 1 + 0.14 * Math.sin(time * 16);
      rampageRing.scale.setScalar(PLAYER_SCALE * rp);
      rampageMat.opacity = 0.5 + 0.3 * Math.sin(time * 18);
    }

    if (mode === "pvp" && player.alive && state === "playing") {
      localWeakSprite.visible = true;
      localWeakSprite.position.set(
        player.x + Math.cos(player.weakAngle) * PVP_WEAK_ORBIT,
        WEAK_Y,
        player.z + Math.sin(player.weakAngle) * PVP_WEAK_ORBIT
      );
      localWeakSprite.scale.setScalar(PVP_WEAK_R * 4.2);
    }
  }

  // ---------------------------------------------------------------------------
  // Overlay rendering (HUD, telegraphs, particles, menus)
  // ---------------------------------------------------------------------------

  function drawConsumableIcon(id, x, y, size, lit) {
    // Same visual language as the weapon silhouettes: solid blocks, no glow.
    const h = size / 2;
    octx.save();
    octx.translate(x, y);
    octx.fillStyle = lit ? "#bfe9ff" : "#5b6b80";
    if (id === "energy") {
      octx.fillRect(-h * 0.38, -h * 0.62, h * 0.76, h * 1.32);
      octx.fillRect(-h * 0.18, -h * 0.86, h * 0.36, h * 0.26);
      octx.fillRect(-h * 0.24, -h * 0.3, h * 0.48, h * 0.12);
      octx.fillRect(-h * 0.24, h * 0.04, h * 0.48, h * 0.12);
    } else if (id === "grenade") {
      octx.beginPath();
      octx.arc(0, h * 0.16, h * 0.6, 0, TAU);
      octx.fill();
      octx.fillRect(-h * 0.16, -h * 0.62, h * 0.32, h * 0.22);
      octx.fillRect(h * 0.1, -h * 0.58, h * 0.4, h * 0.1);
      octx.fillRect(-h * 0.5, h * 0.02, h * 1.0, h * 0.1);
    } else {
      octx.fillRect(-h * 0.14, -h * 0.52, h * 0.28, h * 0.36);
      octx.beginPath();
      octx.moveTo(-h * 0.16, -h * 0.16);
      octx.lineTo(h * 0.16, -h * 0.16);
      octx.lineTo(h * 0.46, h * 0.72);
      octx.lineTo(-h * 0.46, h * 0.72);
      octx.closePath();
      octx.fill();
      octx.beginPath();
      octx.moveTo(0, -h * 0.98);
      octx.lineTo(h * 0.22, -h * 0.58);
      octx.lineTo(-h * 0.22, -h * 0.58);
      octx.closePath();
      octx.fill();
    }
    octx.restore();
  }

  function drawAttachmentFx() {
    if (state !== "playing" || mode === "pvp") return;
    const w = selectedWeapon;
    if (!WEAPON_ATTACHMENTS[w]) return;
    // projectTo reuses one object, so capture each point before the next call.
    const pa = projectTo(player.x, 0.6, player.z);
    const a = { x: pa.x, y: pa.y };
    const pb = projectTo(aimPoint.x, 0.6, aimPoint.z);
    const b = { x: pb.x, y: pb.y };
    if (attachmentOn(w, "flashlight")) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const len = Math.min(
        560,
        Math.max(90, Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)))
      );
      const half = Math.PI / 6;
      octx.save();
      octx.globalCompositeOperation = "lighter";
      const grd = octx.createRadialGradient(a.x, a.y, 8, a.x, a.y, len);
      grd.addColorStop(0, "rgba(255,244,200,0.18)");
      grd.addColorStop(1, "rgba(255,244,200,0)");
      octx.fillStyle = grd;
      octx.beginPath();
      octx.moveTo(a.x, a.y);
      octx.arc(a.x, a.y, len, ang - half, ang + half);
      octx.closePath();
      octx.fill();
      octx.restore();
    }
    if (false) {
      // The laser attachment is now an accuracy upgrade, not a sight line.
      let dx = aimPoint.x - player.x;
      let dz = aimPoint.z - player.z;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      let reach = 260;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        const ex = e.x - player.x;
        const ez = e.z - player.z;
        const t = ex * ux + ez * uz;
        if (t <= 0 || t >= reach) continue;
        const ox = ex - ux * t;
        const oz = ez - uz * t;
        const rr = e.r + 0.25;
        if (ox * ox + oz * oz <= rr * rr) reach = t;
      }
      const pb2 = projectTo(player.x + ux * reach, 0.6, player.z + uz * reach);
      octx.save();
      octx.strokeStyle = "rgba(255,64,64,0.65)";
      octx.lineWidth = 1.4;
      octx.beginPath();
      octx.moveTo(a.x, a.y);
      octx.lineTo(pb2.x, pb2.y);
      octx.stroke();
      octx.restore();
    }
  }

  function drawHud() {
    drawAttachmentFx();
    octx.textAlign = "left";
    octx.textBaseline = "alphabetic";

    if (mode === "pvp") {
      octx.fillStyle = C.text;
      octx.font = "bold 24px " + FONT;
      octx.fillText("PVP", 18, 36);
      octx.fillStyle = C.dim;
      octx.font = "13px " + FONT;
      octx.fillText("KILLS " + player.pvpKills, 19, 56);
      octx.textAlign = "right";
      octx.fillText("ROOM " + onlineCode, W - 18, 34);
      octx.textAlign = "left";
    } else if (mode === "coop") {
      octx.fillStyle = C.text;
      octx.font = "bold 24px " + FONT;
      octx.fillText("CO-OP  WAVE " + wave, 18, 36);
      octx.fillStyle = C.dim;
      octx.font = "13px " + FONT;
      octx.fillText("KILLS " + score, 19, 56);
      octx.fillStyle = "#ff9ae6";
      octx.fillText("SHARDS " + shards, 19, 74);
      octx.textAlign = "right";
      octx.fillStyle = coopLives <= 2 ? C.alert : C.dim;
      octx.fillText("LIVES " + coopLives, W - 18, 34);
      octx.textAlign = "left";
    } else {
      octx.fillStyle = C.text;
      octx.font = "bold 24px " + FONT;
      octx.fillText(
        (LEVEL_AREAS[areaIndex] && LEVEL_AREAS[areaIndex].name) || "WEAK SPOT",
        18,
        36
      );
      octx.fillStyle = C.dim;
      octx.font = "13px " + FONT;
      octx.fillText("KILLS " + score, 19, 56);
      octx.fillStyle = "#ff9ae6";
      octx.fillText("SHARDS " + shards, 19, 74);
      octx.textAlign = "right";
      octx.fillText("BEST " + best, W - 18, 34);
      octx.textAlign = "left";
    }

    // Boss health bar, centred along the top of the stage.
    const boss = liveBoss();
    if (boss) {
      const bw = 460;
      const bx = W / 2 - bw / 2;
      const by = 26;
      octx.fillStyle = "rgba(6,10,16,0.72)";
      octx.fillRect(bx - 4, by - 4, bw + 8, 30);
      octx.strokeStyle = boss.bossEnraged ? "#ff5a5a" : "#7fb4ff";
      octx.lineWidth = 1.5;
      octx.strokeRect(bx - 3.5, by - 3.5, bw + 7, 29);
      const frac = clamp(boss.hp / boss.maxHp, 0, 1);
      octx.fillStyle = "rgba(30,60,110,0.85)";
      octx.fillRect(bx, by, bw, 12);
      octx.fillStyle = boss.bossEnraged ? "#ff5a5a" : "#4f8fff";
      octx.fillRect(bx, by, bw * frac, 12);
      octx.fillStyle = "#dbe9ff";
      octx.font = "bold 11px " + FONT;
      octx.textAlign = "center";
      octx.fillText(
        (boss.warlord ? "WARLORD" : "SENTINEL") +
          (boss.bossEnraged ? " · ENRAGED" : ""),
        W / 2,
        by + 24
      );
      octx.textAlign = "left";
    }
    octx.fillStyle = C.alert;
    octx.fillRect(18, H - 40, 11, 11);
    octx.fillStyle = C.text;
    octx.font = "bold 15px " + FONT;
    octx.fillText(
      mode === "pvp"
        ? "HP " + Math.max(0, player.pvpHp) + "/" + PVP_HP
        : cardsActive && player.cardHp > 1
        ? "2 HP"
        : mode === "waves" && player.secondWindHp > 1
        ? player.secondWindHp + " HP"
        : "1 HP",
      36,
      H - 30
    );

    if (cardsActive) {
      octx.fillStyle = "#4a5a6e";
      octx.font = "10px " + FONT;
      octx.fillText(
        "DMG x" +
          cardDamageMul.toFixed(2) +
          "  RATE x" +
          cardFireRateMul.toFixed(2) +
          "  SPD x" +
          cardSpeedMul.toFixed(2) +
          "  SLOT " +
          (cardWeaponIndex + 1) +
          "/" +
          cardWeapons.length,
        54,
        H - 112
      );
    }

    const hbX = 18;
    const hbY = H - 94;
    const hbW = 150;
    const hbH = 8;
    if (apc && apc.landed) {
      const apcY = hbY - 12;
      octx.fillStyle = "rgba(20,30,20,0.85)";
      octx.fillRect(hbX, apcY, hbW, 5);
      octx.fillStyle = "#9fd86a";
      octx.fillRect(hbX, apcY, hbW * clamp(apc.life / 30, 0, 1), 5);
      octx.strokeStyle = "#4a5a3e";
      octx.lineWidth = 1;
      octx.strokeRect(hbX + 0.5, apcY + 0.5, hbW - 1, 4);
      octx.textAlign = "left";
      octx.fillStyle = "#cfe0b0";
      octx.font = "9px " + FONT;
      octx.fillText("APC " + Math.ceil(apc.life) + "s", hbX + hbW + 6, apcY + 5);
    }
    // Consumable slots sit just above the heat bar, bottom-left.
    for (let ci = 0; ci < 2; ci++) {
      const cid = consumableSlots[ci];
      if (!cid || !CONSUMABLES[cid]) continue;
      const cdef = CONSUMABLES[cid];
      const cy = hbY - 34 + ci * 14;
      octx.textAlign = "left";
      octx.font = "10px " + FONT;
      const ready = consumableUses[ci] > 0 && consumableCool[ci] <= 0;
      drawConsumableIcon(cid, hbX + 8, cy - 3, 18, ready);
      octx.fillStyle = ready ? "#ffd95e" : "#4a5a6e";
      octx.fillText(
        (ci + 1) + " " + cdef.name + " x" + consumableUses[ci],
        hbX + 20,
        cy
      );
      if (consumableCool[ci] > 0) {
        octx.fillStyle = "#4a90c0";
        octx.fillText(
          consumableCool[ci].toFixed(1) + "s",
          hbX + 118,
          cy
        );
      }
    }
    const statusX = cardsActive ? 54 : 18;
    const labelX = hbX + (cardsActive ? 36 : 0);
    if (cardsActive) {
      octx.save();
      octx.translate(hbX + 16, hbY - 26);
      octx.scale(0.5, 0.5);
      drawAbilityIcon(selectedAbility, 0, 0, true);
      octx.restore();
      octx.save();
      octx.translate(hbX + 16, hbY + 24);
      octx.scale(0.5, 0.5);
      drawWeaponIcon(selectedWeapon, 0, 0, true);
      octx.restore();
    }
    octx.font = "11px " + FONT;
    if (activeWeapon.cooldownBar) {
      const coolMax = cooldownReloadTime() || 1;
      const cap = cooldownCapacity();
      const shotsReady =
        (player.cool <= 0 ? 1 : 0) + (cap > 1 && player.cool2 <= 0 ? 1 : 0);
      const ready = cap > 1 ? shotsReady / cap : 1 - clamp(player.cool / coolMax, 0, 1);
      const isReady = shotsReady > 0;
      octx.fillStyle = isReady ? "#7be6a5" : C.dim;
      octx.fillText(
        activeWeapon.name +
          (isReady ? " READY" : " COOLDOWN") +
          (cap > 1 ? " " + shotsReady + "/" + cap : ""),
        labelX,
        hbY - 6
      );
      octx.fillStyle = "#151d29";
      octx.fillRect(hbX, hbY, hbW, hbH);
      octx.fillStyle = isReady ? "#6ee7a0" : "#4a90c0";
      octx.fillRect(hbX, hbY, hbW * ready, hbH);
      octx.strokeStyle = "#2a3a4c";
      octx.lineWidth = 1;
      octx.strokeRect(hbX + 0.5, hbY + 0.5, hbW - 1, hbH - 1);
    } else {
      const heat = clamp(player.heat / heatCapacity(), 0, 1);
      if (player.overheated) {
        octx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 18);
        octx.fillStyle = C.alert;
        octx.fillText("OVERHEATED", labelX, hbY - 6);
        octx.globalAlpha = 1;
      } else {
        octx.fillStyle = C.dim;
        octx.fillText(activeWeapon.name + " HEAT", labelX, hbY - 6);
      }
      octx.fillStyle = "#151d29";
      octx.fillRect(hbX, hbY, hbW, hbH);
      octx.fillStyle = "hsl(" + (190 * (1 - heat)).toFixed(0) + ", 90%, 55%)";
      octx.fillRect(hbX, hbY, hbW * heat, hbH);
      octx.strokeStyle = player.overheated ? "rgba(255,107,125,0.9)" : "#2a3a4c";
      octx.lineWidth = 1;
      octx.strokeRect(hbX + 0.5, hbY + 0.5, hbW - 1, hbH - 1);
    }

    // Offhand bar: heat for heat weapons, cooldown for the rest.
    if (offhandActive()) {
      const ow = offhandWeaponDef();
      const ox = hbX + hbW + 12;
      const owW = 110;
      const oName =
        ow && ow.name === "BALLISTIC SHIELD" ? "SHIELD" : ow ? ow.name : "OFFHAND";
      octx.font = "11px " + FONT;
      octx.fillStyle = "#151d29";
      octx.fillRect(ox, hbY, owW, hbH);
      if (ow && ow.heat != null) {
        const oh = clamp(offhandHeat / heatCapacity(), 0, 1);
        if (offhandOverheated) {
          octx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 18);
          octx.fillStyle = C.alert;
          octx.fillText("OVERHEATED", ox, hbY - 6);
          octx.globalAlpha = 1;
        } else {
          octx.fillStyle = C.dim;
          octx.fillText(oName + " HEAT", ox, hbY - 6);
        }
        octx.fillStyle = "hsl(" + (190 * (1 - oh)).toFixed(0) + ", 90%, 55%)";
        octx.fillRect(ox, hbY, owW * oh, hbH);
        octx.strokeStyle = offhandOverheated
          ? "rgba(255,107,125,0.9)"
          : "#2a3a4c";
      } else if (selectedOffhand === "ballisticshield" && shieldStunT > 0) {
        octx.fillStyle = C.alert;
        octx.fillText(
          "SHIELD STUNNED " + shieldStunT.toFixed(1) + "s",
          ox,
          hbY - 6
        );
        octx.fillStyle = "rgba(255,107,125,0.5)";
        octx.fillRect(ox, hbY, owW, hbH);
        octx.strokeStyle = "rgba(255,107,125,0.9)";
      } else {
        const owMax = (ow && ow.fireRate) || 0.5;
        const ready = 1 - clamp(offhandCool / owMax, 0, 1);
        const isReady = offhandCool <= 0;
        octx.fillStyle = isReady ? "#7be6a5" : C.dim;
        octx.fillText(oName + (isReady ? " READY" : " CD"), ox, hbY - 6);
        octx.fillStyle = isReady ? "#6ee7a0" : "#4a90c0";
        octx.fillRect(ox, hbY, owW * ready, hbH);
        octx.strokeStyle = "#2a3a4c";
      }
      octx.lineWidth = 1;
      octx.strokeRect(ox + 0.5, hbY + 0.5, owW - 1, hbH - 1);
    }

    if (selectedAbility === "rampage") {
      let label;
      let col;
      if (rampageTime > 0) {
        label = "RAMPAGE " + rampageTime.toFixed(1) + "s";
        col = "#ff8a3a";
      } else if (rampageCd > 0) {
        label = "RAMPAGE CD " + rampageCd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · RAMPAGE READY";
        col = "#ffb24a";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (selectedAbility === "shockwave") {
      let label;
      let col;
      if (shockwaveCd > 0) {
        label = "SHOCKWAVE CD " + shockwaveCd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · SHOCKWAVE READY";
        col = "#7be6ff";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (
      (selectedAbility === "turret" ||
        selectedAbility === "grenadeturret") &&
      mode !== "pvp" &&
      mode !== "coop"
    ) {
      const grenade = selectedAbility === "grenadeturret";
      const cd = grenade ? grenadeTurretCd : turretCd;
      const name = grenade ? "G-TURRET" : "TURRET";
      let label;
      let col;
      if (turret && turret.ability) {
        const tn = turret.kind === "grenade" ? "G-TURRET" : "TURRET";
        label =
          tn +
          " " +
          Math.max(0, Math.ceil(turret.life)) +
          "s · " +
          Math.max(0, Math.ceil(turret.hp)) +
          " HP";
        col = "#9fe8a8";
      } else if (cd > 0) {
        label = name + " CD " + cd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · " + name + " READY";
        col = "#9fe8a8";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (selectedAbility === "airstrike") {
      let label;
      let col;
      if (airstrikeCd > 0) {
        label = "AIRSTRIKE CD " + airstrikeCd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · AIRSTRIKE READY";
        col = "#ffb24a";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (selectedAbility === "molotov") {
      let label;
      let col;
      if (molotovCd > 0) {
        label = "MOLOTOV CD " + molotovCd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · MOLOTOV READY";
        col = "#ff8a3a";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (selectedAbility === "napalm") {
      let label;
      let col;
      if (napalmCd > 0) {
        label = "NAPALM CD " + napalmCd.toFixed(1) + "s";
        col = "#7e8ea6";
      } else {
        label = keyLabel(bindings.ability) + " · NAPALM READY";
        col = "#ff9a3a";
      }
      octx.fillStyle = col;
      octx.font = "11px " + FONT;
      octx.fillText(label, statusX, H - 66);
    }

    if (selectedAbility === "mods") {
      octx.fillStyle = "#6fd0ff";
      octx.font = "11px " + FONT;
      octx.fillText("WEAPON MODS ACTIVE", statusX, H - 66);
    }

    if (selectedAbility === "secondwind" && mode === "waves") {
      const ready = player.secondWindHp > 1;
      octx.fillStyle = ready ? "#bfe9ff" : "#46566c";
      octx.font = "11px " + FONT;
      octx.fillText(
        ready ? "SECOND WIND READY" : "SECOND WIND SPENT",
        statusX,
        H - 66
      );
    }

    if (selectedAbility === "dash") {
      octx.fillStyle = player.dashCool > 0 ? "#46566c" : "#6fd0ff";
      octx.font = "12px " + FONT;
      octx.fillText(player.dashCool > 0 ? "DASH RECHARGING" : "DASH [" + keyLabel(bindings.ability) + "]", statusX, H - 52);
    } else {
      octx.fillStyle = "#46566c";
      octx.font = "12px " + FONT;
      octx.fillText(
        selectedAbility === "none"
          ? "NO ABILITY EQUIPPED"
          : selectedAbility === "emergency" && emergencyCd > 0
          ? "EMERGENCY ORDER: " + Math.ceil(emergencyCd) + "s"
          : "DASH: NOT EQUIPPED",
        statusX,
        H - 52
      );
    }

    drawMinionBars();

    octx.textAlign = "right";
    octx.fillStyle = "#3a4759";
    octx.font = "10px " + FONT;
    octx.fillText(keyLabel(bindings.menu) + " MENU", W - 18, H - 30);
    octx.fillText("v" + BUILD, W - 18, H - 16);
    octx.textAlign = "left";
  }

  function drawMinionBars() {
    if (minions.length === 0) return;
    const x = 18;
    const w = 110;
    const h = 7;
    let y = H - 120;
    octx.textAlign = "left";
    octx.font = "10px " + FONT;
    const drawBar = function (bx, by, frac, color) {
      octx.fillStyle = "#151d29";
      octx.fillRect(bx, by, w, h);
      octx.fillStyle = color;
      octx.fillRect(bx, by, w * clamp(frac, 0, 1), h);
      octx.strokeStyle = "#2a3a4c";
      octx.lineWidth = 1;
      octx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    };
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      const hasShield = m.giant && m.shieldMax > 0 && m.shieldHp > 0;
      octx.fillStyle = m.giant
        ? "#d9c2ff"
        : m.calcium
        ? "#bfe8a8"
        : "#9fb0c6";
      octx.fillText(
        m.giant ? "GIANT SKELETON" : m.calcium ? "CALCIUM THROWER" : "SKELETON",
        x,
        y - 2
      );
      let by = y;
      if (hasShield) {
        drawBar(x, by, m.shieldHp / m.shieldMax, "#bfe9ff");
        by += h + 2;
      }
      drawBar(
        x,
        by,
        m.hp / m.maxHp,
        m.giant ? "#b48cff" : m.calcium ? "#6ee7a0" : "#7be6ff"
      );
      y -= hasShield ? 40 : 22;
    }
  }

  function drawWeaponIcon(key, x, y, sel) {
    octx.save();
    octx.translate(x, y);
    octx.fillStyle = sel ? "#bfe9ff" : "#5b6b80";
    if (key === "gatling") {
      // Minigun: fat barrel cluster with three stubs on top.
      octx.fillRect(-34, -7, 26, 14);
      octx.fillRect(-8, -4, 42, 8);
      octx.fillRect(-30, 7, 13, 12);
      octx.fillRect(-24, 19, 22, 4);
      octx.fillRect(0, -11, 5, 4);
      octx.fillRect(12, -11, 5, 4);
      octx.fillRect(24, -11, 5, 4);
      octx.fillRect(34, -2, 6, 4);
    } else if (key === "rifle") {
      octx.fillRect(-30, -3, 58, 6);
      octx.fillRect(-34, 1, 10, 10);
      octx.fillRect(6, 3, 7, 10);
      octx.fillRect(14, -6, 6, 3);
    } else if (key === "usp") {
      octx.fillRect(-22, -5, 44, 9);
      octx.fillRect(-20, 4, 11, 13);
      octx.fillRect(10, -9, 6, 4);
    } else if (key === "uzi") {
      octx.fillRect(-24, -5, 44, 9);
      octx.fillRect(-18, 4, 9, 14);
      octx.fillRect(-4, 1, 12, 11);
      octx.fillRect(10, -9, 5, 4);
    } else if (key === "sniper") {
      octx.fillRect(-32, -2, 62, 4);
      octx.fillRect(-36, 1, 10, 10);
      octx.fillRect(16, -3, 12, 6);
      octx.beginPath();
      octx.arc(4, -8, 4, 0, TAU);
      octx.fill();
    } else if (key === "railgun") {
      octx.fillRect(-34, -2, 64, 4);
      octx.fillRect(-38, 1, 10, 9);
      octx.fillRect(8, -5, 18, 2);
      octx.fillRect(8, 3, 18, 2);
    } else if (key === "ballisticshield") {
      octx.lineWidth = 2;
      octx.strokeStyle = octx.fillStyle;
      octx.beginPath();
      octx.moveTo(-15, -18);
      octx.lineTo(15, -18);
      octx.lineTo(15, 4);
      octx.lineTo(0, 19);
      octx.lineTo(-15, 4);
      octx.closePath();
      octx.stroke();
      octx.fillRect(-9, -9, 18, 3);
      octx.fillRect(-9, -2, 18, 3);
    } else if (key === "sword") {
      octx.save();
      octx.rotate(-0.55);
      octx.fillRect(-3, -28, 7, 50);
      octx.fillRect(-16, 20, 32, 6);
      octx.fillRect(-3, 26, 7, 12);
      octx.restore();
    } else if (key === "laser") {
      octx.fillRect(-30, -3, 38, 6);
      octx.fillRect(-34, 1, 10, 10);
      octx.fillRect(8, -2, 22, 4);
      octx.beginPath();
      octx.arc(16, -9, 4, 0, TAU);
      octx.fill();
      octx.fillRect(26, -1, 10, 2);
    } else if (key === "grenade") {
      octx.fillRect(-30, -6, 46, 14);
      octx.fillRect(-36, 0, 12, 12);
      octx.beginPath();
      octx.arc(-6, -16, 7, 0, TAU);
      octx.fill();
    } else if (key === "flame") {
      octx.fillRect(-34, -4, 34, 8);
      octx.fillRect(-38, 1, 10, 9);
      octx.beginPath();
      octx.moveTo(2, 0);
      octx.quadraticCurveTo(6, -16, 18, -12);
      octx.quadraticCurveTo(10, -6, 22, 0);
      octx.quadraticCurveTo(10, 6, 18, 12);
      octx.quadraticCurveTo(6, 16, 2, 0);
      octx.fill();
    } else if (key === "staff") {
      octx.save();
      octx.rotate(-0.5);
      octx.fillRect(-3, -26, 6, 48);
      octx.beginPath();
      octx.arc(0, -30, 9, 0, TAU);
      octx.fill();
      octx.restore();
      octx.beginPath();
      octx.arc(18, -14, 3, 0, TAU);
      octx.fill();
    } else if (key === "tome") {
      octx.fillRect(-20, -18, 40, 36);
      octx.fillStyle = sel ? "#6fa8d6" : "#3a4a5c";
      octx.fillRect(-13, -18, 6, 36);
      octx.fillStyle = sel ? "#bfe9ff" : "#5b6b80";
      octx.beginPath();
      octx.arc(6, -4, 4, 0, TAU);
      octx.fill();
      octx.fillRect(-3, 2, 4, 10);
      octx.fillRect(9, 2, 4, 10);
    } else {
      octx.fillRect(-28, -5, 54, 10);
      octx.fillRect(-34, 1, 10, 12);
      octx.beginPath();
      for (let i = 0; i < 3; i++) {
        octx.arc(16 + i * 9, -12 - i * 6, 2.5, 0, TAU);
      }
      octx.fill();
    }
    octx.restore();
  }

  function drawControls() {
    octx.fillStyle = "rgba(6,9,14,0.94)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("CONTROLS", W / 2, 94);

    octx.fillStyle = C.dim;
    octx.font = "13px " + FONT;
    octx.fillText(
      bindingEdit ? "PRESS A KEY  ·  ESC CANCELS" : "CLICK A CONTROL, THEN PRESS A KEY",
      W / 2,
      122
    );

    for (let i = 0; i < BINDING_ROWS.length; i++) {
      const action = BINDING_ROWS[i][0];
      const label = BINDING_ROWS[i][1];
      const x = CONTROLS_ROW_X;
      const y = CONTROLS_ROW_Y0 + i * (CONTROLS_ROW_H + CONTROLS_ROW_GAP);
      const active = bindingEdit === action;
      octx.fillStyle = active ? "rgba(255,217,94,0.16)" : "rgba(10,16,24,0.82)";
      octx.fillRect(x, y, CONTROLS_ROW_W, CONTROLS_ROW_H);
      octx.strokeStyle = active ? C.gold : "#2a3a4c";
      octx.lineWidth = active ? 2 : 1;
      octx.strokeRect(x + 0.5, y + 0.5, CONTROLS_ROW_W - 1, CONTROLS_ROW_H - 1);

      octx.textAlign = "left";
      octx.fillStyle = active ? C.text : "#9fb0c6";
      octx.font = "bold 14px " + FONT;
      octx.fillText(label, x + 18, y + 23);

      octx.textAlign = "right";
      octx.fillStyle = active ? C.gold : C.text;
      octx.font = "bold 13px " + FONT;
      octx.fillText(
        active ? "PRESS KEY..." : keyLabel(bindings[action]),
        x + CONTROLS_ROW_W - 18,
        y + 23
      );
      octx.textAlign = "left";
    }

    octx.textAlign = "center";
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText("MOUSE AIM / FIRE  ·  ESC TO GO BACK", W / 2, 505);

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function controlsPointerDown(px, py) {
    if (pointInRect(px, py, GARAGE_BACK_RECT)) {
      bindingEdit = null;
      state = "title";
      mouseDown = false;
      tone("cool");
      return;
    }
    const action = controlsRowAt(px, py);
    if (action) {
      bindingEdit = action;
      tone("cool");
    }
  }

  function controlsKeyDown(e) {
    if (bindingEdit) {
      e.preventDefault();
      if (e.code === "Escape") {
        bindingEdit = null;
        tone("cool");
        return;
      }
      bindings[bindingEdit] = e.code;
      saveBindings();
      bindingEdit = null;
      tone("cool");
      return;
    }
    if (e.code === "Escape" || e.code === bindings.menu) {
      state = "title";
      mouseDown = false;
      tone("cool");
    }
  }

  function drawTitle() {
    octx.fillStyle = "rgba(6,9,14,0.82)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";

    octx.fillStyle = C.text;
    octx.font = "bold 64px " + FONT;
    octx.fillText("WEAK SPOT", W / 2, 172);

    octx.fillStyle = "#ff9ae6";
    octx.font = "bold 13px " + FONT;
    octx.fillText("SHARDS " + shards, W / 2, 228);

    octx.fillStyle = C.dim;
    octx.font = "13px " + FONT;
    octx.fillText(
      "TOTAL KILLS " + totalKills + "   ·   BEST KILLS " + best,
      W / 2,
      205
    );

    const cb = CONTROLS_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(cb.x, cb.y, cb.w, cb.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(cb.x + 0.5, cb.y + 0.5, cb.w - 1, cb.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.fillText("CONTROLS", cb.x + cb.w / 2, cb.y + 25);

    const ib = ENEMY_INDEX_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(ib.x, ib.y, ib.w, ib.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(ib.x + 0.5, ib.y + 0.5, ib.w - 1, ib.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.fillText("ENEMY INDEX", ib.x + ib.w / 2, ib.y + 25);

    const stb = SETTINGS_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(stb.x, stb.y, stb.w, stb.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(stb.x + 0.5, stb.y + 0.5, stb.w - 1, stb.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.fillText("SETTINGS", stb.x + stb.w / 2, stb.y + 25);

    const sb = START_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(sb.x, sb.y, sb.w, sb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 18px " + FONT;
    octx.fillText("START", W / 2, sb.y + 26);

    // Build version, bottom right of the menu.
    octx.textAlign = "right";
    octx.fillStyle = "#4a5a6e";
    octx.font = "11px " + FONT;
    octx.fillText(BUILD, W - 18, H - 14);
    octx.textAlign = "left";

    const gb = GARAGE_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(gb.x, gb.y, gb.w, gb.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(gb.x + 0.5, gb.y + 0.5, gb.w - 1, gb.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.textAlign = "center";
    octx.fillText("WEAPON GARAGE", gb.x + gb.w / 2, gb.y + 25);

    const ab = ABILITY_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(ab.x, ab.y, ab.w, ab.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(ab.x + 0.5, ab.y + 0.5, ab.w - 1, ab.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.textAlign = "center";
    octx.fillText("ABILITY", ab.x + ab.w / 2, ab.y + 25);

    const ob = ONLINE_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(ob.x, ob.y, ob.w, ob.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(ob.x + 0.5, ob.y + 0.5, ob.w - 1, ob.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.textAlign = "center";
    octx.fillText("ONLINE PLAY", ob.x + ob.w / 2, ob.y + 25);
    octx.textAlign = "left";

    const kb = SKILLS_BTN;
    octx.fillStyle = "rgba(111,208,255,0.10)";
    octx.fillRect(kb.x, kb.y, kb.w, kb.h);
    octx.strokeStyle = "#4a7f9c";
    octx.lineWidth = 1.5;
    octx.strokeRect(kb.x + 0.5, kb.y + 0.5, kb.w - 1, kb.h - 1);
    octx.fillStyle = "#9fd8ff";
    octx.font = "bold 13px " + FONT;
    octx.fillText("SKILL TREE", kb.x + kb.w / 2, kb.y + 20);


    const sb2 = SANDBOX_BTN;
    octx.fillStyle = "rgba(30,80,120,0.30)";
    octx.fillRect(sb2.x, sb2.y, sb2.w, sb2.h);
    octx.strokeStyle = "#6fd0ff";
    octx.lineWidth = 1.5;
    octx.strokeRect(sb2.x + 0.5, sb2.y + 0.5, sb2.w - 1, sb2.h - 1);
    octx.fillStyle = "#bfe9ff";
    octx.font = "bold 15px " + FONT;
    octx.fillText("SANDBOX", sb2.x + sb2.w / 2, sb2.y + 25);

    octx.textAlign = "left";
  }

  function settingsLevelRects() {
    const w = 200;
    const h = 150;
    const gap = 24;
    const total = 3 * w + 2 * gap;
    const x0 = W / 2 - total / 2;
    const y = 230;
    const out = [];
    for (let i = 0; i < 3; i++) {
      out.push({ x: x0 + i * (w + gap), y: y, w: w, h: h });
    }
    return out;
  }

  function settingsSoundRect() {
    return { x: W / 2 - 200, y: 476, w: 190, h: 28 };
  }

  function settingsHitboxRect() {
    return { x: W / 2 + 10, y: 476, w: 190, h: 28 };
  }

  const ACCOUNT_BTN = { x: W - 190, y: 18, w: 172, h: 38 };
  const ACC_NAME = { x: W / 2 - 140, y: 330, w: 280, h: 40 };
  const ACC_REG = { x: W / 2 - 220, y: 330, w: 200, h: 40 };
  const ACC_LOG = { x: W / 2 + 20, y: 330, w: 200, h: 40 };
  const ACC_OUT = { x: W / 2 - 100, y: 392, w: 200, h: 40 };
  const ACC_BACK = { x: W / 2 - 90, y: 515, w: 180, h: 38 };

  function loadAccounts() {
    try {
      return JSON.parse(localStorage.getItem("weakspot3d_accounts") || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  function saveAccounts(a) {
    try {
      localStorage.setItem("weakspot3d_accounts", JSON.stringify(a));
    } catch (e) {}
  }
  function hashPass(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }
  function currentUser() {
    try {
      return localStorage.getItem("weakspot3d_session") || "";
    } catch (e) {
      return "";
    }
  }
  function setSession(u) {
    try {
      if (u) localStorage.setItem("weakspot3d_session", u);
      else localStorage.removeItem("weakspot3d_session");
    } catch (e) {}
  }
  function accountProgress() {
    return {
      shards: shards,
      best: best,
      totalKills: totalKills,
      bestWave: bestWave,
      graphicsLevel: graphicsLevel,
    };
  }
  function applyProgress(pg) {
    if (!pg) return;
    shards = pg.shards | 0;
    best = pg.best | 0;
    totalKills = pg.totalKills | 0;
    bestWave = pg.bestWave | 0;
    if (pg.graphicsLevel) {
      graphicsLevel = pg.graphicsLevel;
      applyGraphics();
    }
  }
  function storeProgress() {
    const u = currentUser();
    if (!u) return;
    const accounts = loadAccounts();
    if (!accounts[u]) return;
    accounts[u].progress = accountProgress();
    saveAccounts(accounts);
  }
  function accountFlow(register) {
    const u = (window.prompt("USERNAME") || "").trim();
    if (!u) return;
    const pw = window.prompt("PASSWORD") || "";
    if (!pw) return;
    const accounts = loadAccounts();
    if (register) {
      if (accounts[u]) {
        banner = { text: "NAME TAKEN", timer: 1.6, color: "#ff8a8a" };
        return;
      }
      accounts[u] = {
        pass: hashPass(pw),
        original: u,
        display: u,
        progress: accountProgress(),
      };
      saveAccounts(accounts);
      setSession(u);
      persistBest();
      banner = { text: "ACCOUNT CREATED", timer: 1.8, color: C.gold };
      tone("cool");
      return;
    }
    const a = accounts[u];
    if (!a || a.pass !== hashPass(pw)) {
      banner = { text: "WRONG NAME OR PASSWORD", timer: 1.8, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    if (!a.original) a.original = u;
    if (!a.display) a.display = u;
    saveAccounts(accounts);
    applyProgress(a.progress);
    setSession(u);
    persistBest();
    banner = { text: "SIGNED IN AS " + a.display, timer: 1.8, color: C.gold };
    tone("cool");
  }
  function displayName() {
    const u = currentUser();
    if (!u) return "";
    const a = loadAccounts()[u];
    return (a && (a.display || a.original)) || u;
  }

  function changeDisplayName() {
    const u = currentUser();
    if (!u) return;
    const next = (window.prompt("DISPLAY NAME", displayName()) || "").trim();
    if (!next) return;
    if (next.length > 16) {
      banner = { text: "NAME TOO LONG (16 MAX)", timer: 1.8, color: "#ff8a8a" };
      return;
    }
    const accounts = loadAccounts();
    if (!accounts[u]) return;
    accounts[u].display = next;
    if (!accounts[u].original) accounts[u].original = u;
    saveAccounts(accounts);
    persistBest();
    banner = { text: "DISPLAY NAME SET", timer: 1.6, color: C.gold };
    tone("cool");
  }

  function accountLogout() {
    storeProgress();
    setSession("");
    banner = { text: "SIGNED OUT", timer: 1.6, color: "#9fb0c6" };
    tone("cool");
  }

  function drawAccount() {
    octx.fillStyle = "rgba(6,9,14,0.88)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("ACCOUNT", W / 2, 118);

    const u = currentUser();
    octx.font = "bold 18px " + FONT;
    octx.fillStyle = u ? "#9fd8ff" : C.dim;
    octx.fillText(u ? "SIGNED IN AS " + displayName() : "NOT SIGNED IN", W / 2, 168);
    if (u && loadAccounts()[u]) {
      octx.font = "11px " + FONT;
      octx.fillStyle = "#4a5a6e";
      octx.fillText(
        "ORIGINAL NAME: " + (loadAccounts()[u].original || u),
        W / 2,
        186
      );
    }

    octx.font = "12px " + FONT;
    octx.fillStyle = C.dim;
    octx.fillText(
      "SHARDS " + shards + "   ·   BEST " + best + "   ·   KILLS " + totalKills,
      W / 2,
      196
    );

    const buttons = u
      ? [
          { r: ACC_NAME, label: "CHANGE DISPLAY NAME", color: "#9fd8ff" },
          { r: ACC_OUT, label: "SIGN OUT", color: "#ff9ae6" },
        ]
      : [
          { r: ACC_REG, label: "REGISTER", color: C.gold },
          { r: ACC_LOG, label: "LOG IN", color: "#6fd0ff" },
        ];
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      octx.fillStyle = "rgba(20,30,44,0.9)";
      octx.fillRect(b.r.x, b.r.y, b.r.w, b.r.h);
      octx.strokeStyle = b.color;
      octx.lineWidth = 2;
      octx.strokeRect(b.r.x + 0.5, b.r.y + 0.5, b.r.w - 1, b.r.h - 1);
      octx.fillStyle = b.color;
      const bFont = b.label.length > 14 ? 12 : 16;
      octx.font = "bold " + bFont + "px " + FONT;
      octx.fillText(b.label, b.r.x + b.r.w / 2, b.r.y + 26);
    }

    octx.fillStyle = C.dim;
    octx.font = "11px " + FONT;
    octx.fillText("PROGRESS IS SAVED TO THE ACCOUNT YOU SIGN IN WITH", W / 2, 462);

    const bb = ACC_BACK;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);
    octx.textAlign = "left";
  }

  const SKILLS_BTN = CARDS_BTN;
  const SKILL_DEFS = [
    {
      id: "test",
      name: "FAST FEET",
      desc: "0.5% MORE MOVEMENT SPEED PER LEVEL",
      max: 20,
      cost: 5,
      costStep: 2,
      x: 0,
      y: 0,
    },
  ];
  const skillLevels = {};
  try {
    skillLevels.raw = JSON.parse(localStorage.getItem("weakspot3d_skills") || "{}");
  } catch (err) {
    skillLevels.raw = {};
  }
  let skillHover = -1;
  const SKILL_NODE = { x: W / 2 - 40, y: 250, w: 80, h: 80 };
  const SKILL_RESET = { x: W / 2 - 110, y: 486, w: 220, h: 34 };

  function resetSkills() {
    const refund = skillLevels.raw.__spent || 0;
    if (refund > 0) {
      shards += refund;
      persistBest();
    }
    skillLevels.raw = {};
    try {
      localStorage.setItem("weakspot3d_skills", JSON.stringify(skillLevels.raw));
    } catch (err) {}
    // Buffs go with the tree: card multipliers, rampage and heat are cleared too.
    if (typeof cardDamageMul !== "undefined") cardDamageMul = 1;
    if (typeof rampageTime !== "undefined") rampageTime = 0;
    if (typeof player !== "undefined" && player) {
      player.heat = 0;
      player.overheated = false;
      player.shield = 0;
    }
    banner = {
      text: refund > 0 ? "SKILLS RESET  ·  +" + refund + " SHARDS" : "SKILLS RESET",
      timer: 1.8,
      color: "#ff9ae6",
    };
    tone("hurt");
  }

  function skillLevel(id) {
    return skillLevels.raw[id] | 0;
  }

  function skillCost(id) {
    const def = SKILL_DEFS.find((d) => d.id === id);
    if (!def) return 0;
    return (def.cost || 0) + skillLevel(id) * (def.costStep || 0);
  }

  function skillSpeedMul() {
    let mul = 1;
    for (let i = 0; i < SKILL_DEFS.length; i++) {
      if (SKILL_DEFS[i].id === "test") {
        mul *= 1 + 0.005 * skillLevel("test");
      }
    }
    return mul;
  }

  function buySkill(id) {
    const def = SKILL_DEFS.find((d) => d.id === id);
    if (!def) return;
    const cur = skillLevel(id);
    if (cur >= def.max) return;
    const cost = skillCost(id);
    if (shards < cost) {
      banner = { text: "NEED " + cost + " SHARDS", timer: 1.6, color: "#ff8a8a" };
      tone("hurt");
      return;
    }
    shards -= cost;
    skillLevels.raw.__spent = (skillLevels.raw.__spent || 0) + cost;
    persistBest();
    skillLevels.raw[id] = cur + 1;
    try {
      localStorage.setItem("weakspot3d_skills", JSON.stringify(skillLevels.raw));
    } catch (err) {}
    tone("cool");
  }

  function drawSkills() {
    octx.fillStyle = "rgba(6,9,14,0.9)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("SKILL TREE", W / 2, 118);
    octx.fillStyle = C.dim;
    octx.font = "12px " + FONT;
    octx.fillText("CLICK A NODE TO SPEND A POINT", W / 2, 148);
    octx.fillStyle = "#ff9ae6";
    octx.font = "bold 14px " + FONT;
    octx.fillText("SHARDS " + shards, W / 2, 176);

    const mp = mouseScreen();
    skillHover = -1;
    for (let i = 0; i < SKILL_DEFS.length; i++) {
      const d = SKILL_DEFS[i];
      const r = SKILL_NODE;
      const lvl = skillLevel(d.id);
      const over = pointInRect(mp.x, mp.y, r);
      if (over) skillHover = i;
      octx.fillStyle = over ? "rgba(40,90,130,0.85)" : "rgba(18,26,36,0.9)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = lvl > 0 ? "#6fd0ff" : "#3a4a5c";
      octx.lineWidth = 2;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = lvl >= d.max ? C.gold : C.text;
      octx.font = "bold 14px " + FONT;
      octx.fillText(d.name, r.x + r.w / 2, r.y + 34);
      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(lvl + " / " + d.max, r.x + r.w / 2, r.y + 54);
    }

    if (skillHover >= 0) {
      const d = SKILL_DEFS[skillHover];
      const bx = SKILL_NODE.x + SKILL_NODE.w + 14;
      const by = SKILL_NODE.y;
      octx.fillStyle = "rgba(8,12,18,0.96)";
      octx.fillRect(bx, by, 220, 94);
      octx.strokeStyle = "#6fd0ff";
      octx.lineWidth = 1;
      octx.strokeRect(bx + 0.5, by + 0.5, 219, 93);
      octx.textAlign = "left";
      octx.fillStyle = C.text;
      octx.font = "bold 13px " + FONT;
      octx.fillText(d.name, bx + 10, by + 20);
      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(d.desc, bx + 10, by + 40);
      octx.fillText("LEVEL " + skillLevel(d.id) + " / " + d.max, bx + 10, by + 58);
      octx.fillStyle = "#ff9ae6";
      octx.fillText(
        skillLevel(d.id) >= d.max
          ? "MAXED"
          : "COST " + skillCost(d.id) + " SHARDS",
        bx + 10,
        by + 74
      );
      octx.textAlign = "center";
    }

    const bb = LVL_BACK;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    const rb = SKILL_RESET;
    octx.fillStyle = "rgba(255,138,138,0.10)";
    octx.fillRect(rb.x, rb.y, rb.w, rb.h);
    octx.strokeStyle = "#ff8a8a";
    octx.lineWidth = 1.5;
    octx.strokeRect(rb.x + 0.5, rb.y + 0.5, rb.w - 1, rb.h - 1);
    octx.fillStyle = "#ff8a8a";
    octx.font = "bold 13px " + FONT;
    octx.fillText("RESET SKILLS", rb.x + rb.w / 2, rb.y + 22);
    octx.textAlign = "left";
  }

  function drawLevelSelect() {
    octx.fillStyle = "rgba(6,9,14,0.9)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("CHOOSE LEVEL", W / 2, 140);
    octx.fillStyle = C.dim;
    octx.font = "12px " + FONT;
    octx.fillText("PICK WHERE TO DROP IN", W / 2, 172);

    const rows = [
      { r: LVL1_RECT, title: "LEVEL 1", sub: "THE SENTINEL", color: "#6fd0ff", open: true },
      {
        r: LVL2_RECT,
        title: "LEVEL 2  ·  THE DARK",
        sub: level2Unlocked ? "THE WARLORD" : "LOCKED  ·  BEAT THE SENTINEL",
        color: level2Unlocked ? "#ff9ae6" : "#4a5a6e",
        open: level2Unlocked,
      },
    ];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      octx.fillStyle = row.open ? "rgba(20,30,44,0.9)" : "rgba(10,14,20,0.9)";
      octx.fillRect(row.r.x, row.r.y, row.r.w, row.r.h);
      octx.strokeStyle = row.color;
      octx.lineWidth = 2;
      octx.strokeRect(row.r.x + 0.5, row.r.y + 0.5, row.r.w - 1, row.r.h - 1);
      octx.fillStyle = row.color;
      octx.font = "bold 20px " + FONT;
      octx.fillText(row.title, row.r.x + row.r.w / 2, row.r.y + 26);
      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(row.sub, row.r.x + row.r.w / 2, row.r.y + 44);
    }

    const bb = LVL_BACK;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);
    octx.textAlign = "left";
  }

  function drawConsumables() {
    octx.fillStyle = "rgba(6,9,14,0.9)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("CONSUMABLES", W / 2, 118);
    octx.fillStyle = C.dim;
    octx.font = "12px " + FONT;
    octx.fillText("PICK UP TO TWO KINDS  ·  USE WITH 1 AND 2", W / 2, 146);

    for (let i = 0; i < CONSUMABLE_ORDER.length; i++) {
      const id = CONSUMABLE_ORDER[i];
      const def = CONSUMABLES[id];
      const y = 190 + i * 74;
      const r = { x: W / 2 - 260, y: y, w: 520, h: 60 };
      const on = consumableSlots.indexOf(id) >= 0;
      octx.fillStyle = on ? "rgba(30,80,120,0.55)" : "rgba(10,16,24,0.82)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = on ? "#6fd0ff" : "#2a3a4c";
      octx.lineWidth = on ? 2 : 1;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      drawConsumableIcon(id, r.x + 34, r.y + 30, 34, on);
      octx.textAlign = "left";
      octx.fillStyle = on ? C.text : "#9fb0c6";
      octx.font = "bold 18px " + FONT;
      octx.fillText(def.name, r.x + 62, r.y + 26);
      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(def.desc, r.x + 62, r.y + 46);
      octx.textAlign = "right";
      octx.fillStyle = on ? "#6fd0ff" : "#4a5a6e";
      octx.font = "11px " + FONT;
      octx.fillText(on ? "EQUIPPED" : "CLICK TO EQUIP", r.x + r.w - 16, r.y + 34);
      octx.textAlign = "center";
    }

    const bb = CONSUM_BACK;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);
    octx.textAlign = "left";
  }

  function drawSettingsButton() {
    const ab = ACCOUNT_BTN;
    octx.textAlign = "center";
    octx.fillStyle = "rgba(111,208,255,0.10)";
    octx.fillRect(ab.x, ab.y, ab.w, ab.h);
    octx.strokeStyle = "#4a7f9c";
    octx.lineWidth = 2;
    octx.strokeRect(ab.x + 0.5, ab.y + 0.5, ab.w - 1, ab.h - 1);
    octx.fillStyle = "#9fd8ff";
    octx.font = "bold 16px " + FONT;
    octx.fillText("ACCOUNT", ab.x + ab.w / 2, ab.y + 25);
    octx.textAlign = "left";
  }

  function drawSettings() {
    octx.fillStyle = "rgba(6,9,14,0.92)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("SETTINGS", W / 2, 118);
    octx.fillStyle = C.dim;
    octx.font = "13px " + FONT;
    octx.fillText("GRAPHICS", W / 2, 165);

    const max = maxGraphicsLevel();
    const rects = settingsLevelRects();
    const descs = ["LOW", "HIGH", "ULTRA"];
    const unlockedAt = [0, 2000, 5000];
    for (let i = 0; i < rects.length; i++) {
      const level = i + 1;
      const r = rects[i];
      const unlocked = level <= max;
      const selected = graphicsLevel === level;
      octx.fillStyle = selected
        ? "rgba(255,217,94,0.16)"
        : "rgba(10,16,24,0.9)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = selected
        ? C.gold
        : unlocked
        ? "#6fd0ff"
        : "#2a3a4c";
      octx.lineWidth = selected ? 2.5 : 1.5;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

      octx.fillStyle = unlocked ? C.text : "#5b6b80";
      octx.font = "bold 20px " + FONT;
      octx.fillText("GRAPHICS " + level, r.x + r.w / 2, r.y + 42);
      octx.fillStyle = unlocked ? "#9fb0c6" : "#46566c";
      octx.font = "12px " + FONT;
      octx.fillText(descs[i], r.x + r.w / 2, r.y + 70);

      octx.fillStyle = unlocked
        ? selected
          ? C.gold
          : "#6fd0ff"
        : "#7e8ea6";
      octx.font = "bold 12px " + FONT;
      if (!unlocked) {
        octx.fillText(
          unlockedAt[i] + " TOTAL KILLS",
          r.x + r.w / 2,
          r.y + r.h - 22
        );
      } else {
        octx.fillText(
          selected ? "ACTIVE" : "PRESS " + level,
          r.x + r.w / 2,
          r.y + r.h - 22
        );
      }
    }

    octx.fillStyle = "#9fb0c6";
    octx.font = "13px " + FONT;
    octx.fillText("TOTAL KILLS " + totalKills, W / 2, 414);
    const usedKey = mostUsedWeapon();
    const usedText =
      usedKey && WEAPONS[usedKey]
        ? WEAPONS[usedKey].name + " (" + weaponKills[usedKey] + ")"
        : "NONE";
    octx.fillText("MOST USED WEAPON: " + usedText, W / 2, 438);
    octx.fillStyle = "#4a5a6e";
    octx.font = "11px " + FONT;
    octx.fillText(
      "GRAPHICS 2 AT 2000 KILLS · GRAPHICS 3 AT 5000 KILLS · HITBOXES AT 3000 KILLS",
      W / 2,
      464
    );

    drawMiniButton(
      settingsSoundRect(),
      "SOUND: " + (soundOn ? "ON" : "OFF"),
      soundOn ? "#9fe8a8" : "#ff8a8a"
    );

    const hbUnlocked = hitboxesUnlocked();
    drawMiniButton(
      settingsHitboxRect(),
      hbUnlocked
        ? "HITBOXES: " + (hitboxOn ? "ON" : "OFF")
        : "HITBOXES: 3000 KILLS",
      hbUnlocked ? (hitboxOn ? "#9fe8a8" : "#ff8a8a") : "#4a5a6e"
    );

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);
    octx.textAlign = "left";
  }

  function drawGarage() {
    octx.fillStyle = "rgba(6,9,14,0.88)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("WEAPON GARAGE", W / 2, 118);

    const tabs = weaponCatRects();
    for (let i = 0; i < WEAPON_CATS.length; i++) {
      const r = tabs[i];
      const on = weaponCat === WEAPON_CATS[i].id;
      octx.fillStyle = on ? "rgba(30,80,120,0.65)" : "rgba(10,16,24,0.82)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = on ? "#6fd0ff" : "#2a3a4c";
      octx.lineWidth = on ? 2 : 1;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = on ? "#bfe9ff" : "#7e8ea6";
      octx.font = "bold 12px " + FONT;
      octx.textAlign = "center";
      octx.fillText(WEAPON_CATS[i].label, r.x + r.w / 2, r.y + 18);
      octx.textAlign = "left";
    }

    octx.save();
    octx.beginPath();
    octx.rect(ABILITY_VIEW_X, ABILITY_VIEW_Y, ABILITY_VIEW_W, ABILITY_VIEW_H);
    octx.clip();

    const list = weaponList();
    for (let i = 0; i < list.length; i++) {
      const key = list[i];
      const wdef = WEAPONS[key];
      const x = ABILITY_ROW_X;
      const y =
        ABILITY_ROW_Y0 + i * (ABILITY_ROW_H + ABILITY_ROW_GAP) - garageScroll;
      if (y + ABILITY_ROW_H < ABILITY_VIEW_Y || y > ABILITY_VIEW_Y + ABILITY_VIEW_H) {
        continue;
      }
      const sel =
        weaponCat === "offhand" ? selectedOffhand === key : selectedWeapon === key;

      octx.fillStyle = sel ? "rgba(30,80,120,0.55)" : "rgba(10,16,24,0.82)";
      octx.fillRect(x, y, ABILITY_ROW_W, ABILITY_ROW_H);
      octx.strokeStyle = sel ? "#6fd0ff" : "#2a3a4c";
      octx.lineWidth = sel ? 2 : 1;
      octx.strokeRect(x + 0.5, y + 0.5, ABILITY_ROW_W - 1, ABILITY_ROW_H - 1);

      drawWeaponIcon(key, x + 56, y + ABILITY_ROW_H / 2, sel);

      const owned = owns("weapon", key);
      octx.textAlign = "left";
      octx.fillStyle = !owned ? "#7e6a74" : sel ? C.text : "#9fb0c6";
      octx.font = "bold 20px " + FONT;
      octx.fillText(
        owned ? wdef.name : "LOCKED  ·  " + weaponPrice(key) + " SHARDS",
        x + 104,
        y + 34
      );

      octx.fillStyle = C.dim;
      octx.font = "12px " + FONT;
      octx.fillText(wdef.blurb, x + 104, y + 56);

      octx.fillStyle = sel ? "#6fd0ff" : "#4a5a6e";
      octx.font = "10px " + FONT;
      octx.fillText(sel ? "EQUIPPED" : "SELECT", x + 104, y + 80);

      octx.textAlign = "right";
      octx.font = "10px " + FONT;
      for (let st = 0; st < wdef.stats.length; st++) {
        if (!wdef.stats[st]) continue;
        octx.fillStyle = st === 0 ? "#9fb0c6" : C.dim;
        octx.fillText(wdef.stats[st], x + ABILITY_ROW_W - 28, y + 32 + st * 20);
      }
      octx.textAlign = "left";
    }
    octx.restore();

    if (list.length === 0) {
      octx.fillStyle = C.dim;
      octx.font = "14px " + FONT;
      octx.textAlign = "center";
      octx.fillText("NO WEAPONS IN THIS CATEGORY YET", W / 2, 320);
      octx.textAlign = "left";
    }

    const maxS = maxGarageScroll();
    if (maxS > 0) {
      const trackX = W - 34;
      const trackY = ABILITY_VIEW_Y;
      const trackH = ABILITY_VIEW_H;
      octx.fillStyle = "rgba(20,30,44,0.85)";
      octx.fillRect(trackX, trackY, 6, trackH);
      const thumbH = Math.max(
        28,
        trackH * (ABILITY_VIEW_H / (ABILITY_VIEW_H + maxS))
      );
      const thumbY = trackY + (garageScroll / maxS) * (trackH - thumbH);
      octx.fillStyle = "#4a6a8c";
      octx.fillRect(trackX, thumbY, 6, thumbH);
    }

    octx.textAlign = "center";
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText("SCROLL  ·  CLICK TO SELECT  ·  " + keyLabel(bindings.menu) + " / ESC BACK", W / 2, 506);

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function drawAttachButton() {
    const ab = ATTACH_BTN;
    octx.textAlign = "center";
    octx.fillStyle = "rgba(111,208,255,0.10)";
    octx.fillRect(ab.x, ab.y, ab.w, ab.h);
    octx.strokeStyle = "#4a7f9c";
    octx.lineWidth = 2;
    octx.strokeRect(ab.x + 0.5, ab.y + 0.5, ab.w - 1, ab.h - 1);
    octx.fillStyle = "#9fd8ff";
    octx.font = "bold 13px " + FONT;
    octx.fillText("ATTACHMENTS", ab.x + ab.w / 2, ab.y + 24);
    const cb3 = CONSUM_BTN;
    octx.fillStyle = "rgba(255,217,94,0.10)";
    octx.fillRect(cb3.x, cb3.y, cb3.w, cb3.h);
    octx.strokeStyle = "#a08b4a";
    octx.lineWidth = 2;
    octx.strokeRect(cb3.x + 0.5, cb3.y + 0.5, cb3.w - 1, cb3.h - 1);
    octx.fillStyle = "#ffd95e";
    octx.font = "bold 11px " + FONT;
    octx.fillText(
      "CONSUMABLES " + consumableSlots.filter(Boolean).length + "/2",
      cb3.x + cb3.w / 2,
      cb3.y + 21
    );
    octx.textAlign = "left";
  }

  function drawAttachments() {
    const wdef = WEAPONS[attachWeapon] || WEAPONS.rifle;
    const list = WEAPON_ATTACHMENTS[attachWeapon] || [];
    octx.fillStyle = "rgba(6,9,14,0.88)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("ATTACHMENTS", W / 2, 118);

    octx.fillStyle = "#9fb0c6";
    octx.font = "bold 18px " + FONT;
    octx.fillText(wdef.name, W / 2, 152);

    const px = W / 2 - 300;
    const py = 190;
    const pw = 600;
    const ph = 280;
    octx.fillStyle = "rgba(10,16,24,0.82)";
    octx.fillRect(px, py, pw, ph);
    octx.strokeStyle = "#2a3a4c";
    octx.lineWidth = 1;
    octx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

    ATTACH_ROW_RECTS.length = 0;
    if (list.length === 0) {
      octx.fillStyle = C.dim;
      octx.font = "14px " + FONT;
      octx.fillText("NO ATTACHMENTS FOR " + wdef.name, W / 2, py + ph / 2);
    } else {
      for (let i = 0; i < list.length; i++) {
        const id = list[i];
        const def =
          ATTACHMENT_DEFS.find((d) => d.id === id) || { name: id, desc: "" };
        const ry = py + 20 + i * 62;
        const rr = { x: px + 16, y: ry, w: pw - 32, h: 52 };
        ATTACH_ROW_RECTS.push(rr);
        const on = attachmentOn(attachWeapon, id);
        octx.fillStyle = on ? "rgba(30,80,120,0.55)" : "rgba(14,22,32,0.9)";
        octx.fillRect(rr.x, rr.y, rr.w, rr.h);
        octx.strokeStyle = on ? "#6fd0ff" : "#2a3a4c";
        octx.lineWidth = on ? 2 : 1;
        octx.strokeRect(rr.x + 0.5, rr.y + 0.5, rr.w - 1, rr.h - 1);
        octx.textAlign = "left";
        octx.fillStyle = on ? C.text : "#9fb0c6";
        octx.font = "bold 15px " + FONT;
        octx.fillText(def.name, rr.x + 14, rr.y + 22);
        if (def.desc) {
          octx.fillStyle = C.dim;
          octx.font = "11px " + FONT;
          octx.fillText(def.desc, rr.x + 14, rr.y + 40);
        }
        octx.textAlign = "right";
        octx.fillStyle = on ? "#6fd0ff" : "#4a5a6e";
        octx.font = "11px " + FONT;
        octx.fillText(on ? "EQUIPPED" : "CLICK TO EQUIP", rr.x + rr.w - 14, rr.y + 30);
        octx.textAlign = "center";
      }
    }

    const bb = ATTACH_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function drawAbilityIcon(key, x, y, sel) {
    octx.save();
    octx.translate(x, y);
    octx.strokeStyle = sel ? "#bfe9ff" : "#5b6b80";
    octx.fillStyle = sel ? "#bfe9ff" : "#5b6b80";
    octx.lineWidth = 2;
    if (key === "turretgun") {
      // Three diagonal bullets with dashed trails, like the reference art.
      octx.save();
      octx.rotate(-Math.PI / 4);
      for (let i = 0; i < 3; i++) {
        const bx = -11 + i * 11;
        const by = -11 + i * 11;
        // pointed nose
        octx.beginPath();
        octx.moveTo(bx + 12, by);
        octx.quadraticCurveTo(bx + 7, by - 5, bx + 2, by - 4);
        octx.lineTo(bx + 2, by + 4);
        octx.quadraticCurveTo(bx + 7, by + 5, bx + 12, by);
        octx.closePath();
        octx.fill();
        // banded tail
        octx.fillRect(bx - 6, by - 3, 6, 6);
        // dashed trail
        for (let d2 = 0; d2 < 3; d2++) {
          octx.fillRect(bx - 13 - d2 * 5, by - 1, 3, 2);
        }
      }
      octx.restore();
    } else if (key === "emergency") {
      // Top-down APC: hull, four wheels, turret and barrel.
      octx.fillRect(-11, -18, 22, 36);
      octx.fillRect(-16, -13, 5, 9);
      octx.fillRect(11, -13, 5, 9);
      octx.fillRect(-16, 4, 5, 9);
      octx.fillRect(11, 4, 5, 9);
      octx.fillRect(-6, -6, 12, 12);
      octx.fillRect(-2, -20, 4, 14);
    } else if (key === "cooldown") {
      octx.beginPath();
      octx.arc(0, 0, 16, 0, TAU);
      octx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        octx.lineTo(-Math.cos(a) * 18, -Math.sin(a) * 18);
        octx.stroke();
      }
    } else if (key === "dash") {
      octx.lineWidth = 3;
      for (let i = 0; i < 2; i++) {
        octx.beginPath();
        octx.moveTo(-16 + i * 12, 9);
        octx.lineTo(-6 + i * 12, 0);
        octx.lineTo(-16 + i * 12, -9);
        octx.stroke();
      }
    } else if (key === "rampage") {
      octx.lineWidth = 2.5;
      octx.beginPath();
      octx.moveTo(0, 15);
      octx.lineTo(11, 2);
      octx.lineTo(5, 0);
      octx.lineTo(9, -12);
      octx.lineTo(0, -4);
      octx.lineTo(-7, -13);
      octx.lineTo(-5, 0);
      octx.lineTo(-11, 5);
      octx.closePath();
      octx.stroke();
    } else if (key === "mods") {
      octx.beginPath();
      octx.arc(0, 0, 13, 0, TAU);
      octx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
        octx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        octx.stroke();
      }
      octx.beginPath();
      octx.arc(0, 0, 5, 0, TAU);
      octx.stroke();
    } else if (key === "magazine") {
      octx.strokeRect(-12, -16, 24, 32);
      octx.beginPath();
      octx.moveTo(-6, -8);
      octx.lineTo(6, -8);
      octx.moveTo(0, -14);
      octx.lineTo(0, -2);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(-6, 8);
      octx.lineTo(6, 8);
      octx.stroke();
    } else if (key === "shockwave") {
      octx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        octx.beginPath();
        octx.arc(0, 0, 5 + i * 5, 0, TAU);
        octx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
        octx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
        octx.stroke();
      }
    } else if (key === "secondwind") {
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(0, 13);
      octx.bezierCurveTo(-22, -1, -11, -18, 0, -7);
      octx.bezierCurveTo(11, -18, 22, -1, 0, 13);
      octx.stroke();
    } else if (key === "turret") {
      octx.lineWidth = 2;
      octx.strokeRect(-14, 6, 28, 11);
      octx.beginPath();
      octx.arc(0, 2, 9, 0, TAU);
      octx.stroke();
      octx.fillRect(6, -2, 14, 5);
    } else if (key === "grenadeturret") {
      octx.lineWidth = 2;
      octx.strokeRect(-14, 6, 28, 11);
      octx.beginPath();
      octx.arc(0, 2, 9, 0, TAU);
      octx.stroke();
      octx.fillRect(6, -2, 14, 5);
      octx.beginPath();
      octx.arc(-2, -13, 4, 0, TAU);
      octx.stroke();
    } else if (key === "airstrike") {
      octx.lineWidth = 2;
      octx.beginPath();
      octx.arc(0, 6, 7, 0, TAU);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(4, -2);
      octx.lineTo(10, -14);
      octx.stroke();
      octx.beginPath();
      octx.arc(-9, -13, 3, 0, TAU);
      octx.stroke();
      octx.beginPath();
      octx.arc(0, -16, 3, 0, TAU);
      octx.stroke();
      octx.beginPath();
      octx.arc(9, -13, 3, 0, TAU);
      octx.stroke();
    } else if (key === "molotov") {
      octx.lineWidth = 2;
      // Bottle with a narrow neck.
      octx.beginPath();
      octx.moveTo(-4, -7);
      octx.lineTo(-4, -2);
      octx.lineTo(-9, 3);
      octx.lineTo(-9, 14);
      octx.quadraticCurveTo(-9, 17, -6, 17);
      octx.lineTo(6, 17);
      octx.quadraticCurveTo(9, 17, 9, 14);
      octx.lineTo(9, 3);
      octx.lineTo(4, -2);
      octx.lineTo(4, -7);
      octx.closePath();
      octx.stroke();
      // Flame on the wick, leaning like a real one.
      octx.beginPath();
      octx.moveTo(-3, -8);
      octx.quadraticCurveTo(-6, -14, -1, -21);
      octx.quadraticCurveTo(1, -17, 4, -13);
      octx.quadraticCurveTo(3, -9, -3, -8);
      octx.stroke();
    } else if (key === "napalm") {
      octx.lineWidth = 2;
      // Burning ground: a scorched line with three flames on it.
      octx.beginPath();
      octx.moveTo(-18, 15);
      octx.lineTo(18, 15);
      octx.stroke();
      for (let i = -1; i <= 1; i++) {
        const fx = i * 10;
        octx.beginPath();
        octx.moveTo(fx, 11);
        octx.bezierCurveTo(fx - 5, 6, fx - 3, -2, fx, -8);
        octx.bezierCurveTo(fx + 3, -2, fx + 5, 6, fx, 11);
        octx.stroke();
      }
    } else {
      octx.beginPath();
      octx.arc(0, 0, 16, 0, TAU);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(-8, 0);
      octx.lineTo(8, 0);
      octx.stroke();
    }
    octx.restore();
  }

  function drawAbilities() {
    octx.fillStyle = "rgba(6,9,14,0.88)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("ABILITIES", W / 2, 118);

    octx.fillStyle = C.dim;
    octx.font = "13px " + FONT;
    octx.fillText("CHOOSE AN ABILITY", W / 2, 144);
    octx.fillStyle = "#ff9ae6";
    octx.font = "bold 14px " + FONT;
    octx.fillText("SHARDS " + shards + "   ·   " + ABILITY_PRICE + " PER ABILITY", W / 2, 166);

    octx.save();
    octx.beginPath();
    octx.rect(ABILITY_VIEW_X, ABILITY_VIEW_Y, ABILITY_VIEW_W, ABILITY_VIEW_H);
    octx.clip();

    for (let i = 0; i < ABILITY_ORDER.length; i++) {
      const key = ABILITY_ORDER[i];
      const adef = ABILITIES[key];
      const x = ABILITY_ROW_X;
      const y =
        ABILITY_ROW_Y0 + i * (ABILITY_ROW_H + ABILITY_ROW_GAP) - abilityScroll;
      if (y + ABILITY_ROW_H < ABILITY_VIEW_Y || y > ABILITY_VIEW_Y + ABILITY_VIEW_H) {
        continue;
      }
      const sel = selectedAbility === key;
      const owned = owns("ability", key);

      octx.fillStyle = !owned
        ? "rgba(10,14,20,0.92)"
        : sel
        ? "rgba(30,80,120,0.55)"
        : "rgba(10,16,24,0.82)";
      octx.fillRect(x, y, ABILITY_ROW_W, ABILITY_ROW_H);
      octx.strokeStyle = !owned ? "#4a3a44" : sel ? "#6fd0ff" : "#2a3a4c";
      octx.lineWidth = sel ? 2 : 1;
      octx.strokeRect(x + 0.5, y + 0.5, ABILITY_ROW_W - 1, ABILITY_ROW_H - 1);

      drawAbilityIcon(key, x + 56, y + ABILITY_ROW_H / 2, sel);

      octx.textAlign = "left";
      octx.fillStyle = !owned ? "#7e6a74" : sel ? C.text : "#9fb0c6";
      octx.font = "bold 20px " + FONT;
      octx.fillText(owned ? adef.name : "LOCKED  ·  " + ABILITY_PRICE + " SHARDS", x + 104, y + 34);

      octx.fillStyle = C.dim;
      octx.font = "12px " + FONT;
      octx.fillText(adef.blurb, x + 104, y + 56);

      octx.fillStyle = sel ? "#6fd0ff" : "#4a5a6e";
      octx.font = "10px " + FONT;
      octx.fillText(sel ? "EQUIPPED" : "SELECT", x + 104, y + 80);

      octx.textAlign = "right";
      octx.font = "10px " + FONT;
      let statList = adef.stats;
      if (
        key === "dash" ||
        key === "rampage" ||
        key === "shockwave" ||
        key === "turret" ||
        key === "grenadeturret" ||
        key === "airstrike"
      ) {
        statList = [
          keyLabel(bindings.ability) + " TO USE",
          adef.stats[1],
          adef.stats[2],
        ];
      }
      for (let st = 0; st < statList.length; st++) {
        if (!statList[st]) continue;
        octx.fillStyle = st === 0 ? "#9fb0c6" : C.dim;
        octx.fillText(statList[st], x + ABILITY_ROW_W - 28, y + 32 + st * 20);
      }
      octx.textAlign = "left";
    }
    octx.restore();

    const maxS = maxAbilityScroll();
    if (maxS > 0) {
      const trackX = W - 34;
      const trackY = ABILITY_VIEW_Y;
      const trackH = ABILITY_VIEW_H;
      octx.fillStyle = "rgba(20,30,44,0.85)";
      octx.fillRect(trackX, trackY, 6, trackH);
      const thumbH = Math.max(
        28,
        trackH * (ABILITY_VIEW_H / (ABILITY_VIEW_H + maxS))
      );
      const thumbY = trackY + (abilityScroll / maxS) * (trackH - thumbH);
      octx.fillStyle = "#4a6a8c";
      octx.fillRect(trackX, thumbY, 6, thumbH);
    }

    octx.textAlign = "center";
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText("SCROLL  ·  CLICK TO SELECT  ·  " + keyLabel(bindings.menu) + " / ESC BACK", W / 2, 506);

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function drawEnemyGlyph(type, x, y) {
    const t = TYPES[type];
    octx.save();
    octx.translate(x, y);
    octx.fillStyle = t.color;
    octx.strokeStyle = "rgba(232,243,255,0.45)";
    octx.lineWidth = 2;
    octx.beginPath();
    if (
      type === "runner" ||
      type === "rusher" ||
      type === "ravager" ||
      type === "splitter" ||
      type === "breaker"
    ) {
      octx.moveTo(0, -16);
      octx.lineTo(14, 0);
      octx.lineTo(0, 16);
      octx.lineTo(-14, 0);
    } else if (type === "charger") {
      octx.rect(-19, -10, 38, 20);
    } else if (type === "spitter" || type === "warden") {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 6;
        const px = Math.cos(a) * 16;
        const py = Math.sin(a) * 16;
        if (i === 0) octx.moveTo(px, py);
        else octx.lineTo(px, py);
      }
    } else if (type === "brute" || type === "lead" || type === "elitelead") {
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 8;
        const px = Math.cos(a) * 17;
        const py = Math.sin(a) * 17;
        if (i === 0) octx.moveTo(px, py);
        else octx.lineTo(px, py);
      }
    } else if (type === "necromancer") {
      octx.moveTo(0, -19);
      octx.lineTo(14, 15);
      octx.lineTo(-14, 15);
    } else if (type === "healer") {
      octx.moveTo(-5, -16);
      octx.lineTo(5, -16);
      octx.lineTo(5, -5);
      octx.lineTo(16, -5);
      octx.lineTo(16, 5);
      octx.lineTo(5, 5);
      octx.lineTo(5, 16);
      octx.lineTo(-5, 16);
      octx.lineTo(-5, 5);
      octx.lineTo(-16, 5);
      octx.lineTo(-16, -5);
      octx.lineTo(-5, -5);
    } else {
      octx.rect(-14, -14, 28, 28);
    }
    octx.closePath();
    octx.fill();
    octx.stroke();
    if (type === "shield" || type === "bulwark") {
      octx.fillStyle = "rgba(169,212,232,0.85)";
      octx.fillRect(-21, -11, 5, 22);
    }
    if (
      type === "lead" ||
      type === "armored" ||
      type === "elitelead" ||
      type === "ravager" ||
      type === "bulwark" ||
      type === "general"
    ) {
      octx.strokeStyle = "rgba(255,255,255,0.55)";
      octx.beginPath();
      octx.arc(0, 0, 20, 0, TAU);
      octx.stroke();
    }
    octx.restore();
  }

  function drawEnemyIndex() {
    octx.fillStyle = "rgba(6,9,14,0.9)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 36px " + FONT;
    octx.fillText("ENEMY INDEX", W / 2, 92);

    const catRects = enemyIndexCatRects();
    for (let c = 0; c < catRects.length; c++) {
      const r = catRects[c];
      const active = enemyIndexCategory === r.cat;
      octx.fillStyle = active
        ? "rgba(255,217,94,0.16)"
        : "rgba(30,80,120,0.3)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = active ? C.gold : "#6fd0ff";
      octx.lineWidth = active ? 2 : 1.5;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = active ? C.gold : "#bfe9ff";
      octx.font = "bold 13px " + FONT;
      octx.fillText(r.cat, r.x + r.w / 2, r.y + 20);
    }

    octx.fillStyle = C.dim;
    octx.font = "12px " + FONT;
    octx.fillText(
      "GLOWING CORES INSTANTLY KILL",
      W / 2,
      158
    );

    octx.save();
    octx.beginPath();
    octx.rect(ABILITY_VIEW_X, ABILITY_VIEW_Y, ABILITY_VIEW_W, ABILITY_VIEW_H);
    octx.clip();

    const entries = indexEntries();
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      const t = TYPES[item.type];
      const x = ABILITY_ROW_X;
      const y =
        ABILITY_ROW_Y0 + i * (ABILITY_ROW_H + ABILITY_ROW_GAP) - indexScroll;
      if (y + ABILITY_ROW_H < ABILITY_VIEW_Y || y > ABILITY_VIEW_Y + ABILITY_VIEW_H) {
        continue;
      }

      octx.fillStyle = "rgba(10,16,24,0.82)";
      octx.fillRect(x, y, ABILITY_ROW_W, ABILITY_ROW_H);
      octx.strokeStyle = "#2a3a4c";
      octx.lineWidth = 1;
      octx.strokeRect(x + 0.5, y + 0.5, ABILITY_ROW_W - 1, ABILITY_ROW_H - 1);

      drawEnemyGlyph(item.type, x + 52, y + ABILITY_ROW_H / 2);

      const known = hasLogbook(item.type);
      // Without the logbook every label is static that shakes and reshuffles,
      // a few times a second rather than on every frame.
      // A real clock keeps the scramble alive in menus too (game time pauses).
      scrambleTick = Math.floor(performance.now() / 320);
      const jrand = (n) => {
        const v = Math.sin(scrambleTick * 12.9898 + n * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      const jx = known ? 0 : (jrand(1) - 0.5) * 9;
      const jy = known ? 0 : (jrand(2) - 0.5) * 9;
      octx.textAlign = "left";
      octx.fillStyle = known ? C.text : "#8a7a84";
      octx.font = "bold 20px " + FONT;
      octx.fillText(
        known ? item.type.toUpperCase() : scramble(item.type.length + 2),
        x + 96 + jx,
        y + 32 + jy
      );

      octx.fillStyle = known ? "#6fd0ff" : "#5a6a80";
      octx.font = "11px " + FONT;
      octx.fillText(
        known ? item.role : scramble(6),
        x + 96 + jx,
        y + 54 + jy
      );

      octx.fillStyle = C.dim;
      if (known) {
        // A long description can be given as an array of lines to keep it inside
        // the row instead of running past the box.
        const descLines = Array.isArray(item.desc) ? item.desc : [item.desc];
        if (descLines.length > 1) {
          octx.font = "11px " + FONT;
          for (let d = 0; d < descLines.length; d++) {
            octx.fillText(descLines[d], x + 96, y + 68 + d * 14);
          }
        } else {
          octx.font = "12px " + FONT;
          octx.fillText(descLines[0], x + 96, y + 76);
        }
      } else {
        octx.font = "12px " + FONT;
        octx.fillStyle = "#6a5a66";
        octx.fillText(scramble(32), x + 96 + jx, y + 72 + jy);
        octx.fillText(scramble(26), x + 96 + jx, y + 86 + jy);
      }

      octx.textAlign = "right";
      octx.fillStyle = known ? "#9fb0c6" : "#4a5a6e";
      octx.font = "12px " + FONT;
      octx.fillText(
        known ? "HP " + t.hp : "HP " + scramble(3),
        x + ABILITY_ROW_W - 28 + jx * 0.5,
        y + 32 + jy
      );

      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(
        known ? "SPEED " + t.speed.toFixed(1) : scramble(11),
        x + ABILITY_ROW_W - 28 + jx * 0.5,
        y + 54 + jy
      );

      let resist = "";
      if (item.type === "shield") {
        resist = "SHIELD: LASER -50%";
      } else if (item.type === "elitelead") {
        resist = "RESIST SCALES WITH SHIELD";
      } else if (t.resist) {
        const parts = [];
        if (t.resist.bullet !== undefined) {
          parts.push("BULLET -" + Math.round((1 - t.resist.bullet) * 100) + "%");
        }
        if (t.resist.fire !== undefined) {
          parts.push("FIRE -" + Math.round((1 - t.resist.fire) * 100) + "%");
        }
        resist = parts.join("  ");
      }
      if (!known) resist = scramble(13);
      if (resist) octx.fillText(resist, x + ABILITY_ROW_W - 28, y + 76);
      octx.textAlign = "left";
    }
    octx.restore();

    const maxS = maxIndexScroll();
    if (maxS > 0) {
      const trackX = W - 34;
      const trackY = ABILITY_VIEW_Y;
      const trackH = ABILITY_VIEW_H;
      octx.fillStyle = "rgba(20,30,44,0.85)";
      octx.fillRect(trackX, trackY, 6, trackH);
      const thumbH = Math.max(
        28,
        trackH * (ABILITY_VIEW_H / (ABILITY_VIEW_H + maxS))
      );
      const thumbY = trackY + (indexScroll / maxS) * (trackH - thumbH);
      octx.fillStyle = "#4a6a8c";
      octx.fillRect(trackX, thumbY, 6, thumbH);
    }

    octx.textAlign = "center";
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText("SCROLL  ·  " + keyLabel(bindings.menu) + " / ESC BACK", W / 2, 506);

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function drawDead() {
    octx.fillStyle = "rgba(30,4,9,0.62)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";

    octx.fillStyle = C.alert;
    octx.font = "bold 60px " + FONT;
    octx.fillText("YOU DIED", W / 2, 218);

    octx.fillStyle = C.text;
    octx.font = "bold 20px " + FONT;
    octx.fillText("WAVE " + wave, W / 2, 278);

    octx.fillStyle = C.dim;
    octx.font = "16px " + FONT;
    octx.fillText("KILLS " + score + "        BEST " + best, W / 2, 318);

    octx.fillStyle = C.gold;
    octx.font = "bold 18px " + FONT;
    octx.fillText("CLICK / R RETRY   ·   " + keyLabel(bindings.menu) + " MENU", W / 2, 420);

    octx.textAlign = "left";
  }

  function drawPaused() {
    octx.fillStyle = "rgba(6,9,14,0.66)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 44px " + FONT;
    octx.fillText("PAUSED", W / 2, H / 2);

    octx.fillStyle = C.dim;
    octx.font = "14px " + FONT;
    octx.fillText(
      keyLabel(bindings.pause) + " / ESC TO RESUME",
      W / 2,
      H / 2 + 34
    );
    octx.fillText(
      keyLabel(bindings.menu) + " · RETURN TO MENU",
      W / 2,
      H / 2 + 60
    );
    octx.textAlign = "left";
  }

  function drawGroundCircle(x, z, r, color, lw) {
    const segs = 20;
    octx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const q = projectTo(x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r);
      if (i === 0) octx.moveTo(q.x, q.y);
      else octx.lineTo(q.x, q.y);
    }
    octx.strokeStyle = color;
    octx.lineWidth = lw || 1.5;
    octx.stroke();
  }

  function drawGroundRect(minX, minZ, maxX, maxZ, color) {
    const a = projectTo(minX, 0.05, minZ);
    const ax = a.x;
    const ay = a.y;
    const b = projectTo(maxX, 0.05, minZ);
    const bx = b.x;
    const by = b.y;
    const c = projectTo(maxX, 0.05, maxZ);
    const cx = c.x;
    const cy = c.y;
    const d = projectTo(minX, 0.05, maxZ);
    const dx = d.x;
    const dy = d.y;
    octx.beginPath();
    octx.moveTo(ax, ay);
    octx.lineTo(bx, by);
    octx.lineTo(cx, cy);
    octx.lineTo(dx, dy);
    octx.closePath();
    octx.strokeStyle = color || "rgba(150,170,190,0.6)";
    octx.lineWidth = 1;
    octx.stroke();
  }

  const hbSphereGeo = new THREE.SphereGeometry(1, 12, 8);
  const hbBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const hbBodyMat = new THREE.MeshBasicMaterial({
    color: 0xff4444,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const hbWeakMat = new THREE.MeshBasicMaterial({
    color: 0xffb43c,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const hbShieldMat = new THREE.MeshBasicMaterial({
    color: 0xff4444,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const hbWallMat = new THREE.MeshBasicMaterial({
    color: 0x6688ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const hbPlayerMat = new THREE.MeshBasicMaterial({
    color: 0x50ff82,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  let hbRoot = null;
  const hbMeshes = [];
  let hbCursor = 0;

  function hbPlace(geo, mat, x, y, z, sx, sy, sz, rotY) {
    let m = hbMeshes[hbCursor];
    if (!m) {
      m = new THREE.Mesh(geo, mat);
      m.visible = false;
      hbRoot.add(m);
      hbMeshes.push(m);
    }
    hbCursor++;
    m.geometry = geo;
    m.material = mat;
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = rotY || 0;
    m.visible = true;
  }

  function updateHitboxes() {
    hbCursor = 0;
    if (!hitboxVisible() || state !== "playing") {
      if (hbRoot) hbRoot.visible = false;
      for (let i = 0; i < hbMeshes.length; i++) hbMeshes[i].visible = false;
      return;
    }
    if (hbRoot) hbRoot.visible = true;
    if (!hbRoot) {
      hbRoot = new THREE.Group();
      scene.add(hbRoot);
    }
    const wallH = 1.8;
    for (let i = 0; i < GATES.length; i++) {
      const g = GATES[i];
      if (g.open) continue;
      hbPlace(hbBoxGeo, hbWallMat, g.x, 0.9, g.z, g.w, 1.8, g.d, 0);
    }
    for (let i = 0; i < INNER_WALLS.length; i++) {
      const wl = INNER_WALLS[i];
      hbPlace(
        hbBoxGeo,
        hbWallMat,
        (wl.minX + wl.maxX) * 0.5,
        wallH * 0.5,
        (wl.minZ + wl.maxZ) * 0.5,
        wl.maxX - wl.minX,
        wallH,
        wl.maxZ - wl.minZ,
        0
      );
    }
    const border = 0.5;
    hbPlace(hbBoxGeo, hbWallMat, 0, wallH * 0.5, -HALF_D, HALF_W * 2, wallH, border, 0);
    hbPlace(hbBoxGeo, hbWallMat, 0, wallH * 0.5, HALF_D, HALF_W * 2, wallH, border, 0);
    hbPlace(hbBoxGeo, hbWallMat, -HALF_W, wallH * 0.5, 0, border, wallH, HALF_D * 2, 0);
    hbPlace(hbBoxGeo, hbWallMat, HALF_W, wallH * 0.5, 0, border, wallH, HALF_D * 2, 0);

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      if (e.type === "ghost" && !e.ghostVisible) continue;
      const bodyY = e.body ? e.body.position.y : 1;
      hbPlace(hbSphereGeo, hbBodyMat, e.x, bodyY, e.z, e.r, e.r, e.r, 0);
      if (e.weakR && e.orbit) {
        const wx = e.x + Math.cos(e.weakAngle || 0) * e.orbit;
        const wz = e.z + Math.sin(e.weakAngle || 0) * e.orbit;
        hbPlace(hbSphereGeo, hbWeakMat, wx, WEAK_Y, wz, e.weakR, e.weakR, e.weakR, 0);
      }
      // Directional shield: the red box a bullet has to cross to be blocked.
      if (hasDirShield(e) && e.shieldHp > 0) {
        const c = shieldCenter(e);
        const hw = shieldHalfWidth(e);
        hbPlace(
          hbBoxGeo,
          hbShieldMat,
          c.x + c.fx * 0.7,
          1.1,
          c.z + c.fz * 0.7,
          hw * 2,
          2.2,
          2.2,
          Math.atan2(c.fx, c.fz)
        );
      }
    }
    if (player.alive) {
      hbPlace(
        hbSphereGeo,
        hbPlayerMat,
        player.x,
        0.9,
        player.z,
        player.r,
        player.r,
        player.r,
        0
      );
      if (shieldHeld()) {
        const fx = player.aimX;
        const fz = player.aimZ;
        const mid = (SHIELD_HB_NEAR + SHIELD_HB_FAR) * 0.5;
        hbPlace(
          hbBoxGeo,
          hbShieldMat,
          player.x + fx * mid,
          1.0,
          player.z + fz * mid,
          SHIELD_HB_HALF_W * 2,
          2.0,
          SHIELD_HB_FAR - SHIELD_HB_NEAR,
          Math.atan2(fx, fz)
        );
      }
    }
    for (let i = 0; i < minions.length; i++) {
      const mm = minions[i];
      if (mm.dead) continue;
      hbPlace(hbSphereGeo, hbPlayerMat, mm.x, 0.9, mm.z, mm.r, mm.r, mm.r, 0);
    }
    if (turret) {
      hbPlace(hbSphereGeo, hbPlayerMat, turret.x, 1, turret.z, 1.2, 1.2, 1.2, 0);
    }
    for (let i = hbCursor; i < hbMeshes.length; i++) hbMeshes[i].visible = false;
  }

  function drawStunStars(x, y, t) {
    octx.save();
    octx.fillStyle = "#ffe08a";
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + (i * TAU) / 3;
      const sx = x + Math.cos(a) * 14;
      const sy = y - 26 + Math.sin(a) * 5;
      octx.beginPath();
      octx.arc(sx, sy, 3, 0, TAU);
      octx.fill();
    }
    octx.restore();
  }

  function drawWorldAnnotations() {
    const m = mouseScreen();

    if (state === "playing" && !paused) {
      const p = projectTo(player.x, BULLET_Y, player.z);
      const px = p.x;
      const py = p.y;

      for (let si = 0; si < enemies.length; si++) {
        const se = enemies[si];
        if (!se.dead && se.stunT > 0) {
          const sp = projectTo(se.x, 2.6, se.z);
          drawStunStars(sp.x, sp.y, time);
        }
      }
      if (player.stun > 0) {
        const pp2 = projectTo(player.x, 2.0, player.z);
        drawStunStars(pp2.x, pp2.y, time);
      }

      const portal = portalNear();
      if (portal) {
        const pp = projectTo(portal.x, 2.4, portal.z);
        octx.font = "bold 14px " + FONT;
        octx.textAlign = "center";
        octx.fillStyle = "#ffe08a";
        octx.fillText(
          "INTERACT  ·  " + portal.label + "  [" + keyLabel(bindings.interact || "KeyE") + "]",
          pp.x,
          pp.y
        );
        octx.textAlign = "left";
      }

      if (gunInRange()) {
        const gp = projectTo(gunTurret.x, 2.8, gunTurret.z);
        octx.font = "bold 13px " + FONT;
        octx.textAlign = "center";
        octx.fillStyle = "#ffe08a";
        octx.fillText(
          "ABILITY [" + keyLabel(bindings.ability) + "]  ·  CARRY",
          gp.x,
          gp.y
        );
        octx.fillStyle = "#bfe9ff";
        octx.fillText(
          "INTERACT [" + keyLabel(bindings.interact || "KeyE") + "]  ·  MOUNT",
          gp.x,
          gp.y + 16
        );
        octx.textAlign = "left";
      }

      if (gunTurret && gunTurret.task) {
        const bp = projectTo(gunTurret.x, 3.1, gunTurret.z);
        const bw = 66;
        const bh = 6;
        const bx = bp.x - bw / 2;
        const by = bp.y;
        octx.fillStyle = "rgba(8,12,18,0.85)";
        octx.fillRect(bx, by, bw, bh);
        octx.fillStyle = "#ffd95e";
        octx.fillRect(
          bx,
          by,
          bw * Math.min(1, gunTurret.timer / 5),
          bh
        );
        octx.strokeStyle = "#a08b4a";
        octx.lineWidth = 1;
        octx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      }

      if (activeWeapon.pellets > 1) {
        const base = Math.atan2(player.aimZ, player.aimX);
        const half = activeWeapon.spread / 2;
        const range = activeWeapon.speed * activeWeapon.life;
        const segs = 12;
        octx.beginPath();
        octx.moveTo(px, py);
        for (let i = 0; i <= segs; i++) {
          const a = base - half + (activeWeapon.spread * i) / segs;
          const wx = player.x + Math.cos(a) * range;
          const wz = player.z + Math.sin(a) * range;
          const point = projectTo(wx, BULLET_Y, wz);
          octx.lineTo(point.x, point.y);
        }
        octx.closePath();
        octx.fillStyle = "rgba(120,220,255,0.08)";
        octx.fill();
        octx.strokeStyle = "rgba(120,220,255,0.30)";
        octx.lineWidth = 1;
        octx.stroke();
      }

      if (hitscanBeamT > 0) {
        let ba = projectTo(player.x, BULLET_Y, player.z);
        const bax = ba.x;
        const bay = ba.y;
        ba = projectTo(hitBeam.x, BULLET_Y, hitBeam.z);
        octx.strokeStyle = activeWeapon.laser
          ? "rgba(255,120,120,0.9)"
          : "rgba(180,240,255,0.85)";
        octx.lineWidth = 3;
        octx.beginPath();
        octx.moveTo(bax, bay);
        octx.lineTo(ba.x, ba.y);
        octx.stroke();
      }

      for (let i = 0; i < staffBeams.length; i++) {
        const sb = staffBeams[i];
        const s1 = projectTo(sb.x1, BULLET_Y, sb.z1);
        const s2 = projectTo(sb.x2, BULLET_Y, sb.z2);
        const k = Math.max(0, sb.t / sb.max);
        octx.strokeStyle = "rgba(168,85,247," + (0.5 * k).toFixed(3) + ")";
        octx.lineWidth = 7;
        octx.beginPath();
        octx.moveTo(s1.x, s1.y);
        octx.lineTo(s2.x, s2.y);
        octx.stroke();
        octx.strokeStyle = "rgba(216,180,254," + (0.95 * k).toFixed(3) + ")";
        octx.lineWidth = 2;
        octx.beginPath();
        octx.moveTo(s1.x, s1.y);
        octx.lineTo(s2.x, s2.y);
        octx.stroke();
      }

      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        if (e.type === "charger" && e.st === "wind") {
          let a = projectTo(e.x, 0.08, e.z);
          const ax = a.x;
          const ay = a.y;
          a = projectTo(e.x + e.dvx * 14, 0.08, e.z + e.dvz * 14);
          octx.strokeStyle = "rgba(200,90,240,0.28)";
          octx.lineWidth = 9;
          octx.beginPath();
          octx.moveTo(ax, ay);
          octx.lineTo(a.x, a.y);
          octx.stroke();
        } else if (e.type === "spitter" && e.st === "wind") {
          let a = projectTo(e.x, 0.08, e.z);
          const ax = a.x;
          const ay = a.y;
          a = projectTo(player.x, 0.08, player.z);
          octx.strokeStyle = "rgba(255,150,80,0.35)";
          octx.lineWidth = 2;
          octx.beginPath();
          octx.moveTo(ax, ay);
          octx.lineTo(a.x, a.y);
          octx.stroke();
        } else if (e.type === "warden" && e.st === "wind") {
          const fx = typeof e.faceX === "number" ? e.faceX : 0;
          const fz = typeof e.faceZ === "number" ? e.faceZ : 1;
          const a = Math.atan2(fz, fx);
          const half = WARDEN_CONE / 2;
          const segs = 14;
          const p0 = projectTo(e.x, 0.06, e.z);
          octx.beginPath();
          octx.moveTo(p0.x, p0.y);
          for (let s = 0; s <= segs; s++) {
            const ang = a - half + (WARDEN_CONE * s) / segs;
            const q = projectTo(
              e.x + Math.cos(ang) * WARDEN_RANGE,
              0.06,
              e.z + Math.sin(ang) * WARDEN_RANGE
            );
            octx.lineTo(q.x, q.y);
          }
          octx.closePath();
          const pulse = 0.5 + 0.5 * Math.sin(time * 18);
          octx.fillStyle = "rgba(255,90,100," + (0.10 + 0.08 * pulse).toFixed(3) + ")";
          octx.fill();
          octx.strokeStyle = "rgba(255,90,100," + (0.45 + 0.25 * pulse).toFixed(3) + ")";
          octx.lineWidth = 2;
          octx.stroke();
        } else if (e.type === "necromancer" && e.st === "summon") {
          const c = projectTo(e.x, 0.05, e.z);
          const prog = 1 - clamp(e.stT / 2.0, 0, 1);
          const rad = 1.4 + prog * 3.4;
          const pulse = 0.5 + 0.5 * Math.sin(time * 20);
          octx.beginPath();
          octx.arc(c.x, c.y, rad, 0, TAU);
          octx.fillStyle = "rgba(150,90,240," + (0.1 + 0.08 * pulse).toFixed(3) + ")";
          octx.fill();
          octx.strokeStyle = "rgba(200,140,255," + (0.5 + 0.3 * pulse).toFixed(3) + ")";
          octx.lineWidth = 2;
          octx.stroke();
        }
      }

      for (let i = 0; i < markers.length; i++) {
        const mk = markers[i];
        if (mk.timer > 2) continue;
        const p = projectTo(mk.x, 0.03, mk.z);
        const px = p.x;
        const py = p.y;
        const pulse = 0.5 + 0.5 * Math.sin(time * 14 + mk.x * 0.5);
        octx.strokeStyle = "rgba(255,80,90," + (0.2 + 0.5 * pulse).toFixed(3) + ")";
        octx.lineWidth = 2;
        octx.beginPath();
        octx.arc(px, py, 13 + 4 * pulse, 0, TAU);
        octx.stroke();
        octx.beginPath();
        octx.moveTo(px - 20, py);
        octx.lineTo(px - 8, py);
        octx.moveTo(px + 8, py);
        octx.lineTo(px + 20, py);
        octx.moveTo(px, py - 20);
        octx.lineTo(px, py - 8);
        octx.moveTo(px, py + 8);
        octx.lineTo(px, py + 20);
        octx.stroke();
      }

      // The player's airstrike shows one large strike marker instead of one
      // ring per bomb; hostile (enemy) strikes keep their per-bomb warnings.
      if (strikeMark) {
        const sm = strikeMark;
        const p = projectTo(sm.x, 0.04, sm.z);
        const pxPer = W / (CAM_HALF_W * 2);
        const rad = Math.max(20, sm.radius * pxPer);
        const pulse = 0.5 + 0.5 * Math.sin(time * 9);
        const fade = clamp(sm.t / 0.45, 0, 1);
        octx.fillStyle =
          "rgba(255,92,84," + ((0.09 + 0.07 * pulse) * fade).toFixed(3) + ")";
        octx.beginPath();
        octx.arc(p.x, p.y, rad, 0, TAU);
        octx.fill();
        octx.strokeStyle =
          "rgba(255,120,96," + ((0.45 + 0.3 * pulse) * fade).toFixed(3) + ")";
        octx.lineWidth = 2;
        octx.beginPath();
        octx.arc(p.x, p.y, rad, 0, TAU);
        octx.stroke();
        octx.beginPath();
        octx.arc(p.x, p.y, rad * 0.55, 0, TAU);
        octx.stroke();
        octx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = k * (TAU / 4);
          octx.moveTo(
            p.x + Math.cos(a) * rad * 0.72,
            p.y + Math.sin(a) * rad * 0.72
          );
          octx.lineTo(
            p.x + Math.cos(a) * rad * 1.18,
            p.y + Math.sin(a) * rad * 1.18
          );
        }
        octx.stroke();
      }

      for (let i = 0; i < bombs.length; i++) {
        const b = bombs[i];
        if (b.dead) continue;
        if (!b.hostile) continue;
        const p = projectTo(b.x, 0.04, b.z);
        const pulse = 0.5 + 0.5 * Math.sin(time * 16 + b.x * 0.3);
        const r = 10 + 3 * pulse;
        octx.strokeStyle =
          "rgba(255,90,90," + (0.35 + 0.4 * pulse).toFixed(3) + ")";
        octx.lineWidth = 2;
        octx.beginPath();
        octx.arc(p.x, p.y, r, 0, TAU);
        octx.stroke();
        octx.beginPath();
        octx.arc(p.x, p.y, r * 0.5, 0, TAU);
        octx.stroke();
      }

      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead) continue;
        if (e.type === "ghost" && !e.ghostVisible) continue;
        const p = projectTo(e.x, e.barY, e.z);
        const px = p.x;
        const py = p.y;
        if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
        const w = Math.max(16, e.r * 24);
        const hgt = 4;
        const frac = clamp(e.hp / e.maxHp, 0, 1);
        octx.fillStyle = "rgba(6,10,15,0.82)";
        octx.fillRect(px - w / 2 - 1, py - hgt / 2 - 1, w + 2, hgt + 2);
        octx.fillStyle = frac > 0.5 ? "#6ee7a0" : frac > 0.25 ? "#ffd95e" : "#ff6b7d";
        octx.fillRect(px - w / 2, py - hgt / 2, w * frac, hgt);
        if (e.shieldHp > 0 && e.shieldMax > 0) {
          const sfrac = clamp(e.shieldHp / e.shieldMax, 0, 1);
          const sy = py - hgt - 5;
          octx.fillStyle = "rgba(6,10,15,0.82)";
          octx.fillRect(px - w / 2 - 1, sy - 1, w + 2, 5);
          octx.fillStyle = "#8fe6ff";
          octx.fillRect(px - w / 2, sy, w * sfrac, 3);
        }
      }
    }

    if (turret && turret.ability) {
      const tp = projectTo(turret.x, 1.6, turret.z);
      const tw = 46;
      const frac = clamp(turret.hp / turret.maxHp, 0, 1);
      octx.fillStyle = "rgba(6,10,15,0.82)";
      octx.fillRect(tp.x - tw / 2 - 1, tp.y - 3, tw + 2, 6);
      octx.fillStyle = "#9fe8a8";
      octx.fillRect(tp.x - tw / 2, tp.y - 2, tw * frac, 4);
      octx.textAlign = "center";
      octx.fillStyle = "#bfe9ff";
      octx.font = "9px " + FONT;
      octx.fillText(
        turret.kind === "grenade" ? "G-TURRET" : "TURRET",
        tp.x,
        tp.y - 8
      );
      octx.textAlign = "left";
    }

    drawParticlesFx();

    // Boss laser telegraph: red creeps in from the corners of the stage.
    if (bossRed > 0.001) {
      const grad = octx.createRadialGradient(
        W / 2,
        H / 2,
        H * 0.12,
        W / 2,
        H / 2,
        H * 0.78
      );
      grad.addColorStop(0, "rgba(255,40,40,0)");
      grad.addColorStop(
        1,
        "rgba(255,24,24," + (0.6 * bossRed).toFixed(3) + ")"
      );
      octx.fillStyle = grad;
      octx.fillRect(0, 0, W, H);
    }
  }

  function drawParticlesFx() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const s = p.size * (p.life / p.max);
      if (s <= 0.4) continue;
      const q = projectTo(p.x, p.y, p.z);
      if (p.flame) {
        octx.globalCompositeOperation = "lighter";
        octx.globalAlpha = Math.min(1, 0.3 + p.life / p.max);
        octx.fillStyle = p.color;
        octx.beginPath();
        octx.arc(q.x, q.y, s * 0.65, 0, TAU);
        octx.fill();
        octx.globalAlpha = 1;
        octx.globalCompositeOperation = "source-over";
      } else {
        octx.fillStyle = p.color;
        octx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
    }
  }

  function drawOverlay() {
    if (view.style.cursor !== "none") view.style.cursor = "none";
    octx.clearRect(0, 0, W, H);

    if (!bridgeCut && !sentinelCut && !doorCut) {
      drawWorldAnnotations();

      if (state === "playing" || state === "dead") drawHud();
    } else {
      drawParticlesFx();
    }

    if (level2 && (state === "playing" || state === "dead") && !paused) {
      const c = projectTo(player.x, 0.6, player.z);
      const hasFlash = attachmentOn(selectedWeapon, "flashlight");
      darkCtx.globalCompositeOperation = "source-over";
      darkCtx.clearRect(0, 0, W, H);
      darkCtx.fillStyle = "rgba(0,0,0,0.96)";
      darkCtx.fillRect(0, 0, W, H);
      darkCtx.globalCompositeOperation = "destination-out";
      // Base sight: a 50px pocket around the player in every direction.
      const baseR = 50;
      const g = darkCtx.createRadialGradient(c.x, c.y, baseR * 0.45, c.x, c.y, baseR);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(c.x, c.y, baseR, 0, TAU);
      darkCtx.fill();
      if (hasFlash) {
        // Flashlight: only a 60 degree cone reaches 150, not the sides.
        const md = mouseScreen();
        const ang = Math.atan2(md.y - c.y, md.x - c.x);
        const half = Math.PI / 6;
        const R = 150;
        const cg = darkCtx.createRadialGradient(c.x, c.y, 10, c.x, c.y, R);
        cg.addColorStop(0, "rgba(0,0,0,0.95)");
        cg.addColorStop(0.72, "rgba(0,0,0,0.5)");
        cg.addColorStop(1, "rgba(0,0,0,0)");
        darkCtx.fillStyle = cg;
        darkCtx.beginPath();
        darkCtx.moveTo(c.x, c.y);
        darkCtx.arc(c.x, c.y, R, ang - half, ang + half);
        darkCtx.closePath();
        darkCtx.fill();
      }
      darkCtx.globalCompositeOperation = "source-over";
      octx.drawImage(darkCv, 0, 0);
    }

    // Laser attachment: a red sight line from the player to the cursor.
    if (
      state === "playing" &&
      !paused &&
      player.alive &&
      attachmentOn(selectedWeapon, "laser")
    ) {
      const c = projectTo(player.x, 0.6, player.z);
      const md = mouseScreen();
      octx.save();
      octx.lineCap = "round";
      octx.shadowColor = "rgba(255,40,30,0.8)";
      octx.shadowBlur = 6;
      octx.strokeStyle = "rgba(255,70,55,0.85)";
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(c.x, c.y);
      octx.lineTo(md.x, md.y);
      octx.stroke();
      octx.restore();
    }

    if (screenFlash > 0) {
      octx.fillStyle =
        "rgba(205,240,255," + (screenFlash * 0.5).toFixed(3) + ")";
      octx.fillRect(0, 0, W, H);
    }

    if (banner) {
      const a = Math.min(1, banner.timer / 0.5);
      octx.globalAlpha = a;
      octx.textAlign = "center";
      octx.fillStyle = banner.color;
      octx.font = "bold 30px " + FONT;
      octx.fillText(banner.text, W / 2, 96);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }

    if (state === "playing" && !paused && player.overheated) {
      const coolBonus = ABILITIES[selectedAbility].coolBonus;
      const drainMul = rampageTime > 0 ? RAMPAGE_HEAT_DRAIN : 1;
      const remain = Math.max(
        0,
        (player.heat - OVERHEAT_RESET * heatCapacity()) /
          (OVERHEAT_COOL * coolBonus * drainMul)
      );
      const a = 0.55 + 0.45 * Math.sin(time * 12);
      octx.globalAlpha = a;
      octx.textAlign = "center";
      octx.fillStyle = C.alert;
      octx.font = "bold 26px " + FONT;
      octx.fillText("OVERHEATED", W / 2, 132);
      octx.globalAlpha = 1;
      octx.fillStyle = C.dim;
      octx.font = "14px " + FONT;
      octx.fillText("COOLING " + remain.toFixed(1) + "s", W / 2, 158);
      octx.textAlign = "left";
    }

    if (mode === "pvp" && state === "playing" && !player.alive) {
      drawPvpRespawn();
    }
    if (mode === "coop" && state === "playing" && !player.alive && onlineStarted) {
      drawCoopRespawn();
    }

    // Cursor dot, painted last so nothing can cover it.
    const md = mouseScreen();
    octx.fillStyle = "#ffffff";
    octx.beginPath();
    octx.arc(md.x, md.y, 4, 0, TAU);
    octx.fill();

    if (state === "playing" && cardChoice) drawCardChoice();
    if (state === "playing" && sandboxMode) drawSandbox();

    if (state === "title") drawTitle();
    else if (state === "garage") {
      drawGarage();
      drawAttachButton();
    }
    else if (state === "attachments") drawAttachments();
    else if (state === "abilities") drawAbilities();
    else if (state === "online") drawOnline();
    else if (state === "controls") drawControls();
    else if (state === "index") drawEnemyIndex();
    else if (state === "settings") {
      drawSettings();
      drawSettingsButton();
    }
    else if (state === "account") drawAccount();
    else if (state === "levelselect") drawLevelSelect();
    else if (state === "skills") drawSkills();
    else if (state === "consumables") drawConsumables();
    else if (state === "dead") drawDead();
    else if (paused) drawPaused();

    if (bridgeCut && state === "playing") drawBridgeCut();
    if (sentinelCut && state === "playing") drawSentinelCut();
    if (doorCut && state === "playing") drawDoorCut();
  }

  // Letterbox, subtitles and the skip button for the Sentinel's entrance.
  function drawSentinelCut() {
    const t = sentinelCut.t;
    const bar = Math.round(
      78 * Math.min(cutEase(t / 0.55), cutEase((SENT_END - t) / 0.45))
    );
    if (bar > 0) {
      octx.fillStyle = "#05070b";
      octx.fillRect(0, 0, W, bar);
      octx.fillRect(0, H - bar, W, bar);
      octx.fillStyle = "rgba(232,243,255,0.05)";
      octx.fillRect(0, bar, W, 1);
      octx.fillRect(0, H - bar - 1, W, 1);
    }

    let text = "";
    let a = 0;
    if (t > 0.5 && t < 2.4) {
      text = "THEY DIED HOLDING THE LINE.";
      a = Math.min(1, (t - 0.5) / 0.25, (2.4 - t) / 0.25);
    } else if (t > 2.55 && t < 4.2) {
      text = "A SHIELD. STILL GOOD.";
      a = Math.min(1, (t - 2.55) / 0.25, (4.2 - t) / 0.25);
    } else if (t > 4.55 && t < 5.9) {
      text = "SOMETHING IS COMING.";
      a = Math.min(1, (t - 4.55) / 0.25, (5.9 - t) / 0.2);
    } else if (t > 6.3 && t < 7.7) {
      text = "THE SHIELD IS GONE.";
      a = Math.min(1, (t - 6.3) / 0.25, (7.7 - t) / 0.3);
    } else if (t > 7.9 && t < 9.1) {
      text = "THE SENTINEL WAKES.";
      a = Math.min(1, (t - 7.9) / 0.3, (9.1 - t) / 0.3);
    }
    if (text && a > 0) {
      octx.globalAlpha = Math.max(0, a);
      octx.textAlign = "center";
      octx.fillStyle = C.text;
      octx.font = "bold 21px " + FONT;
      octx.fillText(text, W / 2, H - 30);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }

    if (bar > 60 && t < SENT_END - 0.6) {
      const r = bridgeSkipRect();
      const mp = mouseScreen();
      const hot = pointInRect(mp.x, mp.y, r);
      octx.globalAlpha = Math.min(1, (bar - 60) / 18);
      octx.fillStyle = hot
        ? "rgba(232,243,255,0.22)"
        : "rgba(232,243,255,0.08)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = hot
        ? "rgba(232,243,255,0.9)"
        : "rgba(232,243,255,0.4)";
      octx.lineWidth = 1;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = C.text;
      octx.font = "bold 12px " + FONT;
      octx.textAlign = "center";
      octx.fillText("SKIP", r.x + r.w / 2, r.y + 18);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }
  }

  // Letterbox, subtitles, skip button and the fade for the exit door.
  function drawDoorCut() {
    const t = doorCut.t;
    const bar = Math.round(
      78 * Math.min(cutEase(t / 0.55), cutEase((DOOR_END - t) / 0.45))
    );
    if (bar > 0) {
      octx.fillStyle = "#05070b";
      octx.fillRect(0, 0, W, bar);
      octx.fillRect(0, H - bar, W, bar);
      octx.fillStyle = "rgba(232,243,255,0.05)";
      octx.fillRect(0, bar, W, 1);
      octx.fillRect(0, H - bar - 1, W, 1);
    }

    let text = "";
    let a = 0;
    if (t > 0.5 && t < 2.2) {
      text = "THE SENTINEL IS FALLEN.";
      a = Math.min(1, (t - 0.5) / 0.25, (2.2 - t) / 0.25);
    } else if (t > 2.5 && t < 4.4) {
      text = "THE WAY OPENS.";
      a = Math.min(1, (t - 2.5) / 0.25, (4.4 - t) / 0.3);
    } else if (t > 4.6 && t < 6.0) {
      text = "BEYOND THE DOOR: THE DARK.";
      a = Math.min(1, (t - 4.6) / 0.3, (6.0 - t) / 0.3);
    }
    if (text && a > 0) {
      octx.globalAlpha = Math.max(0, a);
      octx.textAlign = "center";
      octx.fillStyle = C.text;
      octx.font = "bold 21px " + FONT;
      octx.fillText(text, W / 2, H - 30);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }

    if (bar > 60 && t < DOOR_END - 1.0) {
      const r = bridgeSkipRect();
      const mp = mouseScreen();
      const hot = pointInRect(mp.x, mp.y, r);
      octx.globalAlpha = Math.min(1, (bar - 60) / 18);
      octx.fillStyle = hot
        ? "rgba(232,243,255,0.22)"
        : "rgba(232,243,255,0.08)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = hot
        ? "rgba(232,243,255,0.9)"
        : "rgba(232,243,255,0.4)";
      octx.lineWidth = 1;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = C.text;
      octx.font = "bold 12px " + FONT;
      octx.textAlign = "center";
      octx.fillText("SKIP", r.x + r.w / 2, r.y + 18);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }

    if (doorFade > 0) {
      octx.fillStyle = "rgba(0,0,0," + doorFade.toFixed(3) + ")";
      octx.fillRect(0, 0, W, H);
    }
  }

  // Letterbox, subtitles and the skip hint for the bridge detonation.
  function drawBridgeCut() {
    const t = bridgeCut.t;
    const bar = Math.round(
      78 * Math.min(cutEase(t / 0.55), cutEase((BRIDGE_CUT_END - t) / 0.45))
    );
    if (bar > 0) {
      octx.fillStyle = "#05070b";
      octx.fillRect(0, 0, W, bar);
      octx.fillRect(0, H - bar, W, bar);
      octx.fillStyle = "rgba(232,243,255,0.05)";
      octx.fillRect(0, bar, W, 1);
      octx.fillRect(0, H - bar - 1, W, 1);
    }

    let text = "";
    let a = 0;
    if (t > 0.45 && t < 2.35) {
      text = "A GRUNT STEPS ONTO THE BRIDGE.";
      a = Math.min(1, (t - 0.45) / 0.25, (2.35 - t) / 0.25);
    } else if (t > 2.45 && t < BRIDGE_CUT_BLAST) {
      text = "IT'S HOLDING A DETONATOR.";
      a = Math.min(1, (t - 2.45) / 0.25, (BRIDGE_CUT_BLAST - t) / 0.25);
    } else if (t > 4.55 && t < 6.5) {
      text = "FIND ANOTHER WAY.";
      a = Math.min(1, (t - 4.55) / 0.35, (6.5 - t) / 0.35);
    }
    if (text && a > 0) {
      octx.globalAlpha = Math.max(0, a);
      octx.textAlign = "center";
      octx.fillStyle = C.text;
      octx.font = "bold 21px " + FONT;
      octx.fillText(text, W / 2, H - 30);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }

    if (t < BRIDGE_CUT_BLAST && bar > 60) {
      const r = bridgeSkipRect();
      const mp = mouseScreen();
      const hot = pointInRect(mp.x, mp.y, r);
      octx.globalAlpha = Math.min(1, (bar - 60) / 18);
      octx.fillStyle = hot
        ? "rgba(232,243,255,0.22)"
        : "rgba(232,243,255,0.08)";
      octx.fillRect(r.x, r.y, r.w, r.h);
      octx.strokeStyle = hot
        ? "rgba(232,243,255,0.9)"
        : "rgba(232,243,255,0.4)";
      octx.lineWidth = 1;
      octx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      octx.fillStyle = C.text;
      octx.font = "bold 12px " + FONT;
      octx.textAlign = "center";
      octx.fillText("SKIP", r.x + r.w / 2, r.y + 18);
      octx.globalAlpha = 1;
      octx.textAlign = "left";
    }
  }

  // ---------------------------------------------------------------------------
  // Online PVP
  // ---------------------------------------------------------------------------

  function generateOnlineCode() {
    let out = "";
    for (let i = 0; i < ONLINE_CODE_LEN; i++) {
      out += ONLINE_CODE_CHARS[(Math.random() * ONLINE_CODE_CHARS.length) | 0];
    }
    return out;
  }

  function sendTo(conn, msg) {
    if (!conn) return;
    try {
      if (conn.open) conn.send(msg);
    } catch (err) {
      /* ignore */
    }
  }

  function broadcastNet(msg, except) {
    for (let i = 0; i < onlineConns.length; i++) {
      if (onlineConns[i] !== except) sendTo(onlineConns[i], msg);
    }
  }

  function removeRemoteModel(id) {
    const m = remoteModels[id];
    if (m) {
      scene.remove(m.group);
      delete remoteModels[id];
    }
    delete onlineRemote[id];
  }

  function closeOnlineSession() {
    if (onlinePeer) {
      try {
        onlinePeer.destroy();
      } catch (err) {
        /* ignore */
      }
    }
    onlinePeer = null;
    onlineRole = "";
    onlineConns = [];
    onlineHostConn = null;
    onlineRemote = {};
    onlineStarted = false;
    onlineStatus = "";
    onlineJoinCode = "";
    onlineCode = "";
    onlineMyId = "";
    onlineRespawn = 0;
    coopLives = 0;
    coopRespawn = 0;
    coopPlayers = 1;
    snapT = 0;
    localWeakSprite.visible = false;
    for (const id in remoteModels) {
      scene.remove(remoteModels[id].group);
      delete remoteModels[id];
    }
    mode = "waves";
  }

  function setupConn(conn, isHostConn) {
    if (!onlineConns.includes(conn)) onlineConns.push(conn);
    if (isHostConn) onlineHostConn = conn;
    conn.on("data", (msg) => onNetData(msg, conn));
    conn.on("close", () => {
      onlineConns = onlineConns.filter((c) => c !== conn);
      if (isHostConn) {
        onlineHostConn = null;
        if (mode === "pvp" || state === "playing") {
          closeOnlineSession();
          state = "title";
        } else {
          onlineStatus = "HOST DISCONNECTED";
        }
      }
      if (conn._pid) removeRemoteModel(conn._pid);
      if (onlineRole === "host") {
        onlineStatus =
          "ROOM " + onlineCode + "  ·  players " + (onlineConns.length + 1);
      }
    });
    conn.on("error", () => {});
  }

  function onNetData(msg, conn) {
    if (!msg || !msg.t) return;
    if (msg.id && conn) conn._pid = msg.id;
    if (onlineRole === "host") {
      if (msg.t === "hello") {
        conn._pid = msg.id;
        onlineStatus =
          "ROOM " + onlineCode + "  ·  players " + (onlineConns.length + 1);
        if (onlineStarted) {
          sendTo(conn, {
            t: "start",
            mode: onlinePlayMode,
            lives: coopLives,
            pc: coopPlayerTotal(),
            w: wave,
          });
        }
      } else if (msg.t === "state") {
        onlineRemote[msg.id] = msg;
        broadcastNet(msg, conn);
      } else if (msg.t === "ehit") {
        applyCoopEnemyHit(msg);
      } else if (msg.t === "hit") {
        if (mode === "pvp") {
          if (msg.target === "HOST") {
            applyPvpHit(msg);
          } else {
            for (let i = 0; i < onlineConns.length; i++) {
              if (onlineConns[i]._pid === msg.target) {
                sendTo(onlineConns[i], msg);
              }
            }
          }
        }
      } else if (msg.t === "died") {
        if (mode === "pvp") {
          onPvpDeath(msg);
          broadcastNet(msg);
        }
      } else if (msg.t === "leave") {
        if (msg.id) removeRemoteModel(msg.id);
        broadcastNet(msg);
      }
    } else {
      if (msg.t === "welcome") {
        if (msg.mode) onlinePlayMode = msg.mode;
        onlineStatus = "JOINED ROOM " + onlineCode + "  ·  waiting for host";
      } else if (msg.t === "state") {
        if (msg.id !== onlineMyId) onlineRemote[msg.id] = msg;
      } else if (msg.t === "hit") {
        if (msg.target === onlineMyId) applyPvpHit(msg);
      } else if (msg.t === "died") {
        onPvpDeath(msg);
      } else if (msg.t === "start") {
        if (!onlineStarted) {
          onlineStarted = true;
          const m = msg.mode || "pvp";
          onlinePlayMode = m;
          if (m === "coop") startCoopLocal(msg);
          else startPvpLocal();
        }
      } else if (msg.t === "esnap") {
        applyEnemySnap(msg);
      } else if (msg.t === "ekill") {
        const e = coopFindEnemy(msg.i);
        if (e) removeMirrorEnemy(e);
        const t = TYPES[msg.type];
        burst(msg.x, 1, msg.z, t ? t.color : "#ffe873", 3, 9, 8);
        tone("kill");
      } else if (msg.t === "eshot") {
        spawnRemoteEnemyBullet(msg.x, msg.z, msg.vx, msg.vz, msg.stun);
      } else if (msg.t === "stun") {
        if (msg.id === onlineMyId && player.alive) {
          player.stun = Math.max(player.stun, msg.dur || WARDEN_STUN);
          burst(player.x, 1, player.z, "#ffd95e", 2, 6, 6);
          tone("hurt");
        }
      } else if (msg.t === "eshield") {
        const e = coopFindEnemy(msg.i);
        if (e) {
          e.shieldHp = msg.hp || 0;
          poseShield(e);
        }
        if ((msg.hp || 0) <= 0) {
          burst(
            msg.x || (e ? e.x : 0),
            1.05,
            msg.z || (e ? e.z : 0),
            "#8fe6ff",
            3,
            9,
            9
          );
          tone("shield");
        }
      } else if (msg.t === "downed") {
        applyCoopDowned(msg);
      } else if (msg.t === "gameover") {
        endCoopClient(msg);
      } else if (msg.t === "wave") {
        wave = msg.w;
        banner = {
          text:
            "WAVE " +
            msg.w +
            (coopPlayers > 1 ? "  ·  " + coopPlayers + " PLAYERS" : ""),
          timer: 1.5,
          color: C.text,
        };
      } else if (msg.t === "waveclear") {
        if (typeof msg.sc === "number") score = msg.sc;
        banner = { text: "WAVE CLEAR", timer: 1.6, color: C.gold };
      } else if (msg.t === "leave") {
        if (msg.id) removeRemoteModel(msg.id);
      }
    }
  }

  function hostServer() {
    if (typeof Peer === "undefined") {
      onlineStatus = "NETWORK LIBRARY NOT LOADED";
      return;
    }
    closeOnlineSession();
    onlineRole = "host";
    onlineMyId = "HOST";
    onlineCode = generateOnlineCode();
    onlineStatus = "CREATING ROOM...";
    try {
      onlinePeer = new Peer("wsp-" + onlineCode, { debug: 0 });
    } catch (err) {
      onlineStatus = "NETWORK ERROR";
      return;
    }
    onlinePeer.on("open", () => {
      onlineStatus = "ROOM " + onlineCode + "  ·  players 1";
    });
    onlinePeer.on("error", (err) => {
      onlineStatus = "ERROR: " + (err && err.type ? err.type : "network");
    });
    onlinePeer.on("connection", (conn) => {
      setupConn(conn, false);
      conn.on("open", () => {
        sendTo(conn, { t: "welcome", id: "HOST", mode: onlinePlayMode });
        if (onlineStarted) {
          sendTo(conn, {
            t: "start",
            mode: onlinePlayMode,
            lives: coopLives,
            pc: coopPlayerTotal(),
            w: wave,
          });
        }
        onlineStatus =
          "ROOM " + onlineCode + "  ·  players " + (onlineConns.length + 1);
      });
    });
  }

  function joinServer() {
    if (typeof Peer === "undefined") {
      onlineStatus = "NETWORK LIBRARY NOT LOADED";
      return;
    }
    const code = onlineJoinCode.trim().toUpperCase();
    if (code.length !== ONLINE_CODE_LEN) {
      onlineStatus = "ENTER A " + ONLINE_CODE_LEN + "-CHARACTER CODE";
      return;
    }
    closeOnlineSession();
    onlineRole = "client";
    onlineCode = code;
    onlineMyId = "P" + Math.random().toString(36).slice(2, 7).toUpperCase();
    onlineStatus = "CONNECTING...";
    try {
      onlinePeer = new Peer({ debug: 0 });
    } catch (err) {
      onlineStatus = "NETWORK ERROR";
      return;
    }
    onlinePeer.on("open", () => {
      const conn = onlinePeer.connect("wsp-" + code, { reliable: true });
      setupConn(conn, true);
      conn.on("open", () => {
        sendTo(conn, { t: "hello", id: onlineMyId });
      });
      onlineStatus = "JOINED ROOM " + code + "  ·  waiting for host";
    });
    onlinePeer.on("error", (err) => {
      onlineStatus = "ERROR: " + (err && err.type ? err.type : "network");
    });
  }

  function startOnlineGame() {
    if (onlineRole !== "host" || onlineConns.length === 0) return;
    onlineStarted = true;
    const pc = 1 + onlineConns.length;
    const lives = COOP_BASE_LIVES + COOP_LIVES_PER_PLAYER * (pc - 1);
    broadcastNet({
      t: "start",
      mode: onlinePlayMode,
      lives: lives,
      pc: pc,
      w: 1,
    });
    if (onlinePlayMode === "coop") {
      startCoopLocal({ lives: lives, pc: pc, w: 1 });
    } else {
      startPvpLocal();
    }
  }

  function clearCombatForPvp() {
    for (let i = 0; i < enemies.length; i++) scene.remove(enemies[i].mesh);
    enemies.length = 0;
    for (let i = 0; i < pbullets.length; i++) pPool.give(pbullets[i].mesh);
    for (let i = 0; i < ebullets.length; i++) ePool.give(ebullets[i].mesh);
    pbullets.length = 0;
    clearGrenades();
    ebullets.length = 0;
    markers.length = 0;
    bombs.length = 0;
    staffBeams.length = 0;
    clearMinions();
    particles.length = 0;
    banner = null;
    intermission = 0;
    hitscanBeamT = 0;
    burstShots = 0;
    burstTimer = 0;
  }

  function startPvpLocal() {
    cardsActive = false;
    sandboxMode = false;
    cardChoice = null;
    clearTurret();
    clearCombatForPvp();
    resetLevelGates(true);
    const spawn = PVP_SPAWNS[(Math.random() * PVP_SPAWNS.length) | 0];
    player.x = spawn[0];
    player.z = spawn[1];
    player.aimX = 0;
    player.aimZ = -1;
    player.yaw = Math.PI;
    player.cool = 0;
    player.cool2 = 0;
    player.dashTime = 0;
    player.dashCool = 0;
    player.invuln = 1.6;
    player.heat = 0;
    player.overheated = false;
    player.weakAngle = Math.random() * TAU;
    player.pvpHp = PVP_HP;
    player.pvpKills = 0;
    player.alive = true;
    player.stun = 0;
    onlineRespawn = 0;
    rampageTime = 0;
    rampageCd = 0;
    rampageFxT = 0;
    shockwaveCd = 0;
    mouseDown = false;
    paused = false;
    keys.clear();
    aimPoint.set(spawn[0], 0, spawn[1] - 5);
    activeWeapon = buildActiveWeapon();
    mode = "pvp";
    state = "playing";
    playerGroup.visible = true;
    playerRing.visible = true;
    onlineStatus = "";
    netT = 0;
    for (const id in remoteModels) {
      scene.remove(remoteModels[id].group);
      delete remoteModels[id];
    }
    onlineRemote = {};
  }

  function pvpLocalState() {
    return {
      t: "state",
      id: onlineMyId,
      x: Math.round(player.x * 100) / 100,
      z: Math.round(player.z * 100) / 100,
      yaw: Math.round(player.yaw * 1000) / 1000,
      weakAngle: Math.round(player.weakAngle * 1000) / 1000,
      alive: player.alive,
      hp: Math.round(player.pvpHp),
      kills: player.pvpKills,
      inv: Math.round(player.invuln * 100) / 100,
    };
  }

  function sendPvpHit(target, weak, dmg) {
    if (!onlineRole) return;
    const msg = {
      t: "hit",
      target: target,
      from: onlineMyId,
      weak: weak,
      dmg: dmg,
    };
    if (onlineRole === "host") {
      if (target === "HOST") applyPvpHit(msg);
      else {
        for (let i = 0; i < onlineConns.length; i++) {
          if (onlineConns[i]._pid === target) sendTo(onlineConns[i], msg);
        }
      }
    } else if (onlineHostConn) {
      sendTo(onlineHostConn, msg);
    }
  }

  function applyPvpHit(msg) {
    if (mode !== "pvp" || !player.alive) return;
    if (player.invuln > 0) return;
    if (msg.weak) {
      pvpLocalDie(msg.from);
    } else {
      player.pvpHp -= msg.dmg || 1;
      if (player.pvpHp <= 0) {
        player.pvpHp = 0;
        pvpLocalDie(msg.from);
      }
    }
  }

  function pvpLocalDie(killer) {
    if (!player.alive) return;
    player.alive = false;
    player.pvpHp = 0;
    onlineRespawn = PVP_RESPAWN;
    playerGroup.visible = false;
    playerRing.visible = false;
    localWeakSprite.visible = false;
    burst(player.x, 1, player.z, "#eaf7ff", 3, 12, 18);
    const msg = { t: "died", victim: onlineMyId, killer: killer || "" };
    if (onlineRole === "host") broadcastNet(msg);
    else if (onlineHostConn) sendTo(onlineHostConn, msg);
    tone("hurt");
  }

  function onPvpDeath(msg) {
    if (msg && msg.killer && msg.killer === onlineMyId) player.pvpKills++;
  }

  function respawnPvp() {
    const spawn = PVP_SPAWNS[(Math.random() * PVP_SPAWNS.length) | 0];
    player.x = spawn[0];
    player.z = spawn[1];
    player.pvpHp = PVP_HP;
    player.alive = true;
    player.invuln = 1.6;
    player.heat = 0;
    player.overheated = false;
    player.stun = 0;
    player.weakAngle = Math.random() * TAU;
    playerGroup.visible = true;
    playerRing.visible = true;
    onlineRespawn = 0;
    tone("cool");
  }

  function updateOnline(dt) {
    if (!onlineRole) return;
    if (mode !== "pvp" && mode !== "coop") return;
    if (mode === "coop" && !onlineStarted) return;
    netT -= dt;
    if (netT <= 0) {
      netT = 0.08;
      const st = pvpLocalState();
      if (onlineRole === "host") broadcastNet(st);
      else if (onlineHostConn) sendTo(onlineHostConn, st);
    }
    if (mode === "coop" && onlineRole === "host") {
      snapT -= dt;
      if (snapT <= 0) {
        snapT = NET_SNAP;
        broadcastNet(coopSnapshot());
      }
    }
  }

  function pvpCanSee(x1, z1, x2, z2) {
    return !segWallHit(x1, z1, x2, z2, 0.05);
  }

  function createRemoteModel(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    const col = REMOTE_COLORS[Math.abs(h) % REMOTE_COLORS.length];
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      REMOTE_GEO,
      new THREE.MeshLambertMaterial({ color: col })
    );
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.95;
    g.add(body);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff6b7d })
    );
    core.position.y = 1.2;
    g.add(core);
    const weak = new THREE.Sprite(weakMat);
    weak.scale.setScalar(PVP_WEAK_R * 4.2);
    g.add(weak);
    g.scale.setScalar(PLAYER_SCALE);
    g.visible = false;
    scene.add(g);
    const m = { group: g, weak: weak };
    remoteModels[id] = m;
    return m;
  }

  function syncPvpModels() {
    if (mode !== "pvp" && mode !== "coop") {
      for (const id in remoteModels) remoteModels[id].group.visible = false;
      return;
    }
    for (const id in onlineRemote) {
      const r = onlineRemote[id];
      let m = remoteModels[id];
      if (!m) m = createRemoteModel(id);
      m.group.position.set(r.x, 0, r.z);
      m.group.rotation.y = r.yaw || 0;
      m.weak.position.set(
        Math.cos(r.weakAngle || 0) * PVP_WEAK_ORBIT,
        WEAK_Y,
        Math.sin(r.weakAngle || 0) * PVP_WEAK_ORBIT
      );
      m.weak.visible = mode === "pvp";
      m.group.visible =
        onlineStarted &&
        state === "playing" &&
        r.alive !== false &&
        pvpCanSee(player.x, player.z, r.x, r.z);
    }
  }

  function pvpBulletsHitPlayers() {
    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.dead) continue;
      for (const id in onlineRemote) {
        const r = onlineRemote[id];
        if (r.alive === false) continue;
        const wx = r.x + Math.cos(r.weakAngle || 0) * PVP_WEAK_ORBIT;
        const wz = r.z + Math.sin(r.weakAngle || 0) * PVP_WEAK_ORBIT;
        const wrr = PVP_WEAK_R + b.r;
        if (segDist2(b.px, b.pz, b.x, b.z, wx, wz) < wrr * wrr) {
          b.dead = true;
          sendPvpHit(id, true, 0);
          burst(wx, BULLET_Y, wz, "#ffe873", 2, 7, 6);
          break;
        }
        const brr = PVP_BODY_R + b.r;
        if (segDist2(b.px, b.pz, b.x, b.z, r.x, r.z) < brr * brr) {
          b.dead = true;
          sendPvpHit(id, false, b.damage);
          burst(b.x, BULLET_Y, b.z, "#cfe8ff", 2, 6, 3);
          break;
        }
      }
    }
  }

  function pvpHitscanHitPlayers(x1, z1, x2, z2) {
    for (const id in onlineRemote) {
      const r = onlineRemote[id];
      if (r.alive === false) continue;
      const wx = r.x + Math.cos(r.weakAngle || 0) * PVP_WEAK_ORBIT;
      const wz = r.z + Math.sin(r.weakAngle || 0) * PVP_WEAK_ORBIT;
      const wrr = PVP_WEAK_R + 0.08;
      if (segDist2(x1, z1, x2, z2, wx, wz) < wrr * wrr) {
        sendPvpHit(id, true, 0);
      } else if (
        segDist2(x1, z1, x2, z2, r.x, r.z) <
        PVP_BODY_R * PVP_BODY_R
      ) {
        sendPvpHit(id, false, activeWeapon.damage);
      }
    }
  }

  function updatePvp(dt) {
    time += dt;
    updateAim();
    player.dashCool = Math.max(0, player.dashCool - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    if (rampageTime > 0) rampageTime = Math.max(0, rampageTime - dt);
    if (rampageCd > 0) rampageCd = Math.max(0, rampageCd - dt);

    if (player.alive) {
      player.weakAngle += player.weakSpd * dt;

      if (player.dashTime > 0) {
        player.dashTime -= dt;
        const dashSpeed = 44 * PLAYER_SPEED_SCALE;
        moveCircle(
          player,
          player.dashDx * dashSpeed * dt,
          player.dashDz * dashSpeed * dt,
          player.r
        );
        chargeSweep();
      } else {
        let mx = 0;
        let mz = 0;
        if (actionDown("right")) mx += 1;
        if (actionDown("left")) mx -= 1;
        if (actionDown("down")) mz += 1;
        if (actionDown("up")) mz -= 1;
        if (mx || mz) {
          const l = Math.hypot(mx, mz);
          moveCircle(
            player,
            (mx / l) * player.speed * gatlingSpeedMul() * dt,
            (mz / l) * player.speed * gatlingSpeedMul() * dt,
            player.r
          );
        }
      }
      player.x = clamp(player.x, -HALF_W + player.r, HALF_W - player.r);
      player.z = clamp(player.z, -HALF_D + player.r, HALF_D - player.r);
      resolveWall(player, player.r);

      if (rampageTime > 0) {
        rampageFxT -= dt;
        if (rampageFxT <= 0) {
          rampageFxT = 0.06;
          burst(player.x, 0.35, player.z, "#ff8a2a", 1.5, 3, 1);
        }
      }

      player.cool -= dt;
    if (player.cool2 > 0) player.cool2 = Math.max(0, player.cool2 - dt);
      updateBurst(dt);
      if (mouseDown && !activeWeapon.semi && !activeWeapon.burst) fireOnce();

      const coolBonus = ABILITIES[selectedAbility].coolBonus;
      const drainMul = rampageTime > 0 ? RAMPAGE_HEAT_DRAIN : 1;
      const cap = heatCapacity();
      if (player.overheated) {
        player.heat -= OVERHEAT_COOL * coolBonus * drainMul * dt;
        if (player.heat <= 0) player.heat = 0;
        if (player.heat <= OVERHEAT_RESET * cap) {
          player.overheated = false;
          tone("cool");
        }
      } else if (shotHold <= 0) {
        player.heat -= HEAT_COOL * coolBonus * drainMul * dt;
        if (player.heat < 0) player.heat = 0;
      }
    } else {
      onlineRespawn -= dt;
      if (onlineRespawn <= 0) respawnPvp();
    }

    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.homing && !b.dead) staffSteer(b, dt);
      b.px = b.x;
      b.pz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (b.life !== undefined) {
        b.life -= dt;
        if (b.life <= 0) b.dead = true;
      }
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
      }
      if (!b.sniper && segWallHit(b.px, b.pz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
      }
    }
    pvpBulletsHitPlayers();
    updateMinions(dt, false);
    compactBullets(pbullets, pPool);
    updateOnline(dt);
    syncPvpModels();
    syncPlayerMesh();
  }


  // ---------------------------------------------------------------------------
  // Online co-op
  // ---------------------------------------------------------------------------

  function coopSnapshot() {
    const list = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || !e.netId) continue;
      list.push([
        e.netId,
        e.type,
        Math.round(e.x * 100) / 100,
        Math.round(e.z * 100) / 100,
        Math.round(e.weakAngle * 1000) / 1000,
        Math.round(e.hp * 10) / 10,
        Math.round(e.maxHp * 10) / 10,
        Math.round(e.body.rotation.y * 1000) / 1000,
        e.st || "idle",
        Math.round((e.dvx || 0) * 100) / 100,
        Math.round((e.dvz || 0) * 100) / 100,
        Math.round((e.shieldHp || 0) * 10) / 10,
        Math.round((e.shieldMax || 0) * 10) / 10,
        Math.round((e.stT || 0) * 100) / 100,
      ]);
    }
    return {
      t: "esnap",
      w: wave,
      sc: score,
      lv: coopLives,
      pc: coopPlayerTotal(),
      list: list,
    };
  }

  function addMirrorEnemy(id, type) {
    const t = TYPES[type];
    if (!t) return null;
    const sizeScale = type === "runner" ? 1 : ENEMY_SCALE;
    const r = t.r * sizeScale;
    const weakR = t.weakR * sizeScale;
    const orbit = t.orbit * sizeScale;
    const barY = t.barY * sizeScale;
    const g = new THREE.Group();
    const body = new THREE.Mesh(ENEMY_GEO[type], ENEMY_MAT[type]);
    body.position.y = BODY_Y[type] * sizeScale;
    body.scale.setScalar(sizeScale);
    g.add(body);
    let batonMesh = null;
    if (type === "warden") {
      batonMesh = new THREE.Mesh(WARDEN_BATON_GEO, WARDEN_BATON_MAT);
      batonMesh.position.set(0.55, 0.2, 0.9);
      body.add(batonMesh);
    }
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    sh.scale.setScalar(r * 1.15);
    g.add(sh);
    const weak = new THREE.Sprite(
      type === "elitelead" ? weakMatShielded : weakMat
    );
    weak.scale.setScalar(weakR * 4.2);
    g.add(weak);
    let shieldMesh = null;
    if (
      type === "shield" ||
      type === "rusher" ||
      type === "ravager" ||
      type === "warden" ||
      type === "bulwark"
    ) {
      shieldMesh = new THREE.Mesh(
        type === "ravager" ? RAVAGER_SHIELD_GEO : SHIELD_GEO,
        type === "bulwark" ? BULWARK_SHIELD_MAT : SHIELD_MAT
      );
      shieldMesh.position.y =
        type === "shield"
          ? 0.95
          : type === "warden"
          ? 1.05
          : type === "bulwark"
          ? 1.0
          : 0.6;
      if (type === "rusher") shieldMesh.scale.setScalar(0.4);
      if (type === "ravager") shieldMesh.scale.setScalar(0.8);
      if (type === "warden") shieldMesh.scale.setScalar(1.0);
      if (type === "bulwark") shieldMesh.scale.setScalar(1.3);
      g.add(shieldMesh);
    }
    if (type === "general") {
      const badge = new THREE.Mesh(GENERAL_BADGE_GEO, GENERAL_BADGE_MAT);
      badge.position.set(0.28, 0.25, 0.57);
      body.add(badge);
      const walkie = new THREE.Group();
      walkie.add(new THREE.Mesh(WALKIE_GEO, WALKIE_MAT));
      const ant = new THREE.Mesh(WALKIE_ANT_GEO, WALKIE_ANT_MAT);
      ant.position.set(0.05, 0.3, 0);
      walkie.add(ant);
      walkie.position.set(-0.4, 0.15, 0.5);
      walkie.rotation.z = 0.15;
      body.add(walkie);
    }
    let armorRing = null;
    if (type === "lead" || type === "armored" || type === "elitelead") {
      armorRing = new THREE.Mesh(ARMOR_RING_GEO, ARMOR_RING_MAT);
      armorRing.rotation.x = -Math.PI / 2;
      armorRing.position.y = 0.03;
      armorRing.scale.setScalar(r * 1.35);
      g.add(armorRing);
    }
    let armorShell = null;
    if (type === "armored") {
      armorShell = new THREE.Mesh(ARMOR_SHELL_GEO, ARMOR_SHELL_MAT);
      armorShell.position.y = BODY_Y.armored * sizeScale;
      armorShell.scale.setScalar(sizeScale);
      g.add(armorShell);
    }
    let shieldBubble = null;
    if (type === "elitelead") {
      shieldBubble = new THREE.Mesh(BUBBLE_GEO, BUBBLE_MAT);
      shieldBubble.position.y = BODY_Y[type] * sizeScale;
      shieldBubble.scale.setScalar(r * 1.2);
      g.add(shieldBubble);
    }
    scene.add(g);
    const e = {
      netId: id,
      type: type,
      x: 0,
      z: 0,
      r: r,
      color: t.color,
      score: t.score,
      hp: 1,
      maxHp: 1,
      shieldHp:
        type === "shield" ||
        type === "armored" ||
        type === "rusher" ||
        type === "elitelead" ||
        type === "ravager" ||
        type === "warden" ||
        type === "bulwark"
          ? t.shieldHp
          : 0,
      shieldMax:
        type === "shield" ||
        type === "armored" ||
        type === "rusher" ||
        type === "elitelead" ||
        type === "ravager" ||
        type === "warden" ||
        type === "bulwark"
          ? t.shieldHp
          : 0,
      shieldMesh: shieldMesh,
      armorShell: armorShell,
      armorRing: armorRing,
      shieldBubble: shieldBubble,
      barY: barY,
      weakR: weakR,
      orbit: orbit,
      sizeScale: sizeScale,
      speedScale: 1,
      weakAngle: 0,
      speed: 0,
      t: 0,
      st: "idle",
      stT: 0,
      dvx: 0,
      dvz: 0,
      faceX: 0,
      faceZ: 1,
      spin: t.spin,
      slowT: 0,
      slowMul: 0.85,
      chill: 0,
      chillNoHitT: 0,
      freezeT: 0,
      iceCube: null,
      mesh: g,
      body: body,
      weakMesh: weak,
      baton: batonMesh,
      dead: false,
      mirror: true,
    };
    enemies.push(e);
    return e;
  }

  function coopFindEnemy(id) {
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].netId === id) return enemies[i];
    }
    return null;
  }

  function removeMirrorEnemy(e) {
    const i = enemies.indexOf(e);
    if (i >= 0) {
      scene.remove(e.mesh);
      enemies.splice(i, 1);
    }
  }

  function applyEnemySnap(msg) {
    if (mode !== "coop" || !onlineStarted || state !== "playing") return;
    if (typeof msg.w === "number") wave = msg.w;
    if (typeof msg.sc === "number") score = msg.sc;
    if (typeof msg.lv === "number") coopLives = msg.lv;
    if (typeof msg.pc === "number") coopPlayers = msg.pc;
    const seen = Object.create(null);
    const list = msg.list || [];
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      const id = row[0];
      if (!id) continue;
      seen[id] = 1;
      let e = coopFindEnemy(id);
      if (!e) e = addMirrorEnemy(id, row[1]);
      if (!e) continue;
      e.x = row[2];
      e.z = row[3];
      e.weakAngle = row[4];
      e.hp = row[5];
      e.maxHp = row[6];
      e.body.rotation.y = row[7];
      e.faceX = Math.sin(e.body.rotation.y || 0);
      e.faceZ = Math.cos(e.body.rotation.y || 0);
      e.st = row[8];
      e.dvx = row[9];
      e.dvz = row[10];
      e.shieldHp = row[11] || 0;
      e.shieldMax = row[12] || 0;
      if (e.armorShell) e.armorShell.visible = e.shieldHp > 0;
      if (e.shieldBubble) e.shieldBubble.visible = e.shieldHp > 0;
      if (e.type === "elitelead") {
        e.body.material =
          e.shieldHp > 0 ? ENEMY_MAT.elitelead : ELITE_LEAD_BROKEN_MAT;
        if (e.weakMesh) {
          e.weakMesh.material =
            e.shieldHp > 0 ? weakMatShielded : weakMat;
        }
        if (e.armorRing) e.armorRing.visible = e.shieldHp > 0;
      }
      e.stT = row[13] || 0;
      e.mesh.position.set(e.x, 0, e.z);
      e.weakMesh.position.set(
        Math.cos(e.weakAngle) * e.orbit,
        WEAK_Y,
        Math.sin(e.weakAngle) * e.orbit
      );
      if (e.shieldMesh) poseShield(e);
      if (e.baton) animateWarden(e);
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.netId && !seen[e.netId]) {
        scene.remove(e.mesh);
        enemies.splice(i, 1);
      }
    }
  }

  function spawnRemoteEnemyBullet(x, z, vx, vz, stun) {
    if (mode !== "coop" || !onlineStarted || state !== "playing") return;
    const m = ePool.take();
    if (!m) return;
    m.visible = true;
    m.position.set(x, BULLET_Y, z);
    ebullets.push({
      x,
      z,
      vx,
      vz,
      r: 0.36,
      stun: stun || 0,
      mesh: m,
      dead: false,
      visual: true,
    });
  }

  function sendCoopEnemyHit(
    e,
    weak,
    dmg,
    b,
    hitscan,
    shield,
    type,
    slow,
    burn,
    stun,
    slowMul,
    chill
  ) {
    if (onlineRole !== "client" || !onlineHostConn || !e.netId) return;
    sendTo(onlineHostConn, {
      t: "ehit",
      id: e.netId,
      weak: !!weak,
      shield: !!shield,
      dmg: dmg || 0,
      sniper: !!(b && b.sniper) || !!hitscan,
      v: b ? b.volley || 0 : 0,
      bt: b ? b.blastTotal || 0 : 0,
      type: type || "bullet",
      slow: slow || 0,
      slowMul: slowMul || 0,
      burn: burn || 0,
      stun: stun || 0,
      chill: chill || 0,
    });
  }

  function applyCoopEnemyHit(msg) {
    if (mode !== "coop" || onlineRole !== "host") return;
    if (!onlineStarted || state !== "playing") return;
    const e = coopFindEnemy(msg.id);
    if (!e || e.dead) return;
    if (msg.stun) applyEnemyStun(e, msg.stun);
    const type = msg.type || "bullet";
    if (msg.shield) {
      damageShield(e, msg.dmg || 1, type);
      return;
    }
    if (msg.weak) {
      if (e.type === "elitelead" && e.shieldHp > 0) {
        damageEnemyBody(e, msg.dmg || 1, type);
      } else {
        killEnemy(e);
      }
      return;
    }
    const applied = damageEnemyBody(e, msg.dmg || 1, type);
    if (type === "bullet" && e.type === "lead") leadSparks(e.x, e.z);
    if (applied > 0) {
      if (msg.slow) applySlow(e, msg.slow, msg.slowMul || 0.85);
      if (msg.chill) applyChill(e, msg.chill);
      if (msg.burn) applyBurn(e, msg.burn);
      if (msg.sniper) {
        if (LOW_HP_TYPES.has(e.type)) {
          killEnemy(e);
        } else {
          e.sniperHits = (e.sniperHits || 0) + 1;
          if (e.sniperHits >= 2) killEnemy(e);
          else {
            burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
            tone("body");
          }
        }
        return;
      }
      if (msg.bt > 1) {
        if (e.blastV !== msg.v) {
          e.blastV = msg.v;
          e.blastHits = 0;
        }
        e.blastHits = (e.blastHits || 0) + 1;
        if (e.blastHits >= msg.bt) killEnemy(e);
        else burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
        return;
      }
      burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
      tone("body");
    } else if (applied === 0) {
      burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
    } else if (applied === -2) {
      burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 3);
    }
  }

  function coopClientHitEnemies() {
    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.dead) continue;
      if (!b.sniper && !b.rail) {
        const cover = findCoverShieldHit(b);
        if (cover) {
          sendCoopEnemyHit(
            cover,
            false,
            b.damage,
            b,
            false,
            true,
            b.staff ? "laser" : "bullet"
          );
          burst(b.x, BULLET_Y, b.z, "#a9e8ff", 2, 6, 4);
          b.dead = true;
          continue;
        }
      }
      let hit = false;
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dead) continue;
        if (b.rail && b.hitEnemies && b.hitEnemies.indexOf(e.netId) !== -1) {
          continue;
        }
        if (
          !b.sniper &&
          !b.rail &&
          shieldBlocksBullet(e, b.px, b.pz, b.x, b.z)
        ) {
          sendCoopEnemyHit(
            e,
            false,
            b.damage,
            b,
            false,
            true,
            b.staff ? "laser" : "bullet"
          );
          burst(b.x, BULLET_Y, b.z, "#a9e8ff", 2, 6, 4);
          b.dead = true;
          hit = true;
          break;
        }
        const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
        const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
        const wr = e.weakR + b.r;
        if (!b.noWeak && weakSpotOpen(e) && segDist2(b.px, b.pz, b.x, b.z, wx, wz) < wr * wr) {
          sendCoopEnemyHit(
            e,
            true,
            b.damage,
            b,
            false,
            false,
            b.staff ? "laser" : "bullet"
          );
          burst(wx, BULLET_Y, wz, "#ffe873", 2, 7, 4);
          if (b.rail) {
            b.hitEnemies.push(e.netId);
            b.railHits++;
            if (b.railHits >= 2) {
              b.dead = true;
              hit = true;
              break;
            }
            continue;
          }
          b.dead = true;
          hit = true;
          break;
        }
        const br = e.r + b.r;
        if (segDist2(b.px, b.pz, b.x, b.z, e.x, e.z) < br * br) {
          sendCoopEnemyHit(
            e,
            false,
            b.damage,
            b,
            false,
            false,
            b.staff ? "laser" : "bullet"
          );
          if (e.type === "lead" && !b.staff) leadSparks(b.x, b.z);
          burst(e.x, BULLET_Y, e.z, "#cfe8ff", 2, 6, 3);
          if (b.rail) {
            b.hitEnemies.push(e.netId);
            b.railHits++;
            if (b.railHits >= 2) {
              b.dead = true;
              hit = true;
              break;
            }
            continue;
          }
          b.dead = true;
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }
  }

  function coopHitscanHitEnemies(x1, z1, x2, z2) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      if (flameBlockedByShield(x1, z1, e.x, e.z, e)) continue;
      const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
      const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
      const wr = e.weakR + 0.08;
      if (weakSpotOpen(e) && segDist2(x1, z1, x2, z2, wx, wz) < wr * wr) {
        sendCoopEnemyHit(e, true, activeWeapon.damage, null, true, false, "laser");
      } else if (segDist2(x1, z1, x2, z2, e.x, e.z) < e.r * e.r) {
        sendCoopEnemyHit(e, false, activeWeapon.damage, null, true, false, "laser");
      }
    }
  }

  function coopTargets() {
    const list = [
      {
        id: onlineMyId,
        x: player.x,
        z: player.z,
        r: player.r,
        alive: player.alive,
        inv: player.invuln,
      },
    ];
    for (const id in onlineRemote) {
      const r = onlineRemote[id];
      if (!r || id === onlineMyId) continue;
      list.push({
        id: id,
        x: r.x,
        z: r.z,
        r: player.r,
        alive: r.alive !== false,
        inv: r.inv || 0,
      });
    }
    return list;
  }

  function nearestCoopTarget(e, targets) {
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.alive) continue;
      const dx = t.x - e.x;
      const dz = t.z - e.z;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best || { x: player.x, z: player.z };
  }

  function respawnCoopLocal() {
    const spawn = [player.x, player.z];
    player.x = spawn[0];
    player.z = spawn[1];
    player.alive = true;
    player.invuln = 1.6;
    player.heat = 0;
    player.overheated = false;
    player.stun = 0;
    playerGroup.visible = true;
    playerRing.visible = true;
    coopRespawn = 0;
    burst(player.x, 1, player.z, "#6fd0ff", 2, 8, 8);
    tone("cool");
  }

  function updateCoopLocalCore(dt) {
    player.dashCool = Math.max(0, player.dashCool - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.stun = Math.max(0, player.stun - dt);
    if (!player.alive) {
      if (coopLives > 0) {
        coopRespawn -= dt;
        if (coopRespawn <= 0) respawnCoopLocal();
      }
      return;
    }
    if (player.stun > 0) return;
    if (player.dashTime > 0) {
      player.dashTime -= dt;
      const dashSpeed = 44 * PLAYER_SPEED_SCALE;
      moveCircle(
        player,
        player.dashDx * dashSpeed * dt,
        player.dashDz * dashSpeed * dt,
        player.r
      );
      chargeSweep();
    } else {
      let mx = 0;
      let mz = 0;
      if (actionDown("right")) mx += 1;
      if (actionDown("left")) mx -= 1;
      if (actionDown("down")) mz += 1;
      if (actionDown("up")) mz -= 1;
      if (mx || mz) {
        const l = Math.hypot(mx, mz);
        moveCircle(
          player,
          (mx / l) * player.speed * gatlingSpeedMul() * dt,
          (mz / l) * player.speed * gatlingSpeedMul() * dt,
          player.r
        );
      }
    }
    player.x = clamp(player.x, -HALF_W + player.r, HALF_W - player.r);
    player.z = clamp(player.z, -HALF_D + player.r, HALF_D - player.r);
    resolveWall(player, player.r);

    if (rampageTime > 0) {
      rampageFxT -= dt;
      if (rampageFxT <= 0) {
        rampageFxT = 0.06;
        burst(player.x, 0.35, player.z, "#ff8a2a", 1.5, 3, 1);
      }
    }

    player.cool -= dt;
    if (player.cool2 > 0) player.cool2 = Math.max(0, player.cool2 - dt);
    updateBurst(dt);
    if (mouseDown && !activeWeapon.semi && !activeWeapon.burst) fireOnce();
    const coolBonus = ABILITIES[selectedAbility].coolBonus;
    const drainMul = rampageTime > 0 ? RAMPAGE_HEAT_DRAIN : 1;
    const cap = heatCapacity();
    if (player.overheated) {
      player.heat -= OVERHEAT_COOL * coolBonus * drainMul * dt;
      if (player.heat <= 0) player.heat = 0;
      if (player.heat <= OVERHEAT_RESET * cap) {
        player.overheated = false;
        tone("cool");
      }
    } else if (shotHold <= 0) {
      player.heat -= HEAT_COOL * coolBonus * drainMul * dt;
      if (player.heat < 0) player.heat = 0;
    }
  }

  function updateCoopHost(dt) {
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        let sx = m.x;
        let sz = m.z;
        if (!walkableAt(sx, sz) || circleWallHit(sx, sz, 0.6)) {
          const rid =
            m.homeRoom ||
            (LEVEL_AREAS[m.area] && LEVEL_AREAS[m.area].room) ||
            null;
          const room = rid ? ROOM_BY_ID[rid] : null;
          if (room) {
            for (let t = 0; t < 60; t++) {
              const px2 = rand(room.minX + 2, room.maxX - 2);
              const pz2 = rand(room.minZ + 2, room.maxZ - 2);
              if (!walkableAt(px2, pz2)) continue;
              if (circleWallHit(px2, pz2, 0.6)) continue;
              const ddx = px2 - player.x;
              const ddz = pz2 - player.z;
              if (ddx * ddx + ddz * ddz < 10 * 10) continue;
              sx = px2;
              sz = pz2;
              break;
            }
          }
        }
        const e = spawnEnemy(m.type, sx, sz);
        if (e) {
          e.area = m.area != null ? m.area : areaIndex;
          e.dormant = m.dormant === true;
          if (m.ambush) e.ambush = true;
          if (m.branch != null) e.branch = m.branch;
        }
        markers.splice(i, 1);
      }
    }

    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.homing && !b.dead) staffSteer(b, dt);
      b.px = b.x;
      b.pz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (b.life !== undefined) {
        b.life -= dt;
        if (b.life <= 0) b.dead = true;
      }
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
      }
      if (!b.sniper && segWallHit(b.px, b.pz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
      }
    }

    const targets = coopTargets();
    updateCoopNav(targets);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      if (e.minionAtkCd > 0) e.minionAtkCd = Math.max(0, e.minionAtkCd - dt);
      const t = nearestCoopTarget(e, targets);
      const tm = nearestMinionTo(e.x, e.z);
      if (tm) updateEnemy(e, dt, tm.x, tm.z, t.id);
      else updateEnemy(e, dt, t.x, t.z, t.id);
    }
    updateMinions(dt, true);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.swingNow) continue;
      e.swingNow = false;
      const sm = nearestMinionTo(e.x, e.z);
      if (sm && wardenHits(e, sm.x, sm.z, sm.r)) {
        damageMinion(sm, 10);
        burst(sm.x, 1, sm.z, "#ffd95e", 2, 6, 6);
        continue;
      }
      for (let k = 0; k < targets.length; k++) {
        const t = targets[k];
        if (!t.alive || t.inv > 0) continue;
        if (!wardenHits(e, t.x, t.z, t.r)) continue;
        burst(t.x, 1, t.z, "#ffd95e", 2, 6, 6);
        coopDown(t.id);
      }
    }
    separate();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const m = minionOverlap(e.x, e.z, e.r);
      if (m) {
        if (!(e.minionAtkCd > 0)) {
          damageMinion(m, 10);
          e.minionAtkCd = 0.6;
          burst(m.x, 1, m.z, "#e8e2d0", 2, 6, 4);
        }
        continue;
      }
      for (let k = 0; k < targets.length; k++) {
        const t = targets[k];
        if (!t.alive || t.inv > 0) continue;
        const dx = e.x - t.x;
        const dz = e.z - t.z;
        const rr = e.r + t.r;
        if (dx * dx + dz * dz < rr * rr) {
          t.alive = false;
          coopDown(t.id);
          break;
        }
      }
    }

    for (let i = 0; i < ebullets.length; i++) {
      const b = ebullets[i];
      if (b.dead) continue;
      const bx = b.x;
      const bz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
        continue;
      }
      if (segWallHit(bx, bz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
        continue;
      }
      const bm = minionOverlap(b.x, b.z, b.r);
      if (bm) {
        b.dead = true;
        damageMinion(bm, 10);
        burst(bm.x, 1, bm.z, "#e8e2d0", 2, 6, 4);
        continue;
      }
      for (let k = 0; k < targets.length; k++) {
        const t = targets[k];
        if (!t.alive || t.inv > 0) continue;
        const dx = b.x - t.x;
        const dz = b.z - t.z;
        const rr = b.r + t.r;
        if (dx * dx + dz * dz < rr * rr) {
          b.dead = true;
          if (b.stun > 0) {
            if (t.id === onlineMyId) {
              player.stun = Math.max(player.stun, b.stun);
            } else {
              broadcastNet({ t: "stun", id: t.id, dur: b.stun });
            }
            burst(t.x, 1, t.z, "#ffd95e", 2, 6, 6);
          } else {
            t.alive = false;
            coopDown(t.id);
          }
          break;
        }
      }
    }

    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.dead) continue;

      if (!b.sniper && segWallHit(b.px, b.pz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
        continue;
      }

      if (!b.sniper && !b.rail) {
        const cover = findCoverShieldHit(b);
        if (cover) {
          b.dead = true;
          damageShield(cover, b.damage, b.staff ? "laser" : "bullet");
          continue;
        }
      }

      if (b.rail) {
        for (let k = 0; k < enemies.length; k++) {
          const e = enemies[k];
          if (e.dead) continue;
          if (b.hitEnemies.indexOf(e) !== -1) continue;
          const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
          const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
          const wr = e.weakR + b.r;
          if (weakSpotOpen(e) && segDist2(b.px, b.pz, b.x, b.z, wx, wz) < wr * wr) {
            b.hitEnemies.push(e);
            b.railHits++;
            weakSpotHit(e, b.damage, "bullet");
            if (b.railHits >= 2) {
              b.dead = true;
              break;
            }
            continue;
          }
          const rr = e.r + b.r;
          if (segDist2(b.px, b.pz, b.x, b.z, e.x, e.z) < rr * rr) {
            b.hitEnemies.push(e);
            b.railHits++;
            const applied = damageEnemyBody(
              e,
              b.sniper ? bossShotDamage(e) : b.damage,
              b.staff ? "laser" : "bullet"
            );
            if (e.type === "lead" && !b.staff) leadSparks(b.x, b.z);
            if (applied >= 0) bodyHit(b);
            else if (applied === -2) {
              burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 4);
            }
            if (b.railHits >= 2) {
              b.dead = true;
              break;
            }
          }
        }
        continue;
      }

      let hit = false;
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dead) continue;
        if (
          hasDirShield(e) &&
          !b.sniper &&
          !b.rail &&
          shieldBlocksBullet(e, b.px, b.pz, b.x, b.z)
        ) {
          b.dead = true;
          damageShield(e, b.damage, b.staff ? "laser" : "bullet");
          hit = true;
          break;
        }
        if (!b.noWeak && weakSpotOpen(e)) {
          const wx = e.x + Math.cos(e.weakAngle) * e.orbit;
          const wz = e.z + Math.sin(e.weakAngle) * e.orbit;
          const rr = e.weakR + b.r;
          if (segDist2(b.px, b.pz, b.x, b.z, wx, wz) < rr * rr) {
            weakSpotHit(
                e,
                b.sniper ? bossShotDamage(e) : b.damage,
                b.staff ? "laser" : "bullet"
              );
            b.dead = true;
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;

      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dead) continue;
        const rr = e.r + b.r;
        if (segDist2(b.px, b.pz, b.x, b.z, e.x, e.z) < rr * rr) {
          b.dead = true;
          const applied = damageEnemyBody(
            e,
            b.damage,
            b.staff ? "laser" : "bullet"
          );
          if (e.type === "lead" && !b.staff) leadSparks(b.x, b.z);
          if (applied > 0) {
            if (b.sniper) {
              if (LOW_HP_TYPES.has(e.type)) {
                killEnemy(e);
              } else {
                e.sniperHits = (e.sniperHits || 0) + 1;
                if (e.sniperHits >= 2) {
                  killEnemy(e);
                } else {
                  bodyHit(b);
                }
              }
            } else if (b.blast) {
              const hitCount = (b.blast.hits.get(e) || 0) + 1;
              b.blast.hits.set(e, hitCount);
              if (hitCount >= b.blast.total) {
                killEnemy(e);
              } else {
                bodyHit(b);
              }
            } else {
              bodyHit(b);
            }
          } else if (applied === 0) {
            bodyHit(b);
          } else if (applied === -2) {
            burst(e.x, BULLET_Y, e.z, "#9fd8ff", 2, 6, 4);
          }
          break;
        }
      }
    }

    compactBullets(pbullets, pPool);
    compactBullets(ebullets, ePool);
    compact(enemies);

    if (intermission > 0) {
      intermission -= dt;
      if (intermission <= 0) startWave(wave + 1);
    } else if (enemies.length === 0 && markers.length === 0) {
      intermission = 2.0;
      banner = { text: "WAVE CLEAR", timer: 1.6, color: C.gold };
      broadcastNet({ t: "waveclear", sc: score });
      tone("wave");
    }
  }

  function updateCoopClient(dt) {
    for (let i = 0; i < pbullets.length; i++) {
      const b = pbullets[i];
      if (b.homing && !b.dead) staffSteer(b, dt);
      b.px = b.x;
      b.pz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (b.life !== undefined) {
        b.life -= dt;
        if (b.life <= 0) b.dead = true;
      }
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
      }
      if (!b.sniper && segWallHit(b.px, b.pz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
      }
    }
    coopClientHitEnemies();
    updateMinions(dt, false);

    for (let i = 0; i < ebullets.length; i++) {
      const b = ebullets[i];
      const bx = b.x;
      const bz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, BULLET_Y, b.z);
      if (
        b.x < -HALF_W - 4 ||
        b.x > HALF_W + 4 ||
        b.z < -HALF_D - 4 ||
        b.z > HALF_D + 4
      ) {
        b.dead = true;
        continue;
      }
      if (segWallHit(bx, bz, b.x, b.z, b.r)) {
        b.dead = true;
        wallHit(b);
      }
    }

    compactBullets(pbullets, pPool);
    compactBullets(ebullets, ePool);
  }

  function coopDown(id) {
    if (
      mode !== "coop" ||
      onlineRole !== "host" ||
      state !== "playing" ||
      !onlineStarted ||
      coopLives <= 0
    ) {
      return;
    }
    let r = null;
    if (id === onlineMyId) {
      if (!player.alive) return;
    } else {
      r = onlineRemote[id];
      if (r && r.alive === false) return;
    }
    coopLives--;
    if (id === onlineMyId) {
      player.alive = false;
      coopRespawn = COOP_RESPAWN;
      playerGroup.visible = false;
      playerRing.visible = false;
      localWeakSprite.visible = false;
      burst(player.x, 1, player.z, "#eaf7ff", 3, 12, 18);
      tone("hurt");
    } else {
      if (r) {
        r.alive = false;
        burst(r.x, 1, r.z, "#eaf7ff", 3, 10, 12);
      }
      const m = remoteModels[id];
      if (m) m.group.visible = false;
    }
    broadcastNet({ t: "downed", id: id, lv: coopLives });
    if (coopLives <= 0) endCoopGame();
  }

  function applyCoopDowned(msg) {
    if (mode !== "coop" || state !== "playing") return;
    if (typeof msg.lv === "number") coopLives = msg.lv;
    if (msg.id === onlineMyId) {
      if (player.alive) {
        player.alive = false;
        coopRespawn = COOP_RESPAWN;
        playerGroup.visible = false;
        playerRing.visible = false;
        localWeakSprite.visible = false;
        burst(player.x, 1, player.z, "#eaf7ff", 3, 12, 18);
        tone("hurt");
      }
    } else {
      const r = onlineRemote[msg.id];
      if (r) {
        r.alive = false;
        burst(r.x, 1, r.z, "#eaf7ff", 3, 10, 12);
      }
      const m = remoteModels[msg.id];
      if (m) m.group.visible = false;
    }
  }

  function endCoopGame() {
    if (mode !== "coop") return;
    coopLives = 0;
    persistBest();
    broadcastNet({ t: "gameover", sc: score, w: wave });
    state = "online";
    onlineStarted = false;
    onlineStatus = "TEAM WIPED  ·  KILLS " + score;
    clearCombatForPvp();
    player.alive = false;
    playerGroup.visible = false;
    playerRing.visible = false;
    localWeakSprite.visible = false;
    for (const id in remoteModels) remoteModels[id].group.visible = false;
    mouseDown = false;
  }

  function endCoopClient(msg) {
    state = "online";
    onlineStarted = false;
    coopLives = 0;
    if (typeof msg.sc === "number") score = msg.sc;
    if (typeof msg.w === "number") wave = msg.w;
    onlineStatus = "TEAM WIPED  ·  KILLS " + score;
    clearCombatForPvp();
    player.alive = false;
    playerGroup.visible = false;
    playerRing.visible = false;
    localWeakSprite.visible = false;
    for (const id in remoteModels) remoteModels[id].group.visible = false;
    mouseDown = false;
  }

  function startCoopLocal(data) {
    cardsActive = false;
    sandboxMode = false;
    cardChoice = null;
    clearTurret();
    clearCombatForPvp();
    resetLevelGates(true);
    const spawn = [0, -92];
    player.x = spawn[0];
    player.z = spawn[1];
    player.aimX = 0;
    player.aimZ = -1;
    player.yaw = Math.PI;
    player.cool = 0;
    player.cool2 = 0;
    player.dashTime = 0;
    player.dashCool = 0;
    player.invuln = 1.6;
    player.heat = 0;
    player.overheated = false;
    player.alive = true;
    player.stun = 0;
    coopRespawn = 0;
    rampageTime = 0;
    rampageCd = 0;
    rampageFxT = 0;
    shockwaveCd = 0;
    mouseDown = false;
    paused = false;
    keys.clear();
    aimPoint.set(spawn[0], 0, spawn[1] - 5);
    activeWeapon = buildActiveWeapon();
    mode = "coop";
    state = "playing";
    onlineStarted = true;
    wave = data && data.w ? data.w : 1;
    score = 0;
    kills = 0;
    intermission = 0;
    coopLives =
      data && typeof data.lives === "number"
        ? data.lives
        : COOP_BASE_LIVES;
    coopPlayers = data && data.pc ? data.pc : coopPlayerTotal();
    banner = { text: "WAVE " + wave, timer: 1.5, color: C.text };
    time = 0;
    netT = 0;
    snapT = 0;
    playerGroup.visible = true;
    playerRing.visible = true;
    localWeakSprite.visible = false;
    onlineStatus = "";
    for (const id in remoteModels) {
      scene.remove(remoteModels[id].group);
      delete remoteModels[id];
    }
    onlineRemote = {};
    if (onlineRole === "host") startWave(1);
    else wave = data && data.w ? data.w : 1;
  }

  function updateCoop(dt) {
    if (!onlineStarted) return;
    time += dt;
    if (banner) {
      banner.timer -= dt;
      if (banner.timer <= 0) banner = null;
    }
    if (rampageTime > 0) rampageTime = Math.max(0, rampageTime - dt);
    if (rampageCd > 0) rampageCd = Math.max(0, rampageCd - dt);
    updateAim();
    updateCoopLocalCore(dt);
    if (onlineRole === "host") updateCoopHost(dt);
    else updateCoopClient(dt);
    updateOnline(dt);
    syncPvpModels();
    syncPlayerMesh();
  }

  function openOnlineMenu() {
    closeOnlineSession();
    onlineJoinCode = "";
    onlineStatus = "";
    state = "online";
    mouseDown = false;
  }

  function onlinePointerDown(px, py) {
    if (!onlineRole) {
      if (pointInRect(px, py, MODE_PVP_BTN)) {
        onlinePlayMode = "pvp";
        tone("cool");
        return;
      }
      if (pointInRect(px, py, MODE_COOP_BTN)) {
        onlinePlayMode = "coop";
        tone("cool");
        return;
      }
      if (pointInRect(px, py, HOST_BTN)) {
        hostServer();
        return;
      }
      if (pointInRect(px, py, JOIN_BTN)) {
        joinServer();
        return;
      }
    } else if (
      onlineRole === "host" &&
      onlineConns.length > 0 &&
      pointInRect(px, py, PVP_START_BTN)
    ) {
      startOnlineGame();
      return;
    }
    if (pointInRect(px, py, GARAGE_BACK_RECT)) {
      closeOnlineSession();
      state = "title";
    }
  }

  function onlineKeyDown(e) {
    if (e.code === "Escape" || e.code === bindings.menu) {
      closeOnlineSession();
      state = "title";
      return;
    }
    if (!onlineRole) {
      if (e.code === "Backspace") {
        onlineJoinCode = onlineJoinCode.slice(0, -1);
        e.preventDefault();
        return;
      }
      if (e.code === "Enter") {
        joinServer();
        return;
      }
      if (e.key && e.key.length === 1) {
        const ch = e.key.toUpperCase();
        if (
          ONLINE_CODE_CHARS.includes(ch) &&
          onlineJoinCode.length < ONLINE_CODE_LEN
        ) {
          onlineJoinCode += ch;
        }
      }
    }
  }

  function drawOnline() {
    octx.fillStyle = "rgba(6,9,14,0.9)";
    octx.fillRect(0, 0, W, H);

    octx.textAlign = "center";
    octx.fillStyle = C.text;
    octx.font = "bold 42px " + FONT;
    octx.fillText("ONLINE PLAY", W / 2, 118);

    octx.fillStyle = C.dim;
    octx.font = "13px " + FONT;
    octx.fillText("PVP OR CO-OP  ·  HOST OR JOIN A ROOM", W / 2, 144);

    if (!onlineRole) {
      const mp = MODE_PVP_BTN;
      const mc = MODE_COOP_BTN;
      octx.textAlign = "center";
      octx.fillStyle = onlinePlayMode === "pvp" ? "rgba(255,217,94,0.18)" : "rgba(30,80,120,0.28)";
      octx.fillRect(mp.x, mp.y, mp.w, mp.h);
      octx.strokeStyle = onlinePlayMode === "pvp" ? C.gold : "#6fd0ff";
      octx.lineWidth = 2;
      octx.strokeRect(mp.x + 0.5, mp.y + 0.5, mp.w - 1, mp.h - 1);
      octx.fillStyle = onlinePlayMode === "pvp" ? C.gold : "#bfe9ff";
      octx.font = "bold 15px " + FONT;
      octx.fillText("PVP", mp.x + mp.w / 2, mp.y + 23);

      octx.fillStyle = onlinePlayMode === "coop" ? "rgba(255,217,94,0.18)" : "rgba(30,80,120,0.28)";
      octx.fillRect(mc.x, mc.y, mc.w, mc.h);
      octx.strokeStyle = onlinePlayMode === "coop" ? C.gold : "#6fd0ff";
      octx.lineWidth = 2;
      octx.strokeRect(mc.x + 0.5, mc.y + 0.5, mc.w - 1, mc.h - 1);
      octx.fillStyle = onlinePlayMode === "coop" ? C.gold : "#bfe9ff";
      octx.font = "bold 15px " + FONT;
      octx.fillText("CO-OP", mc.x + mc.w / 2, mc.y + 23);

      const hb = HOST_BTN;
      octx.fillStyle = "rgba(30,80,120,0.35)";
      octx.fillRect(hb.x, hb.y, hb.w, hb.h);
      octx.strokeStyle = "#6fd0ff";
      octx.lineWidth = 2;
      octx.strokeRect(hb.x + 0.5, hb.y + 0.5, hb.w - 1, hb.h - 1);
      octx.fillStyle = "#bfe9ff";
      octx.font = "bold 18px " + FONT;
      octx.fillText("HOST SERVER", hb.x + hb.w / 2, hb.y + 30);

      octx.textAlign = "left";
      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText("JOIN CODE", CODE_INPUT.x, CODE_INPUT.y - 10);
      octx.fillStyle = "rgba(10,16,24,0.85)";
      octx.fillRect(CODE_INPUT.x, CODE_INPUT.y, CODE_INPUT.w, CODE_INPUT.h);
      octx.strokeStyle = "#6fd0ff";
      octx.lineWidth = 1.5;
      octx.strokeRect(
        CODE_INPUT.x + 0.5,
        CODE_INPUT.y + 0.5,
        CODE_INPUT.w - 1,
        CODE_INPUT.h - 1
      );
      octx.textAlign = "center";
      octx.fillStyle = C.text;
      octx.font = "bold 22px " + FONT;
      octx.fillText(
        onlineJoinCode || "______",
        CODE_INPUT.x + CODE_INPUT.w / 2,
        CODE_INPUT.y + 30
      );

      const jb = JOIN_BTN;
      octx.fillStyle = "rgba(255,217,94,0.14)";
      octx.fillRect(jb.x, jb.y, jb.w, jb.h);
      octx.strokeStyle = C.gold;
      octx.lineWidth = 2;
      octx.strokeRect(jb.x + 0.5, jb.y + 0.5, jb.w - 1, jb.h - 1);
      octx.fillStyle = C.gold;
      octx.font = "bold 18px " + FONT;
      octx.fillText("JOIN", jb.x + jb.w / 2, jb.y + 30);

      octx.textAlign = "center";
      octx.fillStyle = C.dim;
      octx.font = "12px " + FONT;
      octx.fillText(
        onlineStatus || "TYPE A CODE AND PRESS ENTER",
        W / 2,
        330
      );
    } else {
      octx.fillStyle = C.gold;
      octx.font = "12px " + FONT;
      octx.fillText("ROOM CODE", W / 2, 220);

      octx.fillStyle = C.gold;
      octx.font = "bold 54px " + FONT;
      octx.fillText(onlineCode, W / 2, 278);

      octx.fillStyle = "#8fd8ff";
      octx.font = "bold 13px " + FONT;
      octx.fillText(
        "MODE  ·  " + onlinePlayMode.toUpperCase(),
        W / 2,
        196
      );

      octx.fillStyle = C.dim;
      octx.font = "12px " + FONT;
      octx.fillText("SHARE THIS CODE WITH A FRIEND", W / 2, 304);

      octx.fillStyle = C.text;
      octx.font = "14px " + FONT;
      octx.fillText(
        onlineRole === "host"
          ? "PLAYERS: " + (onlineConns.length + 1)
          : "CONNECTED TO HOST",
        W / 2,
        346
      );

      octx.fillStyle = C.dim;
      octx.font = "11px " + FONT;
      octx.fillText(onlineStatus, W / 2, 372);

      if (onlineRole === "host") {
        if (onlineConns.length > 0) {
          const sb = PVP_START_BTN;
          octx.fillStyle = "rgba(255,217,94,0.14)";
          octx.fillRect(sb.x, sb.y, sb.w, sb.h);
          octx.strokeStyle = C.gold;
          octx.lineWidth = 2;
          octx.strokeRect(sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1);
          octx.fillStyle = C.gold;
          octx.font = "bold 18px " + FONT;
          octx.fillText(
            onlinePlayMode === "coop" ? "START CO-OP" : "START PVP",
            sb.x + sb.w / 2,
            sb.y + 27
          );
        } else {
          octx.fillStyle = C.dim;
          octx.font = "14px " + FONT;
          octx.fillText("WAITING FOR PLAYERS...", W / 2, 452);
        }
      } else {
        octx.fillStyle = C.dim;
        octx.font = "14px " + FONT;
        octx.fillText("WAITING FOR HOST TO START...", W / 2, 452);
      }
    }

    octx.textAlign = "center";
    octx.fillStyle = "#4a5a6e";
    octx.font = "10px " + FONT;
    octx.fillText(keyLabel(bindings.menu) + " / ESC TO LEAVE", W / 2, 504);

    const bb = GARAGE_BACK_RECT;
    octx.fillStyle = "rgba(255,217,94,0.12)";
    octx.fillRect(bb.x, bb.y, bb.w, bb.h);
    octx.strokeStyle = C.gold;
    octx.lineWidth = 2;
    octx.strokeRect(bb.x + 0.5, bb.y + 0.5, bb.w - 1, bb.h - 1);
    octx.fillStyle = C.gold;
    octx.font = "bold 16px " + FONT;
    octx.fillText("BACK", W / 2, bb.y + 25);

    octx.textAlign = "left";
  }

  function drawCoopRespawn() {
    octx.fillStyle = "rgba(4,10,20,0.55)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.alert;
    octx.font = "bold 44px " + FONT;
    octx.fillText("DOWNED", W / 2, H / 2 - 18);
    octx.fillStyle = C.text;
    octx.font = "18px " + FONT;
    octx.fillText(
      "RESPAWNING IN " + Math.max(0, coopRespawn).toFixed(1) + "s",
      W / 2,
      H / 2 + 24
    );
    octx.fillStyle = coopLives <= 2 ? C.alert : C.dim;
    octx.font = "14px " + FONT;
    octx.fillText("TEAM LIVES  " + Math.max(0, coopLives), W / 2, H / 2 + 54);
    octx.textAlign = "left";
  }

  function drawPvpRespawn() {
    octx.fillStyle = "rgba(30,4,9,0.5)";
    octx.fillRect(0, 0, W, H);
    octx.textAlign = "center";
    octx.fillStyle = C.alert;
    octx.font = "bold 44px " + FONT;
    octx.fillText("YOU WERE KILLED", W / 2, H / 2 - 16);
    octx.fillStyle = C.text;
    octx.font = "18px " + FONT;
    octx.fillText(
      "RESPAWNING IN " + Math.max(0, onlineRespawn).toFixed(1) + "s",
      W / 2,
      H / 2 + 26
    );
    octx.textAlign = "left";
  }


  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------









  let last = 0;

  function frame(now) {
    if (!last) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.033) dt = 0.033;
    if (dt < 0) dt = 0;

    updateCamera(dt);
    if (state === "playing" && !paused) {
      if (bridgeCut) updateBridgeCut(dt);
      else if (sentinelCut) updateSentinelCut(dt);
      else if (doorCut) updateDoorCut(dt);
      else update(dt);
    }
    if (!paused) updateFx(dt);
    updateEnemyDrift(dt);
    updatePlaneShadow(dt);

    syncPlayerMesh();
    updateHitboxes();
    renderer.render(scene, camera);
    drawOverlay();

    {
      if (direRed > 0.01) {
        octx.fillStyle = "rgba(255,40,30," + (direRed * 0.45).toFixed(3) + ")";
        octx.fillRect(0, 0, W, H);
      }
      // Banner last of all, so menu blackouts can never hide a message.
      if (banner) {
        const ba = Math.min(1, banner.timer / 0.5);
        octx.globalAlpha = ba;
        octx.textAlign = "center";
        octx.fillStyle = banner.color;
        octx.font = "bold 30px " + FONT;
        octx.fillText(banner.text, W / 2, 96);
        octx.globalAlpha = 1;
        octx.textAlign = "left";
      }
      const md = mouseScreen();
      octx.fillStyle = "#ffffff";
      octx.beginPath();
      octx.arc(md.x, md.y, 4, 0, TAU);
      octx.fill();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
