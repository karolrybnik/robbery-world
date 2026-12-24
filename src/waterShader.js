// Woda: fale, odbicia nieba, drzew i domów, błysk słońca i jaśniejszy brzeg. Wspólna dla Zalewu, rzek i powodzi.
import { atmosphere } from './atmosphere.js';
import { groundNoise } from './districtGround.js';
import { reflections } from './districtLandscape.js';

// Trzy warstwy szumu płynące w różne strony. Z różnicy wysokości wychodzi nachylenie fali.
const waves = `
float swell(vec2 p){
  return soil(p*.33+waterTime*vec2(.16,.11))*.58+soil(p*vec2(.95,1.25)-waterTime*vec2(.26,.2))*.29+soil(p*3.1+waterTime*vec2(.5,-.4))*.13;
}
vec2 slopeOf(vec2 p){
  float h=swell(p);
  return vec2(swell(p+vec2(.22,0.))-h,swell(p+vec2(0.,.22))-h)/.22;
}
`;

// banks = przezroczystość obrazka mówi, jak daleko do brzegu (terrainModel.js). calm = ile zostaje z odbić (np. w lawie prawie nic).
export function waterFinish(material, { banks = false, calm = { value: 1 } } = {}) {
  material.onBeforeCompile = (shader) => {
    if (!reflections(shader)) return; // oryginalna grafika: zwykła, płaska woda
    groundNoise(shader);
    Object.assign(shader.uniforms, { glow: atmosphere.glow, sunDir: atmosphere.sunDir, night: atmosphere.night, waterTime: atmosphere.time, calm });
    shader.vertexShader = `varying vec3 waterPoint;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      waterPoint=(modelMatrix*vec4(position,1.)).xyz;`)}`;
    shader.fragmentShader = `varying vec3 waterPoint; uniform vec3 glow,sunDir; uniform float night,waterTime,calm;\n${shader.fragmentShader
      .replace('void main() {', `${waves}\nvoid main() {`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        float deep=${banks ? 'smoothstep(.5,.98,diffuseColor.a)' : '1.'};
        diffuseColor.rgb*=mix(vec3(1.75,1.35,.95),vec3(1.),deep);`)
      .replace('#include <opaque_fragment>', `
        vec3 look=waterPoint-cameraPosition;
        float away=length(look);
        look/=away;
        if(look.y<0.){
          vec2 tilt=slopeOf(waterPoint.xz)*mix(.10,.27,deep)/(1.+away*.012);
          vec3 up=normalize(vec3(-tilt.x,1.,-tilt.y));
          vec3 ray=reflect(look,up);
          ray.y=abs(ray.y)+.012;
          float skim=.03+.97*pow(1.-clamp(dot(-look,up),0.,1.),4.);
          vec3 mirror=behindGlass(waterPoint+vec3(0.,.7,0.),normalize(ray))*glow;
          outgoingLight=mix(outgoingLight,mirror,min(.92,skim)*calm);
          float glint=pow(max(0.,dot(normalize(ray),sunDir)),260.)+.12*pow(max(0.,dot(normalize(ray),sunDir)),24.);
          outgoingLight+=glint*calm*(glow*vec3(2.6,2.2,1.6)+night*vec3(.5,.56,.7));
        }
        #include <opaque_fragment>`)}`;
  };
  material.customProgramCacheKey = () => `rybnik-water-${banks}`;
  return material;
}
