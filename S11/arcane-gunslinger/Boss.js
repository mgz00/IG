const boss = { maxHealth: 240, crystals: [], rings: [] };
const bossPhases = [
  { color: 0xb09971, move: 0.85, orbit: 0.72, delay: 2.4, attacks: ["Pulso", "Abanico"] },
  { color: 0xa8684e, move: 1.18, orbit: 1.16, delay: 2.05, attacks: ["Ráfaga", "Abanico", "Barrido alto"] },
  { color: 0xcb4f37, move: 1.55, orbit: 1.6, delay: 1.75, attacks: ["Sello", "Barrido alto", "Ráfaga", "Abanico", "Pulso"] }
];
const barrier = [];
const panelSize = new THREE.Vector3(1.02, 2.9, 0.12);
const sealRadius = 0.96;
const crystalBox = new THREE.Box3(
  new THREE.Vector3(-0.23, -0.23, -0.23),
  new THREE.Vector3(0.23, 0.23, 0.23)
);

function createBoss() {
  boss.model = new THREE.Group();
  scene.add(boss.model);
  boss.coreMaterial = new THREE.MeshLambertMaterial({ color: 0x9b8064, emissive: 0x21100c });
  boss.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.73, 1), boss.coreMaterial);
  boss.model.add(boss.core);
  const bone = new THREE.MeshLambertMaterial({ color: 0xc3aa80 });
  const socket = new THREE.MeshBasicMaterial({ color: 0x281b19 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xf1a066 });
  const socketShape = new THREE.BoxGeometry(0.27, 0.16, 0.045);
  const eyeShape = new THREE.BoxGeometry(0.095, 0.055, 0.04);
  const horn = new THREE.ConeGeometry(0.16, 0.58, 4);
  for (const side of [-1, 1]) {
    addPart(boss.model, socketShape, socket, side * 0.22, 0.14, 0.65).rotation.z = side * 0.2;
    addPart(boss.model, eyeShape, eye, side * 0.22, 0.14, 0.68);
    addPart(boss.model, horn, bone, side * 0.46, 0.72, 0.05).rotation.z = -side * 0.38;
  }
  const tooth = new THREE.BoxGeometry(0.095, 0.19, 0.12);
  for (let i = -2; i <= 2; i++) addPart(boss.model, tooth, bone, i * 0.11, -0.44, 0.53);

  const crystalGeometry = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  boss.crystalMaterial = new THREE.MeshLambertMaterial({ color: 0xfff0a2, emissive: 0x875b19 });
  for (let i = 0; i < 4; i++) {
    const mesh = addPart(boss.model, crystalGeometry, boss.crystalMaterial, 0, 0, 0);
    mesh.rotation.set(0.25, 0.2 * i, Math.PI / 4);
    boss.crystals.push({ mesh: mesh, inverse: new THREE.Matrix4() });
  }

  boss.ringMaterial = new THREE.MeshLambertMaterial({ color: 0xa5815c });
  const geometry = new THREE.TorusGeometry(1.02, 0.035, 5, 28, Math.PI * 1.52);
  for (let i = 0; i < 2; i++) boss.rings.push(addPart(boss.model, geometry, boss.ringMaterial, 0, 0, 0));

  boss.frost = addPart(boss.model,
    new THREE.IcosahedronGeometry(1.67, 1),
    new THREE.MeshBasicMaterial({ color: 0x67bdff, transparent: true, opacity: 0.17, depthWrite: false }), 0, 0, 0);
  const barPosition = new THREE.Group();
  barPosition.position.y = 1.82;
  boss.model.add(barPosition);
  const bar = new THREE.PlaneGeometry(2.2, 0.09);
  barPosition.add(new THREE.Mesh(bar, new THREE.MeshBasicMaterial({ color: 0x442941 })));
  boss.healthBar = addPart(barPosition, bar.clone().translate(1.1, 0, 0),
    new THREE.MeshBasicMaterial({ color: 0xff6994 }), -1.1, 0, 0.01);
  boss.seal = new THREE.Group();
  boss.seal.position.y = 0.041;
  scene.add(boss.seal);
  const ring = addPart(boss.seal, new THREE.RingGeometry(0.79, sealRadius, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc777, side: THREE.DoubleSide }), 0, 0, 0);
  ring.rotation.x = -Math.PI / 2;
  const glow = new THREE.MeshBasicMaterial({
    color: 0xff6d45, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide
  });
  boss.sealBeam = addPart(boss.seal, new THREE.CylinderGeometry(sealRadius, sealRadius, 2.65, 24, 1, true),
    glow, 0, 1.325, 0);
  addPart(boss.seal, new THREE.CylinderGeometry(0.025, 0.076, 2.78, 8),
    new THREE.MeshBasicMaterial({ color: 0xffcb88 }), 0, 1.39, 0);
  createBarrier();
}

function resetBoss() {
  Object.assign(boss, {
    health: boss.maxHealth, phase: 1, path: 0, orbit: 0,
    nextAttack: 2.2, pattern: 0, attack: "", nextBarrier: 0,
    slowUntil: 0, freezeUntil: 0
  });
  boss.seal.visible = false;
  boss.model.visible = true;
  boss.healthBar.scale.x = 1;
  clearBarrier();
  moveBoss();
  colorBoss();
}

function bossIsSlow() { return game.time < boss.slowUntil; }
function bossIsFrozen() { return game.time < boss.freezeUntil; }

function colorBoss() {
  const frozen = bossIsFrozen(), slow = bossIsSlow();
  const color = frozen ? 0x6bbdff : slow ? 0xffdb65 : bossPhases[boss.phase - 1].color;
  boss.coreMaterial.color.setHex(color);
  boss.coreMaterial.emissive.setHex(color).multiplyScalar(boss.attack ? 0.35 : 0.08);
  boss.ringMaterial.color.setHex(color);
  boss.crystalMaterial.color.setHex(frozen ? 0xbbe8ff : slow ? 0xffe287 : 0xfff0a2);
  boss.frost.visible = frozen;
}

function moveBoss() {
  const t = boss.path;
  const x = Math.sin(t * 0.96) * 3.25 + Math.sin(t * 1.92) * 0.35;
  const y = 1.95 + Math.sin(t * 1.36) * 0.70;
  const z = bossBankEdge - 2.85 + Math.sin(t * 0.69) * 1.1;
  boss.model.position.set(x, y, z);
  boss.core.rotation.y = boss.orbit * 0.4;
  for (let i = 0; i < boss.crystals.length; i++) {
    const angle = boss.orbit + i * Math.PI / 2;
    boss.crystals[i].mesh.position.set(
      Math.cos(angle) * 1.34, Math.sin(angle) * 1.18, 0.36 * Math.sin(angle * 2)
    );
  }
  boss.rings[0].rotation.set(boss.orbit * 0.45, 0.55, 0);
  boss.rings[1].rotation.set(0.82, boss.orbit * -0.55, 0);
  boss.model.updateMatrixWorld(true);
  for (const crystal of boss.crystals) crystal.inverse.copy(crystal.mesh.matrixWorld).invert();
}

function updateBoss(delta) {
  const phase = bossPhases[boss.phase - 1];
  if (!bossIsFrozen()) {
    const speed = bossIsSlow() ? 0.35 : 1;
    boss.path += delta * speed * phase.move;
    boss.orbit += delta * speed * phase.orbit;
    moveBoss();
  }
  updateBarrier();
  if (!boss.attack && game.time >= boss.nextAttack - 0.55) {
    boss.attack = phase.attacks[boss.pattern % phase.attacks.length];
    if (boss.attack === "Sello") {
      boss.seal.position.x = THREE.MathUtils.clamp(headPosition.x, -4.5, 4.5);
      boss.seal.position.z = THREE.MathUtils.clamp(headPosition.z, playerFront, 6);
      boss.seal.visible = true;
      boss.nextAttack = game.time + 1.1;
    }
    playSound("warning");
  }
  colorBoss();
  if (boss.seal.visible) {
    const charge = THREE.MathUtils.clamp(1 - (boss.nextAttack - game.time) / 1.1, 0, 1);
    boss.sealBeam.material.opacity = 0.23 + charge * 0.21 + Math.sin(game.time * 22) * 0.05;
  }
  if (game.time >= boss.nextAttack) {
    fireBossAttack(boss.attack);
    boss.attack = "";
    boss.pattern++;
    boss.nextAttack = game.time + phase.delay;
  }
}

function fireBossAttack(attack) {
  const origin = boss.model.position.clone().add(new THREE.Vector3(0, 0, 0.75));
  const aim = headPosition.clone().sub(origin).normalize();
  playSound("enemy");
  if (attack === "Sello") {
    const mark = boss.seal.position;
    boss.seal.visible = false;
    flashAt(mark, 0xffab68);
    if (Math.hypot(headPosition.x - mark.x, headPosition.z - mark.z) < sealRadius) damagePlayer();
    return;
  }
  if (attack === "Barrido alto") {
    // Cinco balas cruzan la zona a la altura de la cabeza. Agacharse deja pasar la fila.
    for (let lane = -2; lane <= 2; lane++) {
      const target = new THREE.Vector3(headPosition.x + lane * 0.85, 1.72, headPosition.z);
      spawnProjectile(origin, target.sub(origin).normalize());
    }
    return;
  }
  const last = attack === "Abanico" ? 2 : attack === "Ráfaga" ? 1 : 0;
  const gap = attack === "Ráfaga" ? 0.075 : 0.14;
  for (let i = -last; i <= last; i++) {
    spawnProjectile(origin, aim.clone().applyAxisAngle(verticalAxis, i * gap));
  }
}

function createBarrier() {
  const solid = new THREE.BoxGeometry(panelSize.x, panelSize.y, panelSize.z);
  const edge = new THREE.BoxGeometry(panelSize.x + 0.02, panelSize.y + 0.02, panelSize.z + 0.02);
  for (let i = -1; i <= 1; i++) {
    const material = new THREE.MeshBasicMaterial({ color: 0xa176a6, transparent: true, opacity: 0.28, depthWrite: false });
    const mesh = addPart(scene, solid, material, 0, 0, 0);
    const frame = addPart(mesh, edge, new THREE.MeshBasicMaterial({ color: 0xb893bf, wireframe: true }), 0, 0, 0);
    barrier.push({ mesh, frame, offset: i * panelSize.x, health: 0, box: new THREE.Box3() });
  }
}

function clearBarrier() {
  for (const panel of barrier) setBarrierHealth(panel, 0);
}

function setBarrierHealth(panel, health) {
  panel.health = health;
  panel.mesh.visible = health > 0;
  if (!health) return;
  panel.mesh.material.color.setHex(health === 1 ? 0xff9f58 : 0xa176a6);
  panel.frame.material.color.setHex(health === 1 ? 0xffcb8b : 0xb893bf);
}

function updateBarrier() {
  if (boss.phase >= 2 && game.time >= boss.nextBarrier) {
    for (const panel of barrier) setBarrierHealth(panel, 2);
    boss.nextBarrier = Infinity;
    setNotice("Barrera levantada. Rompe un panel para abrir paso.");
    playSound("shield");
  }
  for (const panel of barrier) {
    if (!panel.mesh.visible) continue;
    panel.mesh.position.copy(boss.model.position);
    panel.mesh.position.x += panel.offset;
    panel.mesh.position.z += 1.08;
    panel.box.setFromCenterAndSize(panel.mesh.position, panelSize);
  }
}

function damageBarrier(panel) {
  setBarrierHealth(panel, panel.health - 1);
  playSound(panel.health ? "shield" : "break");
  if (barrier.every(function (part) { return !part.mesh.visible; })) boss.nextBarrier = game.time + 11;
}

function damageBoss(weak) {
  const damage = weak ? 15 : 6;
  boss.health = Math.max(0, boss.health - damage);
  playSound(weak ? "weak" : "hit");
  const fraction = boss.health / boss.maxHealth;
  boss.healthBar.scale.x = fraction;
  const nextPhase = fraction > 0.7 ? 1 : fraction > 0.3 ? 2 : 3;
  if (nextPhase !== boss.phase && boss.health > 0) {
    boss.pattern = 0;
    boss.attack = "";
    boss.seal.visible = false;
    boss.nextAttack = game.time + 1.4;
    playSound(nextPhase === 2 ? "phase2" : "phase3");
  }
  boss.phase = nextPhase;
  if (boss.health === 0) {
    boss.model.visible = false;
    endGame("won");
  }
}
