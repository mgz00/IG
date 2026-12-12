// En VR, el agarre lleva el modelo y el espacio de apuntado dirige el rayo.
let userRig, pistol, pistolModel, pistolDrum;
const headPosition = new THREE.Vector3();
const hands = {};
const keys = new Set();
let yaw = 0, pitch = 0, rightHeld = false;
let pointer;
let controlsOpen = false, resumeAfterHelp = false;
let helpPressed = false;

function initPlayer() {
  userRig = new THREE.Group();
  scene.add(userRig);
  userRig.add(camera);
  createPistol();
  createBook();
  setDesktopHands();
  addControllers();
  addDesktopEvents();
  addVRButton();
}

function createPistol() {
  pistol = new THREE.Group();
  pistolModel = new THREE.Group();
  pistol.add(pistolModel);
  const iron = new THREE.MeshLambertMaterial({ color: 0x60615e });
  const brass = new THREE.MeshLambertMaterial({ color: 0xa58143 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x663727 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x201c19 });
  addPart(pistolModel, new THREE.BoxGeometry(0.079, 0.075, 0.15), iron, 0, 0, -0.044);
  const barrel = addPart(pistolModel, new THREE.CylinderGeometry(0.025, 0.029, 0.21, 10), iron, 0, 0.024, -0.195);
  barrel.rotation.x = Math.PI / 2;
  const drumShape = new THREE.CylinderGeometry(0.057, 0.057, 0.082, 12).rotateX(Math.PI / 2);
  pistolDrum = addPart(pistolModel, drumShape, brass, 0, 0.008, -0.063);
  const chamber = new THREE.CircleGeometry(0.0105, 8);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    addPart(pistolDrum, chamber, dark, Math.cos(angle) * 0.035, Math.sin(angle) * 0.035, 0.042);
  }
  const grip = addPart(pistolModel, new THREE.BoxGeometry(0.06, 0.13, 0.087), wood, 0, -0.073, 0.018);
  grip.rotation.x = -0.37;
  addPart(pistolModel, new THREE.TorusGeometry(0.034, 0.008, 5, 14), brass, 0, -0.055, -0.063).rotation.y = Math.PI / 2;
  addPart(pistolModel, new THREE.CircleGeometry(0.019, 10), dark, 0, 0.024, -0.301).rotation.y = Math.PI;
  addPart(pistolModel, new THREE.BoxGeometry(0.018, 0.019, 0.04), brass, 0, 0.058, -0.27);
}

function animatePistol() {
  const progress = game.reloadAt ? 1 - (game.reloadAt - game.time) / reloadTime : 0;
  const open = THREE.MathUtils.smoothstep(progress, 0, 0.23) *
    (1 - THREE.MathUtils.smoothstep(progress, 0.72, 1));
  pistolDrum.position.x = -0.104 * open;
  pistolDrum.rotation.z = Math.PI * 2 * THREE.MathUtils.smoothstep(progress, 0.25, 0.72);
  pistolModel.rotation.set(-0.45 * open, 0, -0.23 * open);
}

function addPart(group, geometry, material, x, y, z) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(x, y, z);
  group.add(piece);
  return piece;
}

function setDesktopHands() {
  camera.add(pistol, book);
  pistol.position.set(0.28, -0.23, -0.46);
  book.position.set(-0.34, -0.26, -0.68);
  pistol.rotation.set(0, 0, 0);
  book.rotation.set(0.65, 0, 0);
}

function resetPlayer() {
  userRig.position.set(0, 0, 3.5);
  headPosition.set(0, 1.65, 3.5);
  yaw = pitch = 0;
  rightHeld = false;
  if (!renderer.xr.isPresenting) {
    camera.position.set(0, 1.65, 0);
    camera.rotation.set(0, 0, 0);
  }
}

function addControllers() {
  const triggers = { left: useSelectedSpell, right: startXRShot };
  const grips = { left: nextSpellPage, right: reloadOrRestart };
  for (let i = 0; i < 2; i++) {
    const target = renderer.xr.getController(i);
    const grip = renderer.xr.getControllerGrip(i);
    userRig.add(target, grip);
    target.addEventListener("connected", function (event) {
      const hand = event.data.handedness;
      if (hand !== "left" && hand !== "right") return;
      hands[hand] = target;
      target.userData.hand = hand;
      const model = hand === "left" ? book : pistol;
      grip.add(model);
      model.position.set(0, hand === "left" ? 0.06 : 0.035, -0.04);
      model.rotation.set(hand === "left" ? 0.60 : 0, 0, 0);
    });
    target.addEventListener("disconnected", function () {
      delete hands[target.userData.hand];
      if (target.userData.hand === "right") rightHeld = false;
      target.userData.hand = undefined;
    });
    target.addEventListener("selectstart", () => triggers[target.userData.hand]?.());
    target.addEventListener("selectend", function () {
      if (target.userData.hand === "right") rightHeld = false;
    });
    target.addEventListener("squeezestart", function () {
      if (!controlsOpen) grips[target.userData.hand]?.();
    });
  }
}

function startXRShot() {
  if (controlsOpen) return;
  rightHeld = true;
  shoot();
}

function reloadOrRestart() {
  if (game.state === "won" || game.state === "lost") setGameState("playing");
  else reloadGun();
}

function getAim(hand) {
  const target = renderer.xr.isPresenting ? hands[hand] : camera;
  if (!target || (target !== camera && !target.visible)) return null;
  const position = target.getWorldPosition(new THREE.Vector3());
  const rotation = target.getWorldQuaternion(new THREE.Quaternion());
  const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation);
  return { position: position, direction: direction };
}

function updatePlayer(delta, frame) {
  if (frame) {
    const reference = renderer.xr.getReferenceSpace();
    const pose = reference && frame.getViewerPose(reference);
    const right = readStick("right");
    if (right.pressed && !helpPressed) setControls(!controlsOpen);
    helpPressed = right.pressed;
    if (game.state === "playing") {
      const stick = readStick("left");
      const magnitude = Math.hypot(stick.x, stick.y);
      if (magnitude > 0.16) {
        const strength = (Math.min(1, magnitude) - 0.16) / (0.84 * magnitude);
        moveRig(stick.x * strength, stick.y * strength, delta, 2.45);
      }
      if (aimingNexus()) {
        const depth = right.y;
        if (Math.abs(depth) > 0.2) changeNexusRange(-depth * delta * 2.2);
      }
    }
    if (pose) {
      const point = pose.transform.position;
      headPosition.set(point.x, point.y, point.z);
      userRig.localToWorld(headPosition);
    }
  } else {
    if (game.state === "playing") {
      yaw += keyAxis("ArrowLeft", "ArrowRight") * delta * 1.4;
      changePitch(keyAxis("ArrowUp", "ArrowDown") * delta);
      moveRig(keyAxis("KeyD", "KeyA"), keyAxis("KeyS", "KeyW"), delta, 3.45);
      camera.position.y = keys.has("KeyC") ? 1.15 : 1.65;
    }
    camera.getWorldPosition(headPosition);
  }
  if (rightHeld || keys.has("KeyF")) shoot(false);
}

function keyAxis(positive, negative) {
  return Number(keys.has(positive)) - Number(keys.has(negative));
}

function readStick(hand) {
  for (const input of renderer.xr.getSession()?.inputSources || []) {
    if (input.handedness !== hand || !input.gamepad) continue;
    const axes = input.gamepad.axes;
    const index = axes.length >= 4 ? 2 : 0;
    return { x: axes[index] || 0, y: axes[index + 1] || 0, pressed: !!input.gamepad.buttons[3]?.pressed };
  }
  return { x: 0, y: 0, pressed: false };
}

// Ejes de la arena. Girar la cabeza cambia la vista, no la dirección del joystick.
function moveRig(x, z, delta, speed) {
  const step = delta * speed / Math.max(1, Math.hypot(x, z));
  userRig.position.x = THREE.MathUtils.clamp(userRig.position.x + x * step, -4.5, 4.5);
  userRig.position.z = THREE.MathUtils.clamp(userRig.position.z + z * step, playerFront, 6);
}

function changePitch(amount) {
  pitch = THREE.MathUtils.clamp(pitch + amount, -0.85, 0.85);
  camera.rotation.set(pitch, yaw, 0);
}

function addDesktopEvents() {
  document.getElementById("restart").onclick = function () { enableAudio(); setGameState("playing"); };
  document.getElementById("sound").onclick = toggleSound;
  document.getElementById("help").onclick = function () { setControls(true); };
  document.getElementById("helpDialog").addEventListener("close", function () { setControls(false); });
  document.getElementById("cast").onclick = useSelectedSpell;
  document.querySelectorAll("[data-page]").forEach(function (button) {
    button.onclick = function () { openSpellPage(Number(button.dataset.page)); };
  });
  const actions = { KeyF: shoot, Space: useSelectedSpell, KeyP: togglePause, KeyR: reloadGun, KeyE: nextSpellPage };
  window.addEventListener("keydown", function (event) {
    if (controlsOpen) return;
    const code = event.code;
    // Fuera de partida se puede accionar con Espacio el botón que tiene el foco.
    if (code === "Space" && game.state !== "playing" && event.target instanceof HTMLButtonElement) return;
    if (code === "Space" || code.startsWith("Arrow")) event.preventDefault();
    keys.add(code);
    if (event.repeat) return;
    if (/^Digit[1-3]$/.test(code)) openSpellPage(Number(code.slice(-1)) - 1);
    else actions[code]?.();
  });
  window.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("blur", function () {
    keys.clear();
    pointer = null;
    if (!renderer.xr.isPresenting && game.state === "playing") togglePause();
  });

  const canvas = renderer.domElement;
  canvas.addEventListener("wheel", function (event) {
    if (!aimingNexus()) return;
    event.preventDefault();
    changeNexusRange(Math.sign(event.deltaY) * 0.2);
  }, { passive: false });
  canvas.addEventListener("pointerdown", function (event) {
    if (event.button !== 0 || renderer.xr.isPresenting) return;
    pointer = { x: event.clientX, y: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", function (event) {
    if (!pointer || game.state !== "playing") return;
    const x = event.clientX - pointer.x;
    const y = event.clientY - pointer.y;
    pointer.moved ||= x !== 0 || y !== 0;
    yaw -= x * 0.003;
    changePitch(-y * 0.003);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener("pointerup", function () {
    if (pointer && !pointer.moved) shoot();
    pointer = null;
  });
  canvas.addEventListener("pointercancel", () => { pointer = null; });
}

function setControls(open) {
  if (controlsOpen === open) return;
  controlsOpen = open;
  if (open) {
    resumeAfterHelp = game.state === "playing";
    if (resumeAfterHelp) game.state = "paused";
    keys.clear();
    rightHeld = false;
    if (!renderer.xr.isPresenting) document.getElementById("helpDialog").showModal();
  } else if (resumeAfterHelp && game.state === "paused") {
    game.state = "playing";
  }
}

async function addVRButton() {
  const button = document.getElementById("vr");
  if (!navigator.xr) return;
  try {
    button.disabled = !(await navigator.xr.isSessionSupported("immersive-vr"));
    if (!button.disabled) button.textContent = "Entrar en VR";
  } catch {
    button.textContent = "VR en pestaña independiente";
  }
  button.onclick = async function () {
    let session;
    try {
      enableAudio();
      session = await navigator.xr.requestSession("immersive-vr", { requiredFeatures: ["local-floor"] });
      await renderer.xr.setSession(session);
      session.addEventListener("end", function () {
        setControls(false);
        helpPressed = false;
        document.body.classList.remove("vr");
        setDesktopHands();
        camera.position.set(0, 1.65, 0);
        camera.rotation.set(pitch, yaw, 0);
        rightHeld = false;
        window.dispatchEvent(new Event("resize"));
        if (game.state === "playing") togglePause();
      });
      document.body.classList.add("vr");
      setGameState("playing");
    } catch {
      if (session) await session.end().catch(function () {});
      setNotice("Abre la vista independiente HTTPS en el visor o emulador.");
    }
  };
}
