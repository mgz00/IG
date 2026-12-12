// Suelo, panel de partida y destellos reutilizables.
let statusTexture, statusPanel, hudTexture, hudPanel, vrHelp;
let lastStatus = "", lastHUD = "";
const flashes = [];
const playerFront = -0.75;
const bossBankEdge = -4.25;

function createArena() {
  scene.add(new THREE.HemisphereLight(0xf2d6ae, 0x554650, 2));
  const stone = new THREE.MeshLambertMaterial({ map: stoneTexture() });
  const rock = new THREE.MeshLambertMaterial({ color: 0x43332e, side: THREE.DoubleSide });
  createBank(-1.65, 8, stone, rock, 0);
  createBank(bossBankEdge, -17, stone, rock, 1);
  const abyss = addPart(scene, new THREE.PlaneGeometry(20, 7),
    new THREE.MeshBasicMaterial({ color: 0x291716 }), 0, -2.8, -3);
  abyss.rotation.x = -Math.PI / 2;
  decorateArena();

  statusTexture = canvasTexture(768, 112);
  statusPanel = addPart(scene, new THREE.PlaneGeometry(3.55, 0.52),
    new THREE.MeshBasicMaterial({ map: statusTexture }), 0, 4.05, -5.15);
}

function stoneTexture() {
  const texture = canvasTexture(128, 128);
  const ctx = paintCanvas(texture, "#342c26");
  const colors = ["#60534a", "#514944", "#584d43", "#64594e"];
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col < 3; col++) {
      ctx.fillStyle = colors[(row + (col + 1) * 3) % 4];
      ctx.fillRect(col * 64 + row % 2 * 32 + 1, row * 32 + 1, 62, 30);
    }
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.52, 0.52);
  return texture;
}

function createBank(edge, end, stone, rock, offset) {
  const shape = new THREE.Shape();
  const border = [-0.12, 0.18, -0.26, 0.14, 0.04, -0.22, 0.12];
  shape.moveTo(-7, -edge - border[offset]);
  for (let i = 1; i <= 14; i++) shape.lineTo(i - 7, -edge - border[(i + offset) % border.length]);
  shape.lineTo(7, -end);
  shape.lineTo(-7, -end);
  shape.closePath();
  // La extrusión genera el suelo y la pared del abismo a partir del mismo borde.
  const bank = new THREE.ExtrudeGeometry(shape, { depth: 2.8, bevelEnabled: false });
  addPart(scene, bank, [stone, rock], 0, -2.8, 0).rotation.x = -Math.PI / 2;
}

function decorateArena() {
  const stone = new THREE.MeshLambertMaterial({ color: 0x46403d });
  const trim = new THREE.MeshLambertMaterial({ color: 0x645446 });
  const ember = new THREE.MeshBasicMaterial({ color: 0xe7a25e });
  const pillar = new THREE.BoxGeometry(0.76, 2.8, 0.9);
  const cap = new THREE.BoxGeometry(0.96, 0.22, 1.04);
  const flame = new THREE.OctahedronGeometry(0.16);
  for (const side of [-1, 1]) {
    for (const z of [-0.8, -7, -12.8]) {
      const x = side * (z === -12.8 ? 2.65 : 5.55);
      addPart(scene, pillar, stone, x, 1.4, z);
      addPart(scene, cap, trim, x, 2.82, z);
      addPart(scene, flame, ember, x, 1.7, z + 0.54).scale.y = 1.65;
    }
  }
  addPart(scene, new THREE.TorusGeometry(2.65, 0.39, 5, 14, Math.PI), stone, 0, 2.85, -12.8);
  const seal = addPart(scene, new THREE.RingGeometry(1.8, 1.87, 30),
    new THREE.MeshBasicMaterial({ color: 0x866044, side: THREE.DoubleSide }), 0, 0.02, -7.2);
  seal.rotation.x = -Math.PI / 2;
}

function updatePanel() {
  const titles = {
    ready: "", playing: "",
    paused: "PAUSA", won: "VICTORIA", lost: "DERROTA"
  };
  let title = titles[game.state];
  if (game.state === "playing") {
    if (boss.attack === "Barrido alto") title = "BARRIDO ALTO · Sal de la fila";
    else if (boss.attack === "Sello") title = "SELLO · Sal del círculo";
    else if (boss.attack) title = boss.attack.toUpperCase() + " · Esquiva";
  }
  statusPanel.visible = !!title && !controlsOpen;
  if (!title || title === lastStatus) return;
  lastStatus = title;
  const ctx = paintCanvas(statusTexture, "#251c18", "#9c7951");
  ctx.textAlign = "center";
  writeText(ctx, title, 384, 72, "bold 46px Georgia", "#e6bb7d");
}

function viewPanel(texture, width, height, x, y, z) {
  const material = new THREE.MeshBasicMaterial({ map: texture, depthTest: false, depthWrite: false, fog: false });
  const panel = addPart(camera, new THREE.PlaneGeometry(width, height), material, x, y, z);
  panel.renderOrder = 20;
  panel.visible = false;
  return panel;
}

function createHUD() {
  hudTexture = canvasTexture(512, 144);
  hudPanel = viewPanel(hudTexture, 0.31, 0.087, -0.22, -0.21, -0.75);
  const help = canvasTexture(768, 492);
  const ctx = paintCanvas(help, "#251c18");
  writeText(ctx, "Controles VR", 44, 69, "bold 48px Georgia", "#f0d7b6");
  ctx.font = "29px Arial";
  document.querySelectorAll("#vrControls p").forEach(function (line, i) {
    ctx.fillText(line.textContent, 44, 137 + i * 58);
  });
  vrHelp = viewPanel(help, 0.73, 0.47, 0, 0, -0.94);
}

function updateHUD() {
  const vr = renderer.xr.isPresenting;
  hudPanel.visible = vr && !controlsOpen;
  vrHelp.visible = vr && controlsOpen;
  const hurt = game.hurtTime > 0;
  const hint = game.reloadAt ? "Recargando…" : game.ammo === 0 && game.state === "playing"
    ? (vr ? "Agarre derecho para recargar" : "R para recargar") : "";
  const key = [game.health, game.ammo, hint, hurt].join("|");
  if (key === lastHUD) return;
  lastHUD = key;
  const ammo = game.ammo + " / " + magazineSize;
  document.getElementById("health").value = game.health;
  document.getElementById("ammo").textContent = ammo;
  document.getElementById("reloadHint").textContent = hint;
  document.body.classList.toggle("hurt", hurt);

  const ctx = paintCanvas(hudTexture, hurt ? "#74291d" : "#251c18", hurt ? "#ff824f" : "#9c7951", 3);
  ctx.textAlign = "left";
  ctx.font = "bold 34px Arial";
  ctx.fillStyle = "#f4e3c9";
  const baseline = hint ? 59 : 85;
  ctx.fillText("Vida", 24, baseline);
  ctx.fillText("Balas " + ammo, 315, baseline);
  ctx.fillStyle = "#452b27";
  ctx.fillRect(112, baseline - 25, 173, 25);
  ctx.fillStyle = "#c48061";
  ctx.fillRect(112, baseline - 25, 173 * game.health / 100, 25);
  if (hint) {
    ctx.textAlign = "center";
    writeText(ctx, hint, 256, 113, "32px Arial", "#ffc287");
  }
}

function createEffects() {
  const geometry = new THREE.OctahedronGeometry(0.1);
  for (let i = 0; i < 10; i++) {
    const material = new THREE.MeshBasicMaterial({ transparent: true });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    scene.add(mesh);
    flashes.push({ mesh: mesh, life: 0 });
  }
}

function flashAt(position, color) {
  const flash = flashes.find(function (item) { return item.life <= 0; }) || flashes[0];
  flash.life = 0.18;
  flash.mesh.position.copy(position);
  flash.mesh.material.color.setHex(color);
  flash.mesh.material.opacity = 1;
  flash.mesh.scale.setScalar(1);
  flash.mesh.visible = true;
}

function updateEffects(delta) {
  for (const flash of flashes) {
    if (flash.life <= 0) continue;
    flash.life -= delta;
    flash.mesh.visible = flash.life > 0;
    flash.mesh.material.opacity = Math.max(0, flash.life / 0.18);
    flash.mesh.scale.setScalar(1 + (0.18 - flash.life) * 9);
  }
}
