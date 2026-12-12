// Las páginas son texturas CanvasTexture y cada hechizo tiene su propio reloj.
const spells = [
  { name: "Chronos", symbol: "◷", text: ["Ralentiza al jefe", "y sus balas durante 6 s"],
    color: "#ffdb65", ink: "#865a21", cooldown: 12, duration: 6, status: "slowUntil" },
  { name: "Frost", symbol: "❄", text: ["Congela al jefe", "y sus cristales durante 3 s"],
    color: "#83caff", ink: "#28546c", cooldown: 10, duration: 3, status: "freezeUntil" },
  { name: "Nexus", symbol: "◎", text: ["El orbe divide tu bala en tres", "Permanece 8 s"],
    color: "#c89aff", ink: "#643865", cooldown: 14, duration: 8 }
];
let book, bookLeaf, pageTexture, coverTexture, parchment;
let selectedPage = 0, spellArmed = false, pageKey = "";
let buttonsKey = "";
let nexus, nexusPreview, nexusGuide, nexusEnd = 0, nexusRange = 1.5;
const nexusRadius = 0.32;
const nexusRings = [];

function createBook() {
  book = new THREE.Group();
  const leather = new THREE.MeshLambertMaterial({ color: 0x552d27 });
  const pageShape = new THREE.PlaneGeometry(0.215, 0.285);
  const paper = new THREE.MeshBasicMaterial({ color: 0xcbb18a, side: THREE.DoubleSide });
  const brass = new THREE.MeshLambertMaterial({ color: 0xaa844f });
  bookLeaf = new THREE.Group();
  bookLeaf.position.y = 0.034;
  book.add(bookLeaf);
  const cover = new THREE.BoxGeometry(0.23, 0.032, 0.32);
  const stack = new THREE.BoxGeometry(0.218, 0.019, 0.29);
  addPart(book, cover, leather, -0.115, 0, 0);
  addPart(bookLeaf, cover, leather, 0.115, -0.034, 0);
  addPart(book, stack, paper, -0.109, 0.016, 0);
  addPart(bookLeaf, stack, paper, 0.109, -0.018, 0);
  addPart(book, new THREE.BoxGeometry(0.018, 0.025, 0.31), brass, 0, 0.022, 0);
  const corner = new THREE.BoxGeometry(0.035, 0.009, 0.035);
  for (const z of [-0.145, 0.145]) {
    addPart(book, corner, brass, -0.219, 0.021, z);
    addPart(bookLeaf, corner, brass, 0.219, -0.052, z);
  }
  const sigil = canvasTexture(256, 384);
  const ink = paintCanvas(sigil, "#dcc49c", "#9c7047", 14, 2);
  ink.beginPath(); ink.arc(128, 178, 63, 0, Math.PI * 2); ink.stroke();
  ink.textAlign = "center";
  writeText(ink, "✧", 128, 208, "84px Georgia", "#6b4833");
  writeText(ink, "LIBER NEXUS", 128, 285, "20px Georgia", "#6b4833");
  addPart(book, pageShape, new THREE.MeshBasicMaterial({ map: sigil }), -0.109, 0.029, 0).rotation.x = -Math.PI / 2;

  pageTexture = canvasTexture(384, 512);
  parchment = pageTexture.image.getContext("2d").createLinearGradient(0, 0, 384, 512);
  parchment.addColorStop(0, "#e5d0aa");
  parchment.addColorStop(1, "#c8aa79");
  addPart(bookLeaf, pageShape,
    new THREE.MeshBasicMaterial({ map: pageTexture }), 0.109, -0.005, 0).rotation.x = -Math.PI / 2;
  coverTexture = canvasTexture(256, 192);
  const inscription = addPart(bookLeaf, new THREE.PlaneGeometry(0.15, 0.113),
    new THREE.MeshBasicMaterial({ map: coverTexture }), 0.115, -0.051, 0);
  inscription.rotation.x = Math.PI / 2;
  inscription.rotation.z = Math.PI;
  createNexus();
}

function createNexus() {
  nexus = new THREE.Group();
  const shell = new THREE.SphereGeometry(nexusRadius, 16, 10);
  addPart(nexus, shell,
    new THREE.MeshBasicMaterial({ color: 0xa964fe, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0, 0);
  addPart(nexus, new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xe6bcff }), 0, 0, 0);
  const ringShape = new THREE.TorusGeometry(nexusRadius - 0.012, 0.012, 5, 24);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xc388ff });
  for (let i = 0; i < 3; i++) {
    const ring = addPart(nexus, ringShape, ringMaterial, 0, 0, 0);
    ring.rotation.x = i * Math.PI / 3;
    nexusRings.push(ring);
  }
  nexus.visible = false;
  scene.add(nexus);
  nexusPreview = new THREE.Mesh(shell,
    new THREE.MeshBasicMaterial({ color: 0xd5a3f2, wireframe: true, transparent: true, opacity: 0.3 }));
  nexusGuide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xd5a3f2, transparent: true, opacity: 0.5 }));
  nexusGuide.frustumCulled = false;
  nexusGuide.visible = nexusPreview.visible = false;
  scene.add(nexusPreview, nexusGuide);
}

function resetSpells() {
  for (const spell of spells) spell.readyAt = 0;
  nexusEnd = 0;
  nexus.visible = false;
  selectedPage = 0;
  spellArmed = false;
  nexusRange = 1.5;
  bookLeaf.rotation.z = 0;
  pageKey = "";
}

function armSpell() {
  if (game.state !== "playing" || spellArmed) return;
  const spell = spells[selectedPage];
  if (game.time < spell.readyAt) {
    setNotice(spell.name + " se está recargando.");
    return;
  }
  spellArmed = true;
  playSound("page");
  setNotice(selectedPage === 2 ? "Nexus preparado. Apunta para colocar el orbe." : spell.name + " preparado.");
}

function openSpellPage(page) {
  if (game.state !== "playing" || spellArmed) return;
  selectedPage = page;
  playSound("page");
}

function nextSpellPage() {
  openSpellPage((selectedPage + 1) % spells.length);
}

function updatePageButtons(seconds) {
  const key = [spellArmed, selectedPage, ...seconds].join("|");
  if (buttonsKey === key) return;
  buttonsKey = key;
  document.querySelectorAll("[data-page]").forEach(function (button) {
    const index = Number(button.dataset.page);
    button.disabled = spellArmed && index !== selectedPage;
    button.setAttribute("aria-pressed", index === selectedPage);
    button.textContent = (index + 1) + " · " + spells[index].name + (seconds[index] ? " · " + seconds[index] + " s" : "");
  });
  document.getElementById("cast").textContent = spellArmed ? "Lanzar · Espacio" : "Preparar · Espacio";
}

function useSelectedSpell() {
  if (spellArmed) castSpell();
  else armSpell();
}

function aimingNexus() {
  return game.state === "playing" && spellArmed && selectedPage === 2 && game.time >= spells[2].readyAt;
}

function changeNexusRange(amount) {
  nexusRange = THREE.MathUtils.clamp(nexusRange + amount, 0.85, 5);
}

function nexusTarget(aim) {
  let distance = nexusRange;
  if (aim.direction.y < -0.01 && aim.position.y > nexusRadius) {
    distance = Math.min(distance, (aim.position.y - nexusRadius) / -aim.direction.y);
  }
  const position = aim.position.clone().addScaledVector(aim.direction, distance);
  position.y = Math.max(nexusRadius, position.y);
  return position;
}

function updateNexusPreview() {
  const aim = aimingNexus() ? getAim("left") : null;
  nexusPreview.visible = nexusGuide.visible = !!aim;
  if (!aim) return;
  nexusPreview.position.copy(nexusTarget(aim));
  const start = aim.position, end = nexusPreview.position;
  const line = nexusGuide.geometry.attributes.position;
  line.setXYZ(0, start.x, start.y, start.z);
  line.setXYZ(1, end.x, end.y, end.z);
  line.needsUpdate = true;
}

function castSpell() {
  if (game.state !== "playing" || !spellArmed) return;
  const spell = spells[selectedPage];
  const end = game.time + spell.duration;
  let flash = boss.model.position;
  if (spell.status) {
    boss[spell.status] = end;
  } else {
    const aim = getAim("left");
    if (!aim) return;
    nexus.position.copy(nexusTarget(aim));
    nexus.visible = true;
    nexusEnd = end;
    flash = nexus.position;
  }
  flashAt(flash, parseInt(spell.color.slice(1), 16));
  spell.readyAt = game.time + spell.cooldown;
  spellArmed = false;
  playSound(spell.name.toLowerCase());
  setNotice(spell.name + " activado.");
}

function updateSpells(delta) {
  if (!nexus.visible) return;
  nexus.visible = game.time < nexusEnd;
  for (let i = 0; i < nexusRings.length; i++) {
    nexusRings[i].rotation.y += delta * (i + 1);
  }
}

function updateBook(delta) {
  const seconds = spells.map(spell => Math.max(0, Math.ceil(spell.readyAt - game.time)));
  updatePageButtons(seconds);
  updateNexusPreview();
  const angle = spellArmed ? Math.PI : 0;
  bookLeaf.rotation.z += THREE.MathUtils.clamp(angle - bookLeaf.rotation.z, -delta * 15, delta * 15);
  const spell = spells[selectedPage];
  const left = seconds[selectedPage];
  const key = spell.name + left;
  if (key === pageKey) return;
  pageKey = key;
  const cover = paintCanvas(coverTexture, "#39201b", "#a78451");
  cover.textAlign = "center";
  const cooldown = left + " s";
  writeText(cover, spell.symbol, 128, 75, "60px Georgia", spell.color);
  writeText(cover, spell.name, 128, 121, "bold 30px Georgia", spell.color);
  writeText(cover, left ? cooldown : "Preparado", 128, 157, "22px Georgia", spell.color);
  const ctx = paintCanvas(pageTexture, parchment, "#795638", 12, 3);
  ctx.textAlign = "center";
  writeText(ctx, spell.symbol, 192, 150, "108px Georgia", spell.ink);
  writeText(ctx, spell.name, 192, 226, "bold 51px Georgia", spell.ink);
  spell.text.forEach((line, i) => writeText(ctx, line, 192, 291 + i * 37, "25px Georgia", "#382a22"));
  writeText(ctx, left ? cooldown : "Disponible", 192, 410, "bold 32px Georgia", left ? "#834028" : "#31503d");
}
