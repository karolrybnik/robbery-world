// Rakiety z bazooki w locie: płomień, smuga dymu i wybuch tam, gdzie celowaliśmy. Dom na drodze zaczyna się sypać (fellFlow.js).
import * as THREE from 'three';

const ROCKET = { speed: 85, puff: 0.022, size: 4.2, radius: 6 }; // m/s, co ile sekund kłąb dymu, siła wybuchu
const ahead = new THREE.Vector3(0, 0, -1);

export function createRockets({ scene, blasts, onHit }) {
  const shape = new THREE.CylinderGeometry(0.045, 0.045, 0.55, 10).rotateX(Math.PI / 2);
  const paint = new THREE.MeshStandardMaterial({ color: 0x4b5320, roughness: 0.6 });
  const flame = new THREE.MeshBasicMaterial({ color: 0xffc060, fog: false });
  let flying = [];

  return {
    // from = wylot lufy, dir = kierunek, distance = po ilu metrach w coś uderzy.
    launch(from, dir, distance, house) {
      const mesh = new THREE.Mesh(shape, paint);
      const fire = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), flame);
      fire.position.z = 0.34;
      mesh.add(fire);
      mesh.quaternion.setFromUnitVectors(ahead, new THREE.Vector3(dir.x, dir.y, dir.z));
      mesh.position.set(from.x, from.y, from.z);
      scene.add(mesh);
      flying.push({ mesh, dir, house, left: distance, puff: 0 });
      blasts.fire.dust({ x: from.x - dir.x * 1.6, y: from.y, z: from.z - dir.z * 1.6 }, 0.7, { count: 5, speed: 2.5, color: 0xcfcac0 }); // podmuch za plecami
    },
    step(dt) {
      for (const rocket of flying) {
        const { mesh, dir } = rocket;
        const go = Math.min(rocket.left, ROCKET.speed * dt);
        for (let far = rocket.puff; far < go; far += ROCKET.speed * ROCKET.puff) {
          const { x, y, z } = mesh.position;
          blasts.fire.dust({ x: x + dir.x * far, y: y + dir.y * far, z: z + dir.z * far }, 0.32, { count: 1, speed: 0.3, color: 0xd9d5cc });
        }
        mesh.position.addScaledVector(dir, go);
        rocket.left -= go;
        if (rocket.left > 0.001) continue;
        scene.remove(mesh);
        const { x, y, z } = mesh.position;
        onHit({ x, y, z }, dir, rocket.house, ROCKET);
      }
      flying = flying.filter((rocket) => rocket.left > 0.001);
    },
  };
}
