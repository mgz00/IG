// Cada bala es visible. Las colisiones comprueban todo el tramo del fotograma.
const projectiles = [];
const shotRaycaster = new THREE.Raycaster();
const localShotRay = new THREE.Ray();
const hitSphere = new THREE.Sphere();
const hitPoint = new THREE.Vector3();
const verticalAxis = new THREE.Vector3(0, 1, 0);
let bulletGeometry, enemyBulletGeometry;
let bulletMaterial, enemyBulletMaterial, slowBulletMaterial;
let gunReady = 0;
const magazineSize = 6;
const reloadTime = 0.85;
const bulletRadius = 0.055;

function createProjectiles() {
  bulletGeometry = new THREE.SphereGeometry(bulletRadius, 8, 6);
  enemyBulletGeometry = new THREE.IcosahedronGeometry(0.135, 0);
  bulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffdb9c });
  enemyBulletMaterial = new THREE.MeshBasicMaterial({ color: 0xde6247 });
  slowBulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffde55 });
}

function shoot(newPress = true) {
  if (game.state !== "playing" || game.reloadAt) return;
  if (game.ammo === 0) {
    if (newPress || (!game.emptyClick && game.time >= gunReady)) {
      playSound("empty");
      game.emptyClick = true;
    }
    return;
  }
  if (game.time < gunReady) return;
  const aim = getAim("right");
  if (!aim) return;
  gunReady = game.time + 0.22;
  game.ammo--;
  const position = aim.position.clone().addScaledVector(aim.direction, 0.32);
  if (!renderer.xr.isPresenting) {
    // En escritorio la bala sale junto a la pistola y converge hacia la mira.
    pistol.localToWorld(position.set(0, 0.024, -0.31));
    aim.direction.multiplyScalar(10).add(aim.position).sub(position).normalize();
  }
  spawnProjectile(position, aim.direction, true);
  flashAt(position, 0xffc888);
  playSound("shot");
}

function reloadGun() {
  if (game.state !== "playing" || game.reloadAt || game.ammo === magazineSize) return;
  game.reloadAt = game.time + reloadTime;
  playSound("reload");
}

function updateGun() {
  if (game.reloadAt && game.time >= game.reloadAt) {
    game.ammo = magazineSize;
    game.reloadAt = 0;
    game.emptyClick = false;
    playSound("loaded");
  }
}

function spawnProjectile(position, direction, friendly = false, multiplied = false) {
  const mesh = new THREE.Mesh(
    friendly ? bulletGeometry : enemyBulletGeometry,
    friendly ? bulletMaterial : enemyBulletMaterial
  );
  mesh.position.copy(position);
  scene.add(mesh);
  projectiles.push({
    mesh: mesh, direction: direction.clone(), distance: 0,
    friendly: friendly, multiplied: multiplied
  });
}

function removeProjectile(index) {
  scene.remove(projectiles[index].mesh);
  projectiles.splice(index, 1);
}

function clearProjectiles() {
  for (let i = projectiles.length - 1; i >= 0; i--) removeProjectile(i);
  gunReady = 0;
}

function sphereHit(center, radius, length) {
  const ray = shotRaycaster.ray;
  hitSphere.set(center, radius);
  if (hitSphere.containsPoint(ray.origin)) return 0;
  if (!ray.intersectSphere(hitSphere, hitPoint)) return Infinity;
  const distance = hitPoint.distanceTo(ray.origin);
  return distance <= length ? distance : Infinity;
}

function bossHit(length) {
  const ray = shotRaycaster.ray;
  let distance = sphereHit(boss.model.position, 0.73, length);
  let weak = false;
  for (const crystal of boss.crystals) {
    // La caja se prueba en coordenadas del cristal, incluso si está girado.
    localShotRay.copy(ray).applyMatrix4(crystal.inverse);
    const candidate = boxDistance(localShotRay, crystalBox);
    if (candidate <= length && candidate < distance) {
      distance = candidate;
      weak = true;
    }
  }
  let shield = null;
  for (const panel of barrier) {
    if (!panel.mesh.visible) continue;
    const candidate = boxDistance(ray, panel.box);
    if (candidate <= length && candidate <= distance) {
      distance = candidate;
      shield = panel;
    }
  }
  return { distance: distance, weak: weak, shield: shield };
}

function boxDistance(ray, box) {
  if (box.containsPoint(ray.origin)) return 0;
  return ray.intersectBox(box, hitPoint) ? hitPoint.distanceTo(ray.origin) : Infinity;
}

function updateProjectiles(delta) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const bullet = projectiles[i];
    const position = bullet.mesh.position;
    const slow = !bullet.friendly && bossIsSlow();
    const speed = bullet.friendly ? 17 : slow ? 0.91 : 2.6;
    const length = Math.min(delta * speed, 28 - bullet.distance);
    if (!bullet.friendly) bullet.mesh.material = slow ? slowBulletMaterial : enemyBulletMaterial;
    shotRaycaster.set(position, bullet.direction);
    if (bullet.friendly) {
      const impact = bossHit(length);
      // Barrido de esfera contra esfera: también cuenta un roce del borde de la bala.
      const nexusDistance = nexus.visible && !bullet.multiplied
        ? sphereHit(nexus.position, nexusRadius + bulletRadius, length) : Infinity;
      if (nexusDistance < impact.distance) {
        const entry = shotRaycaster.ray.at(nexusDistance, new THREE.Vector3());
        // La bala original continúa. Las dos nuevas empiezan en el punto de cruce.
        bullet.multiplied = true;
        const spread = 0.10;
        spawnProjectile(entry, bullet.direction.clone().applyAxisAngle(verticalAxis, -spread), true, true);
        spawnProjectile(entry, bullet.direction.clone().applyAxisAngle(verticalAxis, spread), true, true);
        flashAt(entry, 0xd7a0ff);
        playSound("split");
      }
      if (impact.distance !== Infinity) {
        const point = shotRaycaster.ray.at(impact.distance, new THREE.Vector3());
        removeProjectile(i);
        if (impact.shield) {
          flashAt(point, 0xffbc82);
          damageBarrier(impact.shield);
        } else {
          flashAt(point, impact.weak ? 0xffe6a3 : 0x73e2ff);
          damageBoss(impact.weak);
        }
        if (game.state === "won") return;
        continue;
      }
    } else {
      if (sphereHit(headPosition, 0.34, length) !== Infinity) {
        flashAt(position, 0xff647d);
        removeProjectile(i);
        damagePlayer();
        if (game.state === "lost") return;
        continue;
      }
    }
    position.addScaledVector(bullet.direction, length);
    bullet.distance += length;
    if (bullet.distance >= 28) removeProjectile(i);
  }
}
