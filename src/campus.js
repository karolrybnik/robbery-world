// Położenie na tej samej siatce co ścieżki z mapy. Bramki w obu płotach
// pozwalają przejechać przez boisko również na hulajnodze.
export const court=[1104.75,-95.9,-.721];
export const bridge=[1075.8,-19.2,Math.atan2(-3,19.8)];
export const fence=[
  [-15,-22,15,-22],[-15,22,15,22],
  ...[-15,15].flatMap(x=>[[x,-22,x,-2],[x,2,x,22]])
];
export const rails=[-1.6,1.6].map(z=>[-10,z,10,z]);
export function worldPoint([x,z,a],u,d){
  return [x+u*Math.cos(a)-d*Math.sin(a),z+u*Math.sin(a)+d*Math.cos(a)];
}
export function campusWalls(){
  const segment=(position,[x,z,a,b])=>({p:[...worldPoint(position,x,z),...worldPoint(position,a,b)]});
  return [...fence.map(line=>segment(court,line)),...rails.map(line=>segment(bridge,line))];
}
