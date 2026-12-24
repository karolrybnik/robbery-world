// Mokre ulice i chodniki: ciemniejszy asfalt, kałuże z odbiciem okolicy i kręgi od kropli. Ile wody, mówi atmosphere.wet.
import { atmosphere } from './atmosphere.js';
import { reflections } from './districtLandscape.js';
import { lampLight } from './nightLights.js';

// Kręgi rozchodzące się od kropli: w każdej kratce co chwilę jeden, w innym miejscu. Zwraca przechył wody.
const ripples = `
vec2 ringAt(vec2 p,float time){
  vec2 cell=floor(p),f=fract(p)-.5;
  float h=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
  float life=fract(time*1.7+h*7.);
  vec2 from=f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.5;
  float r=length(from);
  return from/max(r,.02)*sin((r-life*.42)*52.)*smoothstep(.07,.0,abs(r-life*.42))*(1.-life);
}`;

// Wywołać po roadFinish (districtGround.js): korzysta z jego worldGround, lane i soil.
export function wetStreet(material, kind) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    if (!reflections(shader)) return;
    Object.assign(shader.uniforms, { wet: atmosphere.wet, raining: atmosphere.raining, glow: atmosphere.glow, rainTime: atmosphere.time });
    shader.vertexShader = `varying vec3 roadPoint;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      roadPoint=(modelMatrix*vec4(position,1.)).xyz;`)}`;
    shader.fragmentShader = `varying vec3 roadPoint; uniform vec3 glow; uniform float wet,raining,rainTime;\n${shader.fragmentShader
      .replace('void main() {', `${ripples}\nvoid main() {`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float puddle=0.;
        if(wet>.005){
          vec2 g=worldGround;
          float flat_=smoothstep(.9935,.9985,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
          float low=soil(g*.17)*.5+soil(g*.49+9.)*.35+soil(g*2.1)*.15;
          ${kind === 'asphalt' ? 'if(lane.y>1.5) low+=.13*smoothstep(1.1,.1,lane.y-abs(lane.x));' : ''}
          puddle=flat_*smoothstep(${kind === 'asphalt' ? '.60,.67' : '.67,.72'},low+.1*(wet-1.))*wet;
          diffuseColor.rgb*=1.-wet*(.36+.22*puddle);
          roughnessFactor=mix(roughnessFactor,.36,wet*.75);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,max(puddle,wet*.35)));`)
      .replace('#include <opaque_fragment>', `
        outgoingLight+=diffuseColor.rgb*lampGlow(roadPoint,vec3(0.,1.,0.));
        if(wet>.005){
          vec3 look=roadPoint-cameraPosition;
          float away=length(look);
          look/=away;
          vec3 up=inverseTransformDirection(normal,viewMatrix);
          if(away<26. && puddle>.05) up.xz+=(ringAt(roadPoint.xz*2.3,rainTime)+ringAt(roadPoint.zx*3.1+4.,rainTime+.4))*.16*raining*(1.-away/26.);
          up=normalize(up);
          float rim=pow(1.-clamp(dot(-look,up),0.,1.),4.);
          outgoingLight=mix(outgoingLight,glow*vec3(.40,.44,.48),wet*.42*rim*(1.-puddle)); // mokra kostka tylko lekko błyszczy
          if(puddle>.03 && look.y<0.){
            vec3 ray=reflect(look,up);
            ray.y=abs(ray.y)+.01;
            outgoingLight=mix(outgoingLight,behindGlass(roadPoint+vec3(0.,.4,0.),normalize(ray))*glow*.92,min(.9,puddle*(.12+.8*rim)));
          }
        }
        #include <opaque_fragment>`)}`;
    lampLight(shader);
  };
  material.customProgramCacheKey = () => `${key}wet`;
  return material;
}
