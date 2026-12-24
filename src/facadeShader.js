// Wygląd ścian: wnęki okien, pokoje za szybą, zacieki i kurz, światła w oknach po zmroku. Odbicia dokłada districtLandscape.js.
import { atmosphere } from './atmosphere.js';
import { groundNoise } from './districtGround.js';
import { windowShader } from './districtLandscape.js';
import { openingShader } from './facadeCells.js';
import { lampLight } from './nightLights.js';

const FAR = 120; // dalej pokój to już tylko plama koloru
const HEAD = 'varying vec3 wallPoint,wallNormal; varying float wallHeight;\n';

// Ile okien świeci i jakim światłem, liczone z numeru okna. Zawsze te same okna.
const lights = `
uniform float lit; uniform vec3 glowRoom;
float roomHash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
vec3 lampOf(vec3 room,float share){
  float on=step(roomHash(room+3.1),share);
  float mood=roomHash(room+7.7);
  return on*(mood<.62?vec3(1.,.60,.27):mood<.9?vec3(.95,.80,.58):vec3(.42,.58,.95))*(.55+.6*roomHash(room+1.3));
}
// Kurz i zacieki: pionowe smugi, większe plamy i ochlapany dół ściany.
float grimeOf(vec2 p){
  float streak=soil(vec2(p.x*1.9,p.y*.11))*.6+soil(vec2(p.x*7.1,p.y*.23))*.4;
  float stain=soil(p*.27)*.6+soil(p*1.1)*.4;
  return mix(.86,1.04,smoothstep(.22,.66,streak*.42+stain*.58))*mix(.84+.16*stain,1.,smoothstep(.15,1.3,p.y));
}`;

// Pokój za szybą: promień wzroku trafia w podłogę, sufit, ściany albo meble. p i d w metrach, z = w głąb.
const room = `
vec3 roomAt(vec2 at,vec3 d,vec3 id,vec3 lamp,float away){
  const vec2 size=vec2(3.4,3.0);
  float r=roomHash(id),q=roomHash(id+5.3);
  float depth=2.8+2.2*q;
  vec3 paint=r<.3?vec3(.62,.55,.42):r<.55?vec3(.58,.60,.55):r<.8?vec3(.66,.63,.58):vec3(.50,.42,.36);
  vec3 o=vec3(at*size,0.);
  vec3 wall=vec3(d.x>0.?size.x:0.,d.y>0.?size.y:0.,depth);
  vec3 t=(wall-o)/(abs(d)+1e-4)*sign(d+1e-9);
  t=abs(t);
  float hit=min(t.x,min(t.y,t.z));
  vec3 p=o+d*hit,color=paint;
  if(hit==t.y) color=d.y>0.?vec3(.72,.71,.68):mix(vec3(.24,.15,.085),vec3(.33,.22,.13),step(.5,fract(p.x*3.1)));
  else if(hit==t.z){
    vec2 w=p.xy;
    if(w.y<2.05 && abs(w.x-.75-q)<.42) color=vec3(.30,.22,.15);
    if(w.y>1.35 && w.y<1.95 && abs(w.x-2.55)<.36) color=mix(vec3(.16,.2,.24),vec3(.5,.36,.2),step(.5,r));
  }
  // Kanapa, stół albo szafa stojące w połowie pokoju.
  float s=depth*.58/max(d.z,.02);
  vec3 m=o+d*s;
  if(s<hit && m.y<(q<.3?1.95:.86) && abs(m.x-(.9+1.6*r))<(q<.3?.55:.82)) {hit=s;p=m;color=mix(vec3(.17,.12,.09),vec3(.24,.27,.31),step(.5,q));}
  float day=.09+.62*exp(-p.z*.62);
  float glowing=.35+.75*exp(-.38*distance(p,vec3(1.7,2.5,depth*.5)));
  vec3 near=color*(day*glowRoom*.62+lamp*glowing*1.25);
  return mix(near,paint*(.27*glowRoom+lamp*.62),smoothstep(${FAR * 0.5}.,${FAR}.,away));
}`;

function common(shader) {
  groundNoise(shader);
  lampLight(shader);
  Object.assign(shader.uniforms, { lit: atmosphere.lit, glowRoom: atmosphere.glow });
}

// Ściany ze wspólnego obrazka. W nim zieleń = tynk, czysty niebieski = odsłonięte szkło, przezroczystość = ile szkło odbija.
export function atlasWall(material, plaster) {
  material.onBeforeCompile = (shader) => {
    common(shader);
    shader.uniforms.plasterMap = { value: plaster };
    shader.vertexShader = `attribute float localHeight; varying vec2 facadePosition;\n${HEAD}${shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      facadePosition=vec2(dot(position.xz,vec2(-normal.z,normal.x)),localHeight);
      #ifdef USE_NORMALMAP
        vNormalMapUv=facadePosition/3.0;
      #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n wallPoint=(modelMatrix*vec4(position,1.)).xyz; wallNormal=normalize(mat3(modelMatrix)*normal); wallHeight=localHeight;')}`;
    shader.fragmentShader = `varying vec2 facadePosition; uniform sampler2D plasterMap;\n${HEAD}${shader.fragmentShader
      .replace('void main() {', `${lights}${openingShader}${room}\nvoid main() {`)
      .replace('#include <map_fragment>', `
      vec2 tile=floor(vMapUv),cell=fract(vMapUv)*10.,corner=floor(cell),at=cell-corner;
      vec3 toWall=wallPoint-cameraPosition;
      float away=length(toWall);
      toWall/=away;
      vec3 inside=vec3(dot(toWall,vec3(wallNormal.z,0.,-wallNormal.x)),toWall.y,max(.05,-dot(toWall,wallNormal)));
      float deep,kind=corner.x+10.*(9.-corner.y);
      vec4 hole=openingOf(kind,deep);
      vec2 seen=at;
      float reveal=0.;
      if(away<70. && all(greaterThan(at,hole.xy)) && all(lessThan(at,hole.zw))){
        seen+=inside.xy/inside.z*deep*(1.-smoothstep(45.,70.,away))/vec2(3.4,3.0);
        vec2 past=max(hole.xy-seen,seen-hole.zw);
        if(max(past.x,past.y)>0.) reveal=past.y>past.x?(seen.y>hole.w?.34:.92):.60;
      }
      vec4 texel=textureGrad(map,tile+(corner+seen)/10.,dFdx(vMapUv),dFdy(vMapUv));
      if(reveal>0.) texel=vec4(0.,reveal,0.,1.);
      diffuseColor*=texel;`)
      .replace('#include <color_fragment>', `
      float paint=max(0.,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
      float open=max(0.,diffuseColor.b-max(diffuseColor.r,diffuseColor.g)-.02);
      float rough=${plaster ? 'clamp(texture2D(plasterMap,facadePosition/4.).g*2.7,.58,1.26)' : '1.'};
      diffuseColor.g-=paint;
      diffuseColor.b-=open;
      diffuseColor.rgb+=paint*vColor.rgb*rough*grimeOf(facadePosition);
      diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,1.1,facadePosition.y));`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 id=vec3(tile,floor(dot(wallPoint,wallNormal)+.5));
        outgoingLight+=diffuseColor.rgb*lampGlow(wallPoint,wallNormal);
        vec3 lamp=lampOf(id,kind>93.5&&kind<97.5?step(.1,lit)*.85:lit);
        float pane=(1.-diffuseColor.a)*(1.-min(1.,open*1.4));
        if(open>.004) outgoingLight+=open*1.05*roomAt(seen,inside,id,lamp,away);
        if(kind<89.5) outgoingLight+=pane*lamp*(diffuseColor.rgb*.8+.06); // światło przez firanki i rolety
      }
      #include <opaque_fragment>`)}`;
    windowShader(shader);
  };
  return material;
}

// Ściany ze zdjęć (blok, dom, sklep). Szybę poznajemy po niebieskim odcieniu szkła na zdjęciu.
export function photoWall(material) {
  material.onBeforeCompile = (shader) => {
    common(shader);
    shader.vertexShader = `${HEAD}${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wallPoint=(modelMatrix*vec4(position,1.)).xyz; wallNormal=normalize(mat3(modelMatrix)*normal); wallHeight=position.y;')}`;
    shader.fragmentShader = `${HEAD}${shader.fragmentShader
      .replace('void main() {', `${lights}\nvoid main() {`)
      .replace('#include <color_fragment>', `
      float paint=max(0.,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
      diffuseColor.g-=paint;
      float glass=smoothstep(.2,.42,(diffuseColor.b-diffuseColor.r)/max(diffuseColor.b,.001))*(1.-min(1.,paint*3.));
      vec2 wallAt=vec2(dot(wallPoint.xz,vec2(-wallNormal.z,wallNormal.x)),wallHeight+40.);
      diffuseColor.rgb*=mix(1.,.62,glass);
      diffuseColor.rgb+=paint*vColor.rgb*grimeOf(wallAt)*(.93+.14*soil(wallAt*6.));
      diffuseColor.a=1.-glass*.8;`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 id=vec3(floor(vMapUv*2.),floor(dot(wallPoint,wallNormal)+.5));
        outgoingLight+=diffuseColor.rgb*lampGlow(wallPoint,wallNormal);
        outgoingLight+=glass*lampOf(id,lit)*(diffuseColor.rgb*1.5+.16);
      }
      #include <opaque_fragment>`)}`;
    windowShader(shader);
  };
  return material;
}
