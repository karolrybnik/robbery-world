import { drape } from './terrainModel.js';
import { createBatch } from './batch.js';
import { closestOnSegment, toPoints } from './marokoMap.js';
import { surface } from './districtGraphics.js';
import { box } from './orzepowickaGarden.js';
import { estateTrees } from './estateTrees.js';

// Krawężniki na odcinku Orzepowickiej, z przerwami na przejścia i wjazdy.
// Używamy całej drogi przed podziałem miasta na kwadraty, żeby widzieć boczne wjazdy.
export function estateRoads(scene, city) {
  const batch = drape(createBatch());
  const roads = city.find.roads.inBox({minX:-300,maxX:-110,minZ:-180,maxZ:200});
  const segments = roads.flatMap(road => {
    const points = toPoints(road.p);
    return points.slice(1).map((b,i) => ({ a:points[i], b, road }));
  });
  for (const {a,b,road} of segments) {
    if (road.t !== 'road' || road.n !== 'Orzepowicka' || a[1] < -170 || a[1] > 192) continue;
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    if (length < 1) continue;
    const c = dx/length, s = dz/length;
    const local = {
      point(x,y,z,[nx,ny,nz],u,v,color) {
        batch.point(a[0]+c*x-s*z,y,a[1]+s*x+c*z,[c*nx-s*nz,ny,s*nx+c*nz],u,v,color);
      },
    };
    const nearby = segments.filter(other => other.a !== a &&
      Math.max(other.a[0],other.b[0]) > Math.min(a[0],b[0])-9 &&
      Math.min(other.a[0],other.b[0]) < Math.max(a[0],b[0])+9 &&
      Math.max(other.a[1],other.b[1]) > Math.min(a[1],b[1])-9 &&
      Math.min(other.a[1],other.b[1]) < Math.max(a[1],b[1])+9);
    const count = Math.round(length), step = length/count;
    for (const side of [-1,1]) {
      const offset = side*(road.w/2+.065);
      for (let i=0; i<count; i++) {
        const d = step*(i+.5);
        const x = a[0]+c*d-s*offset, z = a[1]+s*d+c*offset;
        if (nearby.some(other => {
          const p = closestOnSegment(x,z,...other.a,...other.b);
          // Na łuku sprawdzamy też sąsiedni odcinek tej samej drogi.
          const margin = other.road === road ? .04 : .65;
          return Math.hypot(p.x-x,p.z-z) < other.road.w/2+margin;
        })) continue;
        box(local,d,.064,offset,step-.013,.132,.16,[0xaba9a4,0xb7b5b2,0xa6a6a4,0xb2afaa][i%4]);
        box(local,d,.024,offset-side*.16,step,.006,.17,0x53504b);
        if ((i+side*4)%21 === 0 && step>.65) {
          const drain = offset-side*.35;
          box(local,d,.032,drain,.58,.008,.42,0x252423);
          for (let j=-4; j<=4; j++) box(local,d+j*.06,.039,drain,.029,.009,.38,0x5c5b59);
        }
      }
    }
  }
  batch.addTo(scene,surface('concrete',0xffffff,.5));
  let seed = 164;
  estateTrees(scene, () => (seed = (1664525*seed+1013904223) >>> 0)/4294967296, [
    [-201,-74,6.6,0x98a299],[-204,-65,8.5,0xa2a991],[-218,-72,9,0x859683],
    [-221,-60,7.5,0x8e9b86],[-224,-48,10,0x818e78],[-227,-39,8,0x969b81],
    [-186,-72,6.1,0x859683],[-191,-44,8,0x9ca58c],[-201,-46,7,0xb3a47e],
    [-212,-32,7.5,0x7f9580],[-214,-24,8,0x9aa48b],
  ]);
}
