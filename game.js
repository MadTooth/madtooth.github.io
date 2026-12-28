(() => {
  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const soundButton = document.querySelector("#soundButton");
  const restartButton = document.querySelector("#restartButton");
  const W = canvas.width, H = canvas.height, FLOOR = 164;
  const keys = new Set();
  const levels = [
    { length: 920, sky: ["#11152c", "#30213a", "#171525"], stone: "#282333", trim: "#4a3441", floor: "#27212d", glow: "#c5a36d", kind: "courtyard", enemies: ["bat", "bone"], platforms: [{x:260,y:119,w:52},{x:480,y:125,w:52},{x:580,y:102,w:44}], ladders: [{x:506,y:105,h:59},{x:600,y:82,h:82}], upgrade: 194, hazards: [{x:390,w:32},{x:690,w:38}] },
    { length: 1020, sky: ["#180f22", "#49263b", "#251927"], stone: "#302335", trim: "#805044", floor: "#31212c", glow: "#d68b69", kind: "crypt", enemies: ["bone", "wisp"], platforms: [{x:210,y:122,w:48},{x:490,y:105,w:60},{x:730,y:120,w:45}], ladders: [{x:520,y:85,h:79}], hazards: [{x:335,w:28},{x:625,w:34}], boss: {type:"iron", hp:9} },
    { length: 900, sky: ["#101b25", "#263b3d", "#17212a"], stone: "#233235", trim: "#60776b", floor: "#202d2e", glow: "#c8d38d", kind: "marsh", enemies: ["wisp", "bat"], platforms: [{x:680,y:116,w:58},{x:785,y:86,w:58}], ladders: [{x:710,y:96,h:68},{x:837,y:42,h:109}], upgrade: 448, hazards: [{x:335,w:38},{x:515,w:30}], verticalExit: true },
    { length: 1080, sky: ["#1b1125", "#44253c", "#241a2b"], stone: "#31253a", trim: "#87604e", floor: "#2b2232", glow: "#e5ba76", kind: "chapel", enemies: ["bone", "wisp"], platforms: [{x:280,y:115,w:55},{x:550,y:94,w:50},{x:805,y:115,w:62}], ladders: [{x:568,y:74,h:90},{x:830,y:95,h:69}], upgrade: 635, hazards: [{x:410,w:36},{x:710,w:33}], boss: {type:"briar", hp:11} },
    { length: 1040, sky: ["#111a2b", "#253b4b", "#161c2b"], stone: "#26303a", trim: "#647075", floor: "#222833", glow: "#dbbb79", kind: "ridge", enemies: ["bat", "bone"], platforms: [{x:210,y:108,w:52},{x:500,y:82,w:45},{x:790,y:105,w:55}], ladders: [{x:225,y:89,h:75},{x:505,y:62,h:102}], hazards: [{x:340,w:42},{x:655,w:46}] },
    { length: 1180, sky: ["#191224", "#39223c", "#151724"], stone: "#282a3a", trim: "#a17b55", floor: "#222432", glow: "#e7c77f", kind: "spire", enemies: ["wisp", "bat"], platforms: [{x:260,y:114,w:48},{x:515,y:91,w:58},{x:790,y:112,w:48}], ladders: [{x:535,y:71,h:93},{x:1135,y:42,h:109}], upgrade: 380, hazards: [{x:410,w:34},{x:650,w:34}], boss: {type:"astral", hp:15}, verticalExit: true }
  ];

  let levelIndex = 0, level = levels[0], frame = 0, camera = 0;
  let audio = null, master = null, musicTimer = null, musicStep = 0, soundOn = false;
  let lightningAt = 190, lightningFlash = 0, lightningBolt = null, shake = 0;
  let gameOver = false, won = false;
  const player = { x: 28, y: FLOOR - 20, w: 10, h: 20, vx: 0, vy: 0, hp: 5, maxHp: 5, facing: 1, attack: 0, cooldown: 0, whipLevel: 1, invuln: 0, grounded: true, climbing: false };
  let enemies = [], particles = [], projectiles = [], boss = null, upgrade = null;
  const collectedUpgrades = new Set();

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function tone(freq, duration = .1, type = "square", volume = .035, when = null) {
    if (!soundOn || !audio || !master) return;
    const start = when ?? audio.currentTime;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(Math.max(.001, volume), start);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    osc.connect(gain); gain.connect(master);
    osc.start(start); osc.stop(start + duration);
  }

  function musicTick() {
    if (!soundOn || !audio) return;
    const now = audio.currentTime + .025;
    const songs = [
      { root: 110, scale: [0, 3, 5, 7, 10, 12], lead: [0, 3, 5, 4, 2, 5, 3, 1, 0, 3, 5, 4, 2, 4, 3, 1], bass: [0, 0, 3, 0, 4, 0, 2, 3] },
      { root: 98, scale: [0, 2, 5, 7, 9, 12], lead: [0, 2, 4, 5, 3, 2, 5, 1, 0, 4, 5, 3, 2, 4, 1, 2], bass: [0, 0, 4, 0, 3, 0, 5, 4] },
      { root: 123.47, scale: [0, 3, 5, 7, 10, 12], lead: [0, 4, 3, 5, 4, 2, 5, 1, 0, 3, 5, 4, 3, 1, 2, 4], bass: [0, 0, 5, 0, 3, 0, 4, 5] },
      { root: 87.31, scale: [0, 2, 5, 7, 10, 12], lead: [0, 3, 5, 4, 2, 4, 3, 1, 0, 3, 4, 5, 3, 2, 1, 5], bass: [0, 0, 3, 0, 5, 0, 2, 3] },
      { root: 103.83, scale: [0, 3, 5, 7, 9, 12], lead: [0, 4, 5, 3, 2, 3, 5, 1, 0, 3, 4, 5, 4, 2, 1, 3], bass: [0, 0, 4, 0, 5, 0, 3, 4] },
      { root: 82.41, scale: [0, 2, 5, 7, 10, 12], lead: [0, 2, 5, 4, 3, 5, 2, 1, 0, 4, 5, 3, 2, 4, 1, 5], bass: [0, 0, 5, 0, 3, 0, 4, 2] }
    ];
    const song = songs[levelIndex];
    const step = musicStep % 32;
    const beat = step % 16;
    const melodyIndex = song.lead[beat];
    if (melodyIndex >= 0) {
      const octave = step >= 16 && beat < 8 ? 2 : 1;
      const note = song.root * 4 * octave * Math.pow(2, song.scale[melodyIndex] / 12);
      tone(note, .105, "square", .048, now);
      if (step % 2 === 0) tone(note * 1.004, .095, "sawtooth", .028, now);
    }
    if (step % 4 === 0 || step % 4 === 2) {
      const bassIndex = song.bass[Math.floor(step / 4) % song.bass.length];
      const root = song.root * .5 * Math.pow(2, song.scale[bassIndex] / 12);
      tone(root, .16, "sawtooth", .052, now);
      tone(root * 1.5, .12, "square", .018, now);
    }
    if (step % 8 === 0) kick(now);
    else if (step % 8 === 4) percussion(.05, .075, 1500);
    if (step % 8 === 2 || step % 8 === 6) percussion(.018, .035, 5000);
    if (step % 4 === 2 && melodyIndex >= 0) {
      const arpIndex = (melodyIndex + 2) % song.scale.length;
      tone(song.root * 8 * Math.pow(2, song.scale[arpIndex] / 12), .055, "square", .018, now);
    }
    musicStep++;
  }

  function kick(when) {
    if (!soundOn || !audio || !master) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + .12);
    gain.gain.setValueAtTime(.14, when);
    gain.gain.exponentialRampToValueAtTime(.001, when + .14);
    osc.connect(gain); gain.connect(master);
    osc.start(when); osc.stop(when + .15);
  }

  function percussion(volume, duration, cutoff) {
    if (!soundOn || !audio || !master) return;
    const start = audio.currentTime + .025;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    source.connect(filter); filter.connect(gain); gain.connect(master);
    source.start(start); source.stop(start + duration);
  }

  function startAudio() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain();
      master.gain.value = .62;
      master.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
    if (musicTimer === null) musicTimer = window.setInterval(musicTick, 125);
    musicTick();
  }

  function toggleSound() {
    soundOn = !soundOn;
    soundButton.textContent = soundOn ? "♪" : "♫";
    soundButton.setAttribute("aria-label", soundOn ? "Отключить музыку и звуки" : "Включить музыку и звуки");
    soundButton.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) startAudio();
    else if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function makeEnemies() {
    const count = 4 + levelIndex % 2;
    enemies = Array.from({ length: count }, (_, i) => ({
      x: 150 + i * (level.length - 360) / (count - 1),
      home: 150 + i * (level.length - 360) / (count - 1),
      y: 112,
      phase: i * 1.7,
      type: level.enemies[i % level.enemies.length],
      alive: true,
      hit: 0
    }));
    boss = level.boss ? {
      ...level.boss,
      maxHp: level.boss.hp,
      x: level.length - 150,
      home: level.length - 150,
      y: FLOOR - 30,
      cooldown: 95,
      hitCooldown: 0,
      active: false,
      alive: true,
      phase: 0
    } : null;
    upgrade = level.upgrade !== undefined && player.whipLevel < 4 && !collectedUpgrades.has(levelIndex)
      ? { x: level.upgrade, y: FLOOR - 12, level: levelIndex }
      : null;
  }

  function setLevel(index) {
    levelIndex = index;
    level = levels[index];
    player.x = 28;
    player.y = FLOOR - player.h;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.attack = 0;
    player.cooldown = 0;
    camera = 0;
    lightningAt = frame + 150 + Math.random() * 180;
    lightningBolt = null;
    particles = [];
    projectiles = [];
    makeEnemies();
    musicStep = 0;
  }

  function addParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y, vx: (Math.random() - .5) * 2.4, vy: (Math.random() - .8) * 2.3,
        life: 15 + Math.floor(Math.random() * 14), color, size: 1 + (i % 2)
      });
    }
  }

  function drawSky() {
    rect(0, 0, W, H, level.sky[0]);
    rect(0, 74, W, 46, level.sky[1]);
    rect(0, 120, W, FLOOR - 120, level.sky[2]);

    for (let i = 0; i < 38; i++) {
      const x = (i * 67 + 13) % W, y = (i * 37 + 8) % 76;
      rect(x, y, 1, 1, (frame + i * 7) % 44 < 5 ? "#a5a1b5" : "#55546b");
    }

    if (level.kind === "courtyard") {
      const mx = 236 - camera * .08;
      rect(mx, 20, 25, 25, "#c8bd9b"); rect(mx + 5, 16, 15, 5, "#c8bd9b");
      rect(mx - 4, 25, 5, 15, "#c8bd9b"); rect(mx + 5, 25, 15, 15, "#e5d7b6");
      rect(mx, 20, 5, 5, level.sky[0]);
      for (let i = 0; i < 4; i++) {
        const x = ((i * 103 + frame * (i % 2 ? .11 : -.07)) % 390 + 390) % 390 - 35;
        rect(x, 31 + i % 3 * 13, 30, 3, "#41405a");
        rect(x + 7, 28 + i % 3 * 13, 22, 3, "#41405a");
      }
    } else if (level.kind === "crypt") {
      for (let i = 0; i < 6; i++) {
        const x = i * 61 - camera * .12 % 61 + 8;
        rect(x, 58, 34, 56, "#271d2d");
        rect(x + 4, 62, 26, 48, "#704650");
        rect(x + 8, 67, 18, 38, "#3e3042");
        rect(x + 15, 74, 4, 20, "#b48169");
        rect(x + 11, 81, 12, 4, "#b48169");
        rect(x - 2, 54, 38, 4, "#8c654f");
      }
    } else if (level.kind === "chapel") {
      for (let i = 0; i < 4; i++) {
        const x = i * 92 - camera * .13 % 92 + 12;
        rect(x, 26, 28, 72, "#2a1c31");
        rect(x + 4, 31, 20, 62, i % 2 ? "#8f4754" : "#4d536e");
        rect(x + 8, 36, 12, 52, "#d5b578");
        rect(x + 11, 40, 6, 46, i % 2 ? "#623348" : "#40455e");
        rect(x + 12, 48, 4, 6, "#e8d2a4");
        rect(x - 3, 23, 34, 3, "#906050");
      }
    } else if (level.kind === "spire") {
      const clockX = 247 - camera * .08;
      rect(clockX - 25, 19, 50, 50, "#47535a");
      rect(clockX - 20, 24, 40, 40, "#b9ad87");
      rect(clockX - 16, 28, 32, 32, "#27313b");
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        rect(clockX + Math.cos(a) * 13, 44 + Math.sin(a) * 13, 2, 2, "#e4d3a6");
      }
      rect(clockX - 1, 34, 2, 11, "#e4d3a6");
      rect(clockX, 43, 9, 2, "#e4d3a6");
      for (let i = 0; i < 3; i++) {
        const x = i * 125 - camera * .2 % 125;
        rect(x + 17, 72, 4, 45, "#26333c");
        rect(x + 10, 69, 18, 5, "#59636a");
      }
    } else if (level.kind === "marsh") {
      rect(202 - camera * .08, 31, 21, 21, "#b4c29a");
      rect(208 - camera * .08, 27, 13, 5, "#b4c29a");
      for (let i = 0; i < 5; i++) {
        const x = i * 79 - camera * .16 % 79;
        rect(x, 78 + i % 3 * 7, 24, 3, "#314b47");
        rect(x + 8, 73 + i % 3 * 7, 3, 8, "#617c65");
        rect(x + 12, 68 + i % 3 * 7, 3, 13, "#617c65");
      }
    } else if (level.kind === "ridge") {
      for (let i = 0; i < 4; i++) {
        const x = i * 102 - camera * .14 % 102 - 24;
        rect(x + 26, 39, 3, 62, "#202b37");
        rect(x + 8, 70, 39, 41, "#202b37");
        rect(x, 107, 57, 14, "#202b37");
        rect(x + 20, 83, 4, 4, "#d4c184");
      }
    }

  }

  function strikeLightning() {
    const worldX = camera + 16 + Math.random() * (W - 32);
    const points = [{x: worldX, y: 0}];
    let x = worldX;
    for (let y = 12; y <= FLOOR; y += 12) {
      x += Math.round((Math.random() - .5) * 18);
      points.push({x, y});
    }
    lightningBolt = { points, expires: frame + 8, branchAt: 3 + Math.floor(Math.random() * 3) };
    lightningFlash = 7;
    shake = Math.max(shake, 2.5);
    tone(48, .42, "sawtooth", .03);
    percussion(.08, .11, 900);
    lightningAt = frame + 180 + Math.random() * 220;
  }

  function drawLightning() {
    if (!lightningBolt || frame > lightningBolt.expires) return;
    const points = lightningBolt.points;
    ctx.save();
    ctx.lineJoin = "bevel";
    ctx.shadowColor = "#b9dfff";
    ctx.shadowBlur = 9;
    ctx.strokeStyle = "#b9dfff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = Math.round(point.x - camera), y = Math.round(point.y);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff8d8";
    ctx.lineWidth = 2;
    ctx.stroke();

    const branch = points[lightningBolt.branchAt];
    if (branch) {
      ctx.beginPath();
      ctx.moveTo(Math.round(branch.x - camera), branch.y);
      ctx.lineTo(Math.round(branch.x - camera + 8), branch.y + 8);
      ctx.lineTo(Math.round(branch.x - camera + 18), branch.y + 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  function whipHits(targetX, targetY) {
    if (player.attack <= 3) return false;
    const centerX = player.x + player.w / 2;
    const centerY = player.y + player.h / 2;
    const directedDistance = (targetX - centerX) * player.facing;
    const reach = 20 + player.whipLevel * 9;
    return directedDistance >= -2 && directedDistance <= reach && Math.abs(targetY - centerY) < 27;
  }

  function drawCourtyard() {
    const base = 101;
    for (let n = -1; n < 7; n++) {
      const x = n * 68 - (camera * .36 % 68);
      rect(x + 6, base, 54, 51, level.stone);
      rect(x + 6, base - 5, 54, 5, level.trim);
      rect(x + 12, base - 26, 10, 26, "#302a3c");
      rect(x + 10, base - 30, 14, 5, level.trim);
      rect(x + 13, base - 38, 2, 8, level.trim);
      rect(x + 30, base - 19, 9, 19, "#211f31");
      rect(x + 33, base - 29, 3, 10, "#211f31");
      rect(x + 28, base - 22, 13, 4, "#211f31");
      rect(x + 44, base - 33, 12, 33, level.stone);
      rect(x + 42, base - 38, 16, 5, level.trim);
      rect(x + 47, base - 47, 5, 9, level.trim);
      rect(x + 16, base - 17, 3, 7, "#b45d55");
      rect(x + 48, base - 21, 3, 7, "#c28652");
    }
    for (let i = 0; i < 10; i++) {
      const x = (i * 43 - camera * .7 + 4000) % 370;
      rect(x, 130 + i % 3 * 4, 8, 17, "#211b2a");
      rect(x + 2, 126 + i % 3 * 4, 4, 4, "#211b2a");
    }
  }

  function drawTower() {
    for (let i = -1; i < 7; i++) {
      const x = i * 59 - (camera * .42 % 59);
      rect(x + 4, 63, 9, 87, "#26313c");
      rect(x, 60, 17, 5, "#69747a");
      rect(x + 35, 83, 7, 67, "#202b35");
      rect(x + 31, 80, 15, 4, "#58646b");
      rect(x + 19, 110 + i % 2 * 7, 12, 2, "#b38e58");
      rect(x + 22, 106 + i % 2 * 7, 2, 10, "#b38e58");
    }
    for (let i = 0; i < 8; i++) {
      const x = (i * 51 - camera * .7 + 1000) % 390;
      rect(x, 145, 2, 6, "#937449");
      rect(x - 2, 141, 6, 4, "#c8975a");
      rect(x + 1, 136, 2, 5, "#e7b66d");
    }
  }

  function drawCrypt() {
    for (let i = -1; i < 7; i++) {
      const x = i * 56 - (camera * .34 % 56);
      rect(x + 5, 65, 38, 82, "#211c29");
      rect(x + 9, 70, 30, 75, "#392b39");
      rect(x + 16, 86, 16, 41, "#171723");
      rect(x + 11, 80, 26, 6, "#79534a");
      rect(x + 19, 96, 3, 10, "#bf855b");
      rect(x + 26, 96, 3, 10, "#bf855b");
      rect(x + 13, 133, 22, 7, "#967453");
    }
  }

  function drawMarsh() {
    for (let i = 0; i < 13; i++) {
      const x = (i * 37 - camera * .28 + 700) % 360;
      rect(x, 112 + i % 3 * 5, 2, 38, "#354c43");
      rect(x - 5, 112 + i % 4 * 3, 7, 3, "#71865d");
      rect(x + 1, 124 + i % 3 * 4, 8, 2, "#71865d");
      if (i % 3 === 0) rect(x - 2, 108, 5, 4, "#d0bd75");
    }
    for (let i = 0; i < 4; i++) {
      const x = i * 93 - camera * .18 % 93;
      rect(x + 12, 72, 4, 75, "#1a292b");
      rect(x + 4, 82, 20, 7, "#223533");
      rect(x, 90, 29, 5, "#223533");
    }
  }

  function drawChapel() {
    for (let i = -1; i < 7; i++) {
      const x = i * 61 - camera * .38 % 61;
      rect(x + 9, 51, 35, 91, "#2a2433");
      rect(x + 14, 58, 25, 77, "#a35c55");
      rect(x + 18, 63, 17, 66, i % 2 ? "#52647b" : "#755064");
      rect(x + 22, 68, 3, 55, "#d2ae6c");
      rect(x + 28, 68, 3, 55, "#d2ae6c");
      rect(x + 16, 82, 21, 3, "#e8d2a4");
      rect(x + 24, 76, 3, 15, "#e8d2a4");
      rect(x + 3, 137, 48, 5, "#8d6a53");
    }
  }

  function drawRidge() {
    for (let i = -1; i < 8; i++) {
      const x = i * 48 - camera * .5 % 48;
      rect(x + 6, 90, 9, 61, "#252b34");
      rect(x + 2, 86, 17, 5, "#5e6566");
      rect(x + 27, 119, 11, 32, "#252b34");
      rect(x + 23, 115, 19, 5, "#5e6566");
      rect(x + 16, 141, 13, 3, "#ad8757");
    }
    for (let i = 0; i < 5; i++) {
      const x = (i * 79 - camera * .13 + 400) % 350;
      rect(x, 50 + i % 3 * 11, 8, 2, "#9aa9ad");
      rect(x + 2, 45 + i % 3 * 11, 4, 5, "#9aa9ad");
    }
  }

  function drawFloor() {
    rect(0, FLOOR, W, H - FLOOR, level.floor);
    rect(0, FLOOR, W, 3, level.trim);
    for (let x = -(camera % 32); x < W; x += 32) {
      rect(x, FLOOR + 4, 1, 25, "#120f19");
      rect(x + 1, FLOOR + 15, 31, 1, "#473541");
      rect(x + 5, FLOOR + 5, 2, 2, level.glow);
    }
  }

  function drawPlatforms() {
    for (const platform of level.platforms) {
      const x = Math.floor(platform.x - camera);
      if (x + platform.w < 0 || x > W) continue;
      rect(x, platform.y, platform.w, 5, level.trim);
      rect(x + 2, platform.y + 5, platform.w - 4, 4, level.stone);
      for (let tile = 8; tile < platform.w - 4; tile += 12) rect(x + tile, platform.y + 1, 1, 3, level.glow);
    }
  }

  function drawLadders() {
    for (const ladder of level.ladders || []) {
      const x = Math.floor(ladder.x - camera), top = ladder.y, bottom = ladder.y + ladder.h;
      if (x < -12 || x > W + 12) continue;
      rect(x - 5, top, 2, ladder.h, "#b18b5c");
      rect(x + 4, top, 2, ladder.h, "#b18b5c");
      for (let y = top + 5; y < bottom; y += 9) rect(x - 4, y, 9, 2, "#d5b274");
    }
  }

  function drawHazards() {
    for (const hazard of level.hazards) {
      const x = Math.floor(hazard.x - camera);
      if (x + hazard.w < 0 || x > W) continue;
      for (let spike = 0; spike < hazard.w; spike += 8) {
        rect(x + spike, FLOOR - 5, 4, 5, "#4c273b");
        rect(x + spike + 2, FLOOR - 8, 3, 3, "#be5e61");
        rect(x + spike + 3, FLOOR - 10, 1, 2, "#e29c70");
      }
    }
  }

  function drawUpgrade() {
    if (!upgrade) return;
    const x = Math.floor(upgrade.x - camera);
    if (x < -12 || x > W + 12) return;
    const bob = Math.sin(frame * .12) * 2;
    rect(x - 6, upgrade.y - 7 + bob, 12, 12, "#633b59");
    rect(x - 4, upgrade.y - 9 + bob, 8, 16, "#d5a866");
    rect(x - 2, upgrade.y - 11 + bob, 4, 20, "#fff0bc");
    rect(x - 8, upgrade.y - 3 + bob, 16, 4, "#e5bd70");
    rect(x - 3, upgrade.y - 6 + bob, 6, 10, "#8c3f64");
  }

  function drawGate() {
    const x = Math.floor(level.length - camera - 57);
    const top = level.verticalExit ? 25 : 71;
    const base = level.verticalExit ? 84 : FLOOR;
    rect(x, top + 5, 43, base - top, "#1a1828");
    rect(x - 4, top, 51, 7, level.trim);
    rect(x + 4, top + 11, 35, base - top - 11, level.stone);
    rect(x + 9, top + 23, 25, base - top - 23, "#191827");
    rect(x + 12, top + 26, 19, base - top - 26, boss?.alive ? "#3a2a35" : "#695235");
    for (let i = 0; i < 3; i++) rect(x + 14 + i * 8, top + 30, 3, base - top - 30, level.glow);
    rect(x + 7, top + 17, 3, 3, "#e5c27e"); rect(x + 36, top + 17, 3, 3, "#e5c27e");
    if (Math.floor(frame / 9) % 2 === 0) rect(x + 19, top + 43, 5, 10, "#f5d894");
  }

  function drawBat(enemy) {
    const x = Math.floor(enemy.x - camera), y = Math.floor(enemy.y);
    const flap = Math.floor(frame / 7 + enemy.phase) % 2, wing = flap ? 5 : 3;
    rect(x - wing, y + 2, wing, 2, "#171522"); rect(x - wing, y, 2, 2, "#171522");
    rect(x + 5, y + 2, wing, 2, "#171522"); rect(x + wing + 3, y, 2, 2, "#171522");
    rect(x, y + 1, 8, 5, "#302136"); rect(x + 2, y, 4, 6, "#45263a");
    rect(x + 2, y + 2, 1, 1, "#e78a69"); rect(x + 5, y + 2, 1, 1, "#e78a69");
  }

  function drawSkeleton(enemy) {
    const x = Math.floor(enemy.x - camera), y = Math.floor(enemy.y);
    const step = Math.floor(frame / 7 + enemy.phase) % 2;
    rect(x + 2, y, 6, 4, "#d9ccb0"); rect(x + 3, y + 1, 1, 1, "#392332");
    rect(x + 6, y + 1, 1, 1, "#392332"); rect(x + 3, y + 4, 5, 7, "#c2b495");
    rect(x + 2, y + 6, 7, 2, "#eee0bf"); rect(x + 4, y + 11, 2, 5, "#d3c4a4");
    rect(x + (step ? 1 : 3), y + 15, 3, 4, "#e2d4b8");
    rect(x + (step ? 6 : 5), y + 15, 3, 4, "#e2d4b8");
    rect(x - 1, y + 7, 3, 2, "#d9ccb0"); rect(x + 9, y + 5, 2, 9, "#927c62");
    rect(x + 10, y + 4, 2, 2, "#d7c18e");
  }

  function drawGhost(enemy) {
    const x = Math.floor(enemy.x - camera), y = Math.floor(enemy.y + Math.sin(frame * .08 + enemy.phase) * 3);
    rect(x + 2, y, 8, 3, "#d1c5dc"); rect(x, y + 3, 12, 9, "#8d7a9c");
    rect(x + 2, y + 12, 3, 3, "#8d7a9c"); rect(x + 7, y + 12, 3, 3, "#8d7a9c");
    rect(x + 3, y + 4, 2, 2, "#281f36"); rect(x + 8, y + 4, 2, 2, "#281f36");
    rect(x + 4, y + 9, 4, 1, "#e8cfaa");
  }

  function drawEnemies() {
    for (const enemy of enemies) {
      if (!enemy.alive || enemy.x - camera < -18 || enemy.x - camera > W + 18) continue;
      if (enemy.hit > 0 && frame % 4 < 2) continue;
      if (enemy.type === "bat") drawBat(enemy);
      else if (enemy.type === "bone") drawSkeleton(enemy);
      else drawGhost(enemy);
    }
  }

  function drawBoss() {
    if (!boss?.alive) return;
    const x = Math.floor(boss.x - camera), y = Math.floor(boss.y);
    if (x < -40 || x > W + 40) return;
    const glow = boss.type === "iron" ? "#d29b62" : boss.type === "briar" ? "#9db478" : "#c8b7e5";
    if (boss.type === "iron") {
      rect(x + 5, y, 22, 7, "#b49a7b"); rect(x + 2, y + 7, 28, 17, "#675767");
      rect(x, y + 10, 7, 13, "#8d725d"); rect(x + 25, y + 10, 7, 13, "#8d725d");
      rect(x + 6, y + 24, 8, 7, "#453b4b"); rect(x + 19, y + 24, 8, 7, "#453b4b");
      rect(x + 9, y + 9, 4, 3, glow); rect(x + 20, y + 9, 4, 3, glow);
      rect(x + 11, y + 15, 8, 2, "#292331");
    } else if (boss.type === "briar") {
      rect(x + 8, y + 2, 18, 8, "#d0bd93"); rect(x + 4, y + 10, 27, 16, "#65415a");
      rect(x, y + 5, 9, 3, "#667a54"); rect(x - 2, y + 1, 4, 7, "#667a54");
      rect(x + 28, y + 5, 9, 3, "#667a54"); rect(x + 34, y + 1, 4, 7, "#667a54");
      rect(x + 7, y + 24, 7, 7, "#49344a"); rect(x + 22, y + 24, 7, 7, "#49344a");
      rect(x + 12, y + 5, 3, 3, glow); rect(x + 21, y + 5, 3, 3, glow);
      rect(x + 15, y + 16, 5, 2, "#251d2b");
    } else {
      const flap = Math.floor(frame / 8) % 2;
      rect(x - (flap ? 9 : 5), y + 9, 12, 4, "#76688c");
      rect(x + 28, y + 9, 12, 4, "#76688c");
      rect(x + 8, y + 1, 19, 9, "#d4c9e6"); rect(x + 4, y + 10, 27, 18, "#68587f");
      rect(x + 9, y + 27, 6, 6, "#514568"); rect(x + 22, y + 27, 6, 6, "#514568");
      rect(x + 12, y + 4, 4, 3, glow); rect(x + 21, y + 4, 4, 3, glow);
      rect(x + 14, y + 15, 9, 2, "#271e37");
    }
  }

  function drawProjectiles() {
    for (const shot of projectiles) {
      const x = Math.floor(shot.x - camera), y = Math.floor(shot.y);
      rect(x, y, 5, 5, shot.color);
      rect(x + 1, y + 1, 2, 2, "#fff0bc");
    }
  }

  function drawPlayer() {
    const x = Math.floor(player.x - camera), y = Math.floor(player.y);
    if (player.invuln > 0 && frame % 6 < 3) return;
    const moving = Math.abs(player.vx) > .3 || player.climbing;
    const stride = player.grounded && moving ? Math.floor(frame / 4) % 4 : 0;
    const capeWave = Math.floor(frame / 5) % 3;
    const bodyBob = moving && player.grounded ? (stride % 2 ? -1 : 0) : 0;
    const by = y + bodyBob;
    const capeTail = player.facing > 0 ? x - 2 - capeWave : x + 9 + capeWave;
    const legLift = [0, 2, 1, 2][stride];

    // Long split cape and flowing hair give the hunter a distinct gothic silhouette.
    rect(capeTail, by + 7, 4, 8 + capeWave, "#7b2948");
    rect(capeTail + (player.facing > 0 ? 1 : 1), by + 14 + capeWave, 5, 3, "#a44755");
    rect(x + 2, by + 6, 7, 11, "#d0c3ad");
    rect(x + 3, by + 8, 5, 9, "#29364f");
    rect(x + 2, by + 4, 8, 3, "#ddd5c5");
    rect(x + 3, by + 1, 6, 4, "#27212d");
    rect(x + 1, by + 3, 3, 9, "#302437");
    rect(x + 8, by + 4, 3, 7, "#302437");
    rect(x + (player.facing > 0 ? 7 : 2), by + 6, 2, 1, "#d5ae8a");

    if (player.climbing) {
      rect(x + (stride % 2 ? 0 : 7), by + 5, 3, 5, "#d0c3ad");
      rect(x + (stride % 2 ? 7 : 0), by + 10, 3, 5, "#d0c3ad");
      rect(x + (stride % 2 ? 1 : 6), by + 15, 3, 4, "#24202c");
      rect(x + (stride % 2 ? 6 : 1), by + 15, 3, 4, "#24202c");
    } else if (!player.grounded) {
      rect(x + 1, by + 16, 4, 2, "#1c1c29");
      rect(x + 6, by + 16, 4, 2, "#1c1c29");
      rect(capeTail + (player.facing > 0 ? 1 : 0), by + 12, 5, 5, "#a44755");
    } else {
      rect(x + (stride === 1 ? 0 : stride === 3 ? 2 : 1), by + 16 - legLift, 4, 3, "#24202c");
      rect(x + (stride === 1 ? 6 : stride === 3 ? 4 : 5), by + 16 - (2 - legLift), 4, 3, "#24202c");
      rect(x + (stride === 1 ? 1 : 3), by + 18 - legLift, 3, 1, "#aa835b");
      rect(x + (stride === 3 ? 5 : 7), by + 18 - (2 - legLift), 3, 1, "#aa835b");
    }

    if (player.attack > 0) {
      const progress = 1 - player.attack / 13;
      const reach = 19 + player.whipLevel * 9;
      const originX = player.facing > 0 ? x + 9 : x + 1;
      const originY = by + 8;
      const sweep = (progress - .5) * 1.8;
      const direction = player.facing;
      let prevX = originX, prevY = originY;
      for (let i = 1; i <= 9; i++) {
        const t = i / 9;
        const whipX = originX + direction * reach * t * Math.cos(sweep);
        const whipY = originY + Math.sin(sweep + t * 1.5) * (4 + t * 8) + t * 2;
        rect(whipX - 1, whipY - 1, i === 9 ? 3 : 2, 2, i > 6 ? "#fff0bc" : "#dfbb75");
        rect((prevX + whipX) / 2, (prevY + whipY) / 2, 2, 2, "#bd7b68");
        prevX = whipX;
        prevY = whipY;
      }
      if (player.whipLevel > 1 && player.attack > 6) {
        rect(prevX - 3, prevY - 3, 2, 2, "#fff0bc");
        rect(prevX + 2, prevY + 1, 2, 2, "#dfbb75");
      }
    }
  }

  function drawHud() {
    rect(0, 0, W, 12, "#0b0b17");
    for (let i = 0; i < player.maxHp; i++) {
      const color = i < player.hp ? "#c64d58" : "#44313c";
      rect(7 + i * 9, 3, 6, 6, color);
      rect(8 + i * 9, 4, 4, 2, i < player.hp ? "#f08070" : "#44313c");
    }
    for (let i = 0; i < levels.length; i++) {
      rect(246 + i * 9, 4, 5, 5, i === levelIndex ? "#e5c27e" : "#484050");
    }
    for (let i = 0; i < 4; i++) {
      rect(202 + i * 7, 4, 4, 4, i < player.whipLevel ? "#e5bd70" : "#493947");
      if (i < player.whipLevel) rect(203 + i * 7, 5, 2, 2, "#fff0bc");
    }
    if (boss?.active && boss.alive) {
      rect(99, 4, 112, 5, "#3a2634");
      rect(100, 5, Math.max(0, 110 * boss.hp / boss.maxHp), 3, "#bd5960");
    }
  }

  function damagePlayer() {
    if (player.invuln > 0) return;
    player.hp--;
    player.invuln = 76;
    player.vy = -2.4;
    shake = 8;
    addParticles(player.x + 5, player.y + 9, "#ed786b", 9);
    tone(76, .2, "sawtooth", .04);
    if (player.hp <= 0) gameOver = true;
  }

  function updateBoss() {
    if (!boss?.alive) return;
    if (!boss.active && player.x > boss.x - 210) boss.active = true;
    if (!boss.active) return;

    boss.phase++;
    boss.y = FLOOR - (boss.type === "astral" ? 39 : 32);
    boss.x = boss.home + Math.sin(frame * .019) * (boss.type === "iron" ? 13 : 7);
    if (boss.type === "briar" && boss.phase % 150 > 112) boss.x += Math.sin(boss.phase * .2) * 24;
    if (boss.hitCooldown > 0) boss.hitCooldown--;
    if (boss.cooldown > 0) boss.cooldown--;

    if (boss.cooldown === 0 && Math.abs(player.x - boss.x) < 290) {
      const direction = player.x < boss.x ? -1 : 1;
      const color = boss.type === "briar" ? "#a5c275" : boss.type === "iron" ? "#ec9a63" : "#c8b7e5";
      projectiles.push({ x: boss.x + 14, y: boss.y + 15, vx: direction * (boss.type === "astral" ? 2.2 : 1.7), vy: (player.y - boss.y) * .008, color });
      if (boss.type === "astral" && boss.hp < boss.maxHp / 2) {
        projectiles.push({ x: boss.x + 14, y: boss.y + 4, vx: direction * 2, vy: -.55, color });
      }
      boss.cooldown = boss.type === "astral" ? 58 : boss.type === "briar" ? 74 : 88;
      tone(boss.type === "iron" ? 92 : 260, .13, "triangle", .018);
    }

    const dx = Math.abs(player.x + player.w / 2 - (boss.x + 16));
    const dy = Math.abs(player.y + player.h / 2 - (boss.y + 16));
    if (whipHits(boss.x + 16, boss.y + 16) && boss.hitCooldown === 0) {
      boss.hp--;
      boss.hitCooldown = 20;
      boss.x += player.facing * 3;
      addParticles(boss.x + 15, boss.y + 11, boss.type === "briar" ? "#c1d58d" : "#e4c27e", 7);
      tone(185, .08, "square", .025);
      if (boss.hp <= 0) {
        boss.alive = false;
        addParticles(boss.x + 15, boss.y + 15, "#f1d28c", 26);
        tone(392, .16, "triangle", .04);
      }
    } else if (dx < 24 && dy < 25 && player.invuln === 0) {
      damagePlayer();
    }
  }

  function update() {
    if (!gameOver && !won) {
      if (frame >= lightningAt) strikeLightning();
      const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("left");
      const right = keys.has("ArrowRight") || keys.has("d") || keys.has("right");
      const up = keys.has("ArrowUp") || keys.has("w") || keys.has("up");
      const down = keys.has("ArrowDown") || keys.has("s") || keys.has("down");
      const ladder = (level.ladders || []).find(item =>
        Math.abs(player.x + player.w / 2 - item.x) < 10 &&
        player.y + player.h > item.y && player.y < item.y + item.h
      );
      player.climbing = Boolean(ladder && (up || down));
      player.vx = (right ? 1.55 : 0) - (left ? 1.55 : 0);
      if (player.vx) player.facing = Math.sign(player.vx);

      if ((keys.has(" ") || keys.has("jump")) && player.grounded) {
        player.vy = -4.6;
        player.grounded = false;
        tone(165, .09, "square", .022);
      }
      if (ladder && (up || down)) {
        player.x += (ladder.x - player.x - player.w / 2) * .3;
        player.y += down ? 1.35 : -1.35;
        player.y = Math.max(ladder.y, Math.min(FLOOR - player.h, player.y));
        player.vy = 0;
        player.grounded = false;
      } else {
        player.vy += .19;
        const previousBottom = player.y + player.h;
        player.y += player.vy;
        player.grounded = false;
        if (player.vy >= 0) {
          for (const platform of level.platforms) {
            const overlaps = player.x + player.w > platform.x && player.x < platform.x + platform.w;
            if (overlaps && previousBottom <= platform.y && player.y + player.h >= platform.y) {
              player.y = platform.y - player.h;
              player.vy = 0;
              player.grounded = true;
              player.climbing = false;
              break;
            }
          }
        }
        if (player.y + player.h >= FLOOR) {
          player.y = FLOOR - player.h;
          player.vy = 0;
          player.grounded = true;
        }
      }

      if ((keys.has("z") || keys.has("attack")) && player.cooldown <= 0) {
        player.attack = 13;
        player.cooldown = 21;
        tone(320, .07, "sawtooth", .022);
      }
      player.x = Math.max(0, Math.min(level.length - 35, player.x + player.vx));
      if (player.attack > 0) player.attack--;
      if (player.cooldown > 0) player.cooldown--;
      if (player.invuln > 0) player.invuln--;

      if (upgrade && Math.abs(player.x + player.w / 2 - upgrade.x) < 13 &&
          Math.abs(player.y + player.h / 2 - upgrade.y) < 20) {
        collectedUpgrades.add(upgrade.level);
        player.whipLevel = Math.min(4, player.whipLevel + 1);
        addParticles(upgrade.x, upgrade.y, "#fff0bc", 18);
        tone(523, .12, "triangle", .035);
        tone(784, .18, "square", .025, audio ? audio.currentTime + .12 : null);
        upgrade = null;
      }

      for (const hazard of level.hazards) {
        if (player.x + player.w > hazard.x && player.x < hazard.x + hazard.w && player.y + player.h > FLOOR - 8) {
          damagePlayer();
          break;
        }
      }

      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        enemy.x = enemy.home + Math.sin(frame * .025 + enemy.phase) * (enemy.type === "bone" ? 9 : 20);
        enemy.y = enemy.type === "bone" ? FLOOR - 20 : 97 + Math.sin(frame * .07 + enemy.phase) * 19;
        const dx = Math.abs(player.x + 5 - enemy.x);
        const dy = Math.abs(player.y + 9 - enemy.y);
        const attacking = whipHits(enemy.x + 5, enemy.y + 6);
        if (attacking) {
          enemy.alive = false;
          addParticles(enemy.x, enemy.y + 6, enemy.type === "wisp" ? "#d4c2e8" : "#e2b96f", 11);
          tone(115, .12, "triangle", .025);
        } else if (dx < (enemy.type === "bone" ? 12 : 13) && dy < 15) {
          damagePlayer();
        }
      }

      updateBoss();
      for (const shot of projectiles) {
        shot.x += shot.vx;
        shot.y += shot.vy;
        if (Math.abs(player.x + 5 - shot.x) < 10 && Math.abs(player.y + 9 - shot.y) < 12) {
          damagePlayer();
          shot.life = 0;
        }
        if (shot.y > FLOOR - 5) shot.life = 0;
        if (shot.life === undefined) shot.life = 1;
      }
      projectiles = projectiles.filter(shot => shot.life > 0 && shot.x > camera - 20 && shot.x < camera + W + 20);

      camera = Math.max(0, Math.min(level.length - W, player.x - W * .28));
      const atExit = player.x > level.length - 70 && (!level.verticalExit || player.y < 64);
      if (atExit && !boss?.alive) {
        if (levelIndex < levels.length - 1) {
          setLevel(levelIndex + 1);
          tone(523, .18, "triangle", .03);
        } else {
          won = true;
          tone(523, .18, "triangle", .03);
          tone(659, .24, "triangle", .025, audio ? audio.currentTime + .14 : null);
          addParticles(player.x + 8, player.y + 8, "#f1d28c", 30);
        }
      }
    }

    for (const particle of particles) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += .08;
      particle.life--;
    }
    particles = particles.filter(p => p.life > 0);
    if (shake > 0) shake *= .82;
  }

  function draw() {
    ctx.save();
    if (shake > .4) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    drawSky();
    if (level.kind === "courtyard") drawCourtyard();
    else if (level.kind === "crypt") drawCrypt();
    else if (level.kind === "marsh") drawMarsh();
    else if (level.kind === "chapel") drawChapel();
    else if (level.kind === "ridge") drawRidge();
    else drawTower();
    drawFloor();
    drawPlatforms();
    drawLadders();
    drawHazards();
    drawLightning();
    drawGate();
    drawUpgrade();
    drawEnemies();
    drawBoss();
    drawProjectiles();
    drawPlayer();
    for (const particle of particles) {
      rect(particle.x - camera, particle.y, particle.size, particle.size, particle.color);
    }
    drawHud();
    if (lightningFlash > 0) {
      ctx.fillStyle = `rgba(224, 230, 255, ${lightningFlash / 16})`;
      ctx.fillRect(0, 0, W, H);
      lightningFlash--;
    }
    if (gameOver || won) {
      rect(139, 73, 42, 34, "#0b0b17");
      rect(142, 76, 36, 28, "#34283b");
      if (gameOver) {
        rect(151, 81, 5, 5, "#d86769"); rect(164, 81, 5, 5, "#d86769");
        rect(153, 94, 14, 2, "#cdb88e"); rect(156, 98, 8, 2, "#cdb88e");
      } else {
        rect(157, 80, 5, 5, "#f5d894"); rect(151, 87, 17, 3, "#e5bd70");
        rect(154, 91, 11, 3, "#d6a865"); rect(157, 95, 5, 5, "#f5d894");
      }
    }
    ctx.restore();
  }

  function restart() {
    player.hp = player.maxHp;
    player.whipLevel = 1;
    player.climbing = false;
    collectedUpgrades.clear();
    gameOver = false;
    won = false;
    frame = 0;
    shake = 0;
    setLevel(0);
  }

  function keyDown(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(key)) event.preventDefault();
    if (key === "Enter" && (gameOver || won)) restart();
    keys.add(key);
  }

  function keyUp(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  }

  document.querySelectorAll("[data-key]").forEach(button => {
    const key = button.dataset.key;
    const release = event => {
      keys.delete(key);
      button.classList.remove("is-pressed");
      if (event && button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
    };
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      keys.add(key);
      button.classList.add("is-pressed");
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", event => event.preventDefault());
  });

  soundButton.addEventListener("click", toggleSound);
  restartButton.addEventListener("click", restart);
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", () => keys.clear());
  makeEnemies();

  function loop() {
    frame++;
    update();
    draw();
    requestAnimationFrame(loop);
  }
  loop();
})();
