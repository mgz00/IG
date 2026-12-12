// Punto de entrada. La simulación y el renderizado comparten el mismo reloj.
let scene, camera, renderer;
let previousTime;
const game = {};

initConfiguration();
initScene();
initPlayer();
setGameState("ready");
renderer.setAnimationLoop(render);

function initConfiguration() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a2020);
  scene.fog = new THREE.Fog(0x2a2020, 9, 24);
  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.05, 40);
  camera.rotation.order = "YXZ";
  renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local-floor");
  document.getElementById("view").appendChild(renderer.domElement);
  window.addEventListener("resize", function () {
    if (renderer.xr.isPresenting) return;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

function initScene() {
  createArena();
  createBoss();
  createEffects();
  createProjectiles();
  createHUD();
}

function setGameState(state) {
  clearProjectiles();
  resetBoss();
  resetSpells();
  resetPlayer();
  Object.assign(game, {
    state: state, time: 0, health: 100, hurtTime: 0,
    ammo: magazineSize, reloadAt: 0, emptyClick: false
  });
  document.getElementById("restart").textContent = state === "ready" ? "Jugar" : "Reiniciar";
  setNotice(state === "ready" ? "Pulsa Jugar o entra en VR." : "Apunta a los cristales para hacer más daño.");
  updatePanel();
}

function endGame(state) {
  game.state = state;
  game.reloadAt = 0;
  clearProjectiles();
  nexus.visible = false;
  boss.seal.visible = false;
  clearBarrier();
  playSound(state);
  setNotice(state === "won" ? "¡Victoria! Pulsa Reiniciar para volver a jugar." : "Derrota. Pulsa Reiniciar para volver a jugar.");
  updatePanel();
}

function damagePlayer() {
  game.health = Math.max(0, game.health - 12);
  game.hurtTime = 0.32;
  playSound("hurt");
  if (game.health === 0) endGame("lost");
}

function setNotice(text) {
  document.getElementById("notice").textContent = text;
}

function togglePause() {
  if (game.state === "playing") {
    game.state = "paused";
    setNotice("Pausa. Pulsa P para continuar.");
  } else if (game.state === "paused") {
    game.state = "playing";
    setNotice("");
  }
}

function render(timestamp, frame) {
  const delta = previousTime === undefined ? 0 : THREE.MathUtils.clamp((timestamp - previousTime) / 1000, 0, 0.05);
  previousTime = timestamp;
  updatePlayer(delta, frame);
  if (game.state === "playing") {
    game.time += delta;
    updateGun();
    updateSpells(delta);
    updateBoss(delta);
    updateProjectiles(delta);
  }
  updateBook(delta);
  animatePistol();
  updateEffects(delta);
  updatePanel();
  game.hurtTime = Math.max(0, game.hurtTime - delta);
  updateHUD();
  renderer.render(scene, camera);
}

// Lienzos que comparten las páginas, el HUD y las señales de la arena.
function canvasTexture(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paintCanvas(texture, background, border, inset = 4, lineWidth = 1) {
  const { width, height } = texture.image;
  const ctx = texture.image.getContext("2d");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  if (border) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = border;
    ctx.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset);
  }
  texture.needsUpdate = true;
  return ctx;
}

function writeText(ctx, text, x, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
