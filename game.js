(() => {
  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const soundButton = document.querySelector("#soundButton");
  const restartButton = document.querySelector("#restartButton");
  const W = canvas.width, H = canvas.height, FLOOR = 151;
  const keys = new Set();
  const levels = [
    { name: "Лунный двор", length: 1020, sky: ["#11152c", "#30213a", "#171525"], stone: "#282333", trim: "#4a3441", floor: "#27212d", glow: "#c5a36d", kind: "courtyard" },
    { name: "Кровавая библиотека", length: 1120, sky: ["#180f22", "#49263b", "#251927"], stone: "#302335", trim: "#805044", floor: "#31212c", glow: "#d68b69", kind: "library" },
    { name: "Часовая башня", length: 1240, sky: ["#111a2b", "#253b4b", "#161c2b"], stone: "#26303a", trim: "#647075", floor: "#222833", glow: "#dbbb79", kind: "tower" }
  ];

  let levelIndex = 0, level = levels[0], frame = 0, camera = 0;
  let audio = null, master = null, musicTimer = null, musicStep = 0, soundOn = false;
  let lightningAt = 190, lightningFlash = 0, shake = 0, stageBanner = 150;
  let gameOver = false, won = false;
  const player = { x: 28, y: FLOOR - 20, w: 10, h: 20, vx: 0, vy: 0, hp: 5, maxHp: 5, facing: 1, attack: 0, cooldown: 0, invuln: 0, grounded: true };
  let enemies = [], particles = [];

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function text(value, x, y, color = "#f4e4c4", size = 8, align = "left") {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
    ctx.textAlign = "left";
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
    const scales = [
      [146.83, 174.61, 196, 220, 261.63, 220, 196, 174.61],
      [130.81, 155.56, 174.61, 207.65, 233.08, 207.65, 174.61, 155.56],
      [110, 130.81, 146.83, 174.61, 196, 174.61, 146.83, 130.81]
    ];
    const melody = scales[levelIndex];
    const notes = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 3, 2, 1];
    const note = melody[notes[musicStep % notes.length]];
    if (musicStep % 2 === 0) tone(note * 2, .22, "triangle", .016, now);
    if (musicStep % 4 === 0) tone(melody[0] / 2, .38, "sine", .025, now);
    if (musicStep % 8 === 4) tone(melody[2] / 2, .3, "triangle", .014, now);
    musicStep++;
  }

  function startAudio() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain();
      master.gain.value = .7;
      master.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
    if (musicTimer === null) musicTimer = window.setInterval(musicTick, 265);
    musicTick();
  }

  function toggleSound() {
    soundOn = !soundOn;
    soundButton.textContent = soundOn ? "♫ ЗВУК: ВКЛ" : "♫ ЗВУК: ВЫКЛ";
    soundButton.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) startAudio();
    else if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function makeEnemies() {
    const count = levelIndex === 2 ? 7 : 6;
    enemies = Array.from({ length: count }, (_, i) => ({
      x: 155 + i * (level.length - 270) / (count - 1),
      home: 155 + i * (level.length - 270) / (count - 1),
      y: levelIndex === 0 ? 105 : 112,
      phase: i * 1.7,
      type: levelIndex === 0 ? "bat" : levelIndex === 1 ? (i % 2 ? "ghost" : "skeleton") : (i % 2 ? "bat" : "skeleton"),
      alive: true,
      hit: 0
    }));
  }

  function setLevel(index) {
    levelIndex = index;
    level = levels[index];
    player.x = 28;
    player.y = FLOOR - player.h;
    player.vx = 0;
    player.vy = 0;
    player.attack = 0;
    player.cooldown = 0;
    camera = 0;
    stageBanner = 145;
    lightningAt = frame + 150 + Math.random() * 180;
    particles = [];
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
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, level.sky[0]);
    sky.addColorStop(.66, level.sky[1]);
    sky.addColorStop(1, level.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 38; i++) {
      const x = (i * 67 + 13) % W, y = (i * 37 + 8) % 76;
      rect(x, y, 1, 1, (frame + i * 7) % 44 < 5 ? "#a5a1b5" : "#55546b");
    }

    if (levelIndex === 0) {
      const mx = 236 - camera * .08;
      rect(mx, 20, 25, 25, "#c8bd9b"); rect(mx + 5, 16, 15, 5, "#c8bd9b");
      rect(mx - 4, 25, 5, 15, "#c8bd9b"); rect(mx + 5, 25, 15, 15, "#e5d7b6");
      rect(mx, 20, 5, 5, level.sky[0]);
      for (let i = 0; i < 4; i++) {
        const x = ((i * 103 + frame * (i % 2 ? .11 : -.07)) % 390 + 390) % 390 - 35;
        rect(x, 31 + i % 3 * 13, 30, 3, "#41405a");
        rect(x + 7, 28 + i % 3 * 13, 22, 3, "#41405a");
      }
    } else if (levelIndex === 1) {
      for (let i = 0; i < 4; i++) {
        const x = i * 92 - camera * .13 % 92 + 12;
        rect(x, 26, 28, 72, "#2a1c31");
        rect(x + 4, 31, 20, 62, i % 2 ? "#8f4754" : "#4d536e");
        rect(x + 8, 36, 12, 52, "#d5b578");
        rect(x + 11, 40, 6, 46, i % 2 ? "#623348" : "#40455e");
        rect(x + 12, 48, 4, 6, "#e8d2a4");
        rect(x - 3, 23, 34, 3, "#906050");
      }
    } else {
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
    }

    if (frame > lightningAt && frame < lightningAt + 5) {
      rect(0, 0, W, H, "#dce4ed");
      if (frame === lightningAt + 1) {
        tone(58, .34, "sawtooth", .018);
        lightningFlash = 12;
        lightningAt += 260 + Math.random() * 260;
      }
    }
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

  function drawLibrary() {
    for (let i = -1; i < 7; i++) {
      const x = i * 56 - (camera * .48 % 56);
      rect(x + 2, 73, 45, 70, "#231b29");
      rect(x + 5, 76, 39, 3, "#906050");
      for (let j = 0; j < 5; j++) {
        const bx = x + 7 + j * 7;
        rect(bx, 84, 5, 15 + (j % 2) * 4, ["#9a4a50", "#d0a15e", "#4f6577", "#71364c"][j % 4]);
        rect(bx, 103, 5, 17 + (j % 3) * 3, ["#b26748", "#53667a", "#a38a58"][j % 3]);
        rect(bx, 123, 5, 15, ["#594767", "#9d5843", "#586c66"][j % 3]);
      }
      rect(x, 139, 49, 4, "#9a7051");
      rect(x + 20, 49, 5, 24, "#543448");
      rect(x + 14, 44, 17, 5, "#9b5b52");
      rect(x + 18, 39, 9, 5, "#b9855a");
    }
    for (let i = 0; i < 5; i++) {
      const x = (i * 81 - camera * .2 + 500) % 360;
      rect(x, 119, 2, 17, "#c1a070");
      rect(x - 3, 126, 8, 2, "#c1a070");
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

  function drawFloor() {
    rect(0, FLOOR, W, H - FLOOR, level.floor);
    rect(0, FLOOR, W, 3, level.trim);
    for (let x = -(camera % 32); x < W; x += 32) {
      rect(x, FLOOR + 4, 1, 25, "#120f19");
      rect(x + 1, FLOOR + 15, 31, 1, "#473541");
      rect(x + 5, FLOOR + 5, 2, 2, level.glow);
    }
  }

  function drawGate() {
    const x = Math.floor(level.length - camera - 57);
    rect(x, 76, 43, 75, "#1a1828");
    rect(x - 4, 71, 51, 7, level.trim);
    rect(x + 4, 82, 35, 69, level.stone);
    rect(x + 9, 94, 25, 57, "#191827");
    rect(x + 12, 97, 19, 54, levelIndex === 2 ? "#695235" : "#512c3b");
    for (let i = 0; i < 3; i++) rect(x + 14 + i * 8, 102, 3, 49, level.glow);
    rect(x + 7, 88, 3, 3, "#e5c27e"); rect(x + 36, 88, 3, 3, "#e5c27e");
    if (Math.floor(frame / 9) % 2 === 0) rect(x + 19, 119, 5, 10, "#f5d894");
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
      else if (enemy.type === "skeleton") drawSkeleton(enemy);
      else drawGhost(enemy);
    }
  }

  function drawPlayer() {
    const x = Math.floor(player.x - camera), y = Math.floor(player.y);
    if (player.invuln > 0 && frame % 6 < 3) return;
    const stride = player.grounded && Math.abs(player.vx) > .3 ? Math.floor(frame / 5) % 2 : 0;
    rect(x + 2, y + 7, 7, 10, "#8c3047");
    rect(x + (stride ? 0 : 1), y + 16, 4, 3, "#211b27");
    rect(x + (stride ? 5 : 4), y + 16, 4, 3, "#211b27");
    rect(x + 2, y + 6, 7, 10, "#d1c5ad");
    rect(x + 3, y + 9, 5, 8, "#36405b");
    rect(x + (player.facing > 0 ? 6 : 1), y + 4, 4, 4, "#cda77f");
    rect(x + 2, y + 2, 7, 3, "#d8d1c0");
    rect(x + 4, y, 5, 3, "#252230");
    rect(x + 7, y + 6, 2, 1, "#312632");
    if (player.attack > 0) {
      const reach = 20 + (13 - player.attack) * .35;
      const fx = player.facing > 0 ? x + 8 : x - reach;
      rect(fx, y + 8, reach, 1, "#e3c782");
      rect(fx + (player.facing > 0 ? reach - 2 : 0), y + 6, 3, 3, "#fff0bc");
      rect(fx + reach * .55, y + 7, 2, 2, "#fff0bc");
    }
  }

  function drawHud() {
    rect(0, 0, W, 14, "#0b0b17");
    text("ЖИЗНЬ", 7, 9, "#c7b9a2", 7);
    for (let i = 0; i < player.maxHp; i++) {
      const color = i < player.hp ? "#c64d58" : "#44313c";
      rect(42 + i * 9, 4, 6, 6, color);
      rect(43 + i * 9, 5, 4, 2, i < player.hp ? "#f08070" : "#44313c");
    }
    text(`АКТ ${levelIndex + 1}/3`, 160, 9, "#c7b9a2", 7, "center");
    text(level.name.toUpperCase(), 313, 9, "#e0cba6", 7, "right");
  }

  function overlay(title, subtitle, hint = "") {
    rect(38, 55, 244, 68, "#0b0b17");
    rect(40, 57, 240, 64, "#251d30");
    rect(43, 60, 234, 58, "#493247");
    rect(45, 62, 230, 54, "#1b1929");
    text(title, 160, 82, "#f1d7ad", 11, "center");
    text(subtitle, 160, 97, "#c7b9a2", 7, "center");
    if (hint) text(hint, 160, 108, "#d7ad6e", 6, "center");
  }

  function update() {
    if (!gameOver && !won) {
      const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("left");
      const right = keys.has("ArrowRight") || keys.has("d") || keys.has("right");
      player.vx = (right ? 1.55 : 0) - (left ? 1.55 : 0);
      if (player.vx) player.facing = Math.sign(player.vx);

      if ((keys.has(" ") || keys.has("ArrowUp") || keys.has("jump")) && player.grounded) {
        player.vy = -4.5;
        player.grounded = false;
        tone(165, .09, "square", .022);
      }
      if ((keys.has("z") || keys.has("attack")) && player.cooldown <= 0) {
        player.attack = 13;
        player.cooldown = 21;
        tone(320, .07, "sawtooth", .022);
      }

      player.x = Math.max(0, Math.min(level.length - 35, player.x + player.vx));
      player.vy += .19;
      player.y += player.vy;
      if (player.y + player.h >= FLOOR) {
        player.y = FLOOR - player.h;
        player.vy = 0;
        player.grounded = true;
      }
      if (player.attack > 0) player.attack--;
      if (player.cooldown > 0) player.cooldown--;
      if (player.invuln > 0) player.invuln--;

      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        enemy.x = enemy.home + Math.sin(frame * .025 + enemy.phase) * (enemy.type === "skeleton" ? 9 : 20);
        enemy.y = enemy.type === "skeleton" ? FLOOR - 20 : 97 + Math.sin(frame * .07 + enemy.phase) * 19;
        if (enemy.hit > 0) enemy.hit--;
        const dx = Math.abs(player.x + 5 - enemy.x);
        const dy = Math.abs(player.y + 9 - enemy.y);
        const attacking = player.attack > 3 && dx < 25 && dy < 24;
        if (attacking) {
          enemy.alive = false;
          addParticles(enemy.x, enemy.y + 6, enemy.type === "ghost" ? "#d4c2e8" : "#e2b96f", 11);
          tone(115, .12, "triangle", .025);
        } else if (dx < (enemy.type === "skeleton" ? 12 : 13) && dy < 15 && player.invuln === 0) {
          player.hp--;
          player.invuln = 72;
          player.vy = -2.3;
          shake = 7;
          addParticles(player.x + 5, player.y + 9, "#e87866", 8);
          tone(75, .2, "sawtooth", .04);
          if (player.hp <= 0) gameOver = true;
        }
      }

      camera = Math.max(0, Math.min(level.length - W, player.x - 75));
      if (player.x > level.length - 70) {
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
    if (stageBanner > 0) stageBanner--;
  }

  function draw() {
    ctx.save();
    if (shake > .4) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    drawSky();
    if (level.kind === "courtyard") drawCourtyard();
    else if (level.kind === "library") drawLibrary();
    else drawTower();
    drawFloor();
    drawGate();
    drawEnemies();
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
    if (frame > lightningAt - 5 && frame < lightningAt) lightningFlash = 12;

    if (gameOver) overlay("ТЬМА ПОБЕДИЛА", "ОХОТА ОКОНЧЕНА", "ENTER / ↻ — НАЧАТЬ ЗАНОВО");
    else if (won) overlay("ЗАМОК ПАЛ", "ТЫ ПЕРЕЖИЛ ТРИ АКТА", "ENTER / ↻ — ИГРАТЬ СНОВА");
    else if (stageBanner > 0) overlay(`АКТ ${levelIndex + 1}`, level.name.toUpperCase(), "ДОБЕРИСЬ ДО ВОРОТ");
    else if (frame < 180) {
      rect(69, 125, 182, 15, "#10101c");
      text("Ветер шепчет твое имя...", 160, 135, "#c6b8a5", 7, "center");
    }
    ctx.restore();
  }

  function restart() {
    player.hp = player.maxHp;
    gameOver = false;
    won = false;
    frame = 0;
    shake = 0;
    setLevel(0);
  }

  function keyDown(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(key)) event.preventDefault();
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
