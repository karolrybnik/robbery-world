// Odbicia w szybach i wygląd trawnika. Korzystają z mapy okolicy widzianej z góry (landscapeMap.js).
import { districtPilot } from './districtGraphics.js';
import { createLandscapeMap } from './landscapeMap.js';
import { LAND, SPAN } from './landscapeGrid.js';
import { texturedMaterial } from './textures.js';
import { groundNoise } from './districtGround.js';
import { atmosphere } from './atmosphere.js';
import { lampLight } from './nightLights.js';

let terrain,clouds;
const shaderCoords = `vec2 groundUV(vec2 p){return p/${SPAN}.0;}
float landAt(vec4 v){return (v.a*255.-1.)*${LAND.step}${LAND.low<0?'-':'+'}${Math.abs(LAND.low).toFixed(1)};}\n`;

export function prepareLandscape(city) {
  if (!districtPilot()) return null;
  const map=createLandscapeMap(city);
  terrain=map.texture;
  clouds=texturedMaterial('niebo',1,1).map;
  return map;
}

// Kierunek odbicia wynika z normalnej ściany i położenia kamery.
// Próbkowanie uproszczonej zabudowy zastępuje kosztowne dodatkowe renderowanie miasta.
export function reflections(shader) {
  if(!terrain || !clouds) return false;
  shader.uniforms.neighbourhood={value:terrain};
  shader.uniforms.clouds={value:clouds};
  shader.uniforms.overcast=atmosphere.overcast;
  shader.fragmentShader=`
    uniform sampler2D neighbourhood;
    uniform sampler2D clouds;
    uniform float overcast;
    ${shaderCoords}
    vec3 behindGlass(vec3 origin,vec3 ray) {
      vec3 view=vec3(.084,.103,.071);
      if(ray.y>0.) {
        vec2 st=vec2(atan(ray.z,-ray.x)/3.14159265+1.,asin(clamp(ray.y,0.,1.))*.63662);
        view=textureLod(clouds,vec2(1.-abs(1.-st.x),st.y),2.).rgb;
        view=mix(view,vec3(.60,.64,.68),overcast);
      }
      float dist=2.;
      for(int i=0;i<16;i++) {
        vec3 p=origin+ray*dist;
        vec4 v=textureLod(neighbourhood,groundUV(p.xz),0.);
        float high=p.y-landAt(v), top=v.r*63.75;
        if(v.a==0. || high>65.) break;
        if(high<0.) return v.b>.5&&v.b<.8?view*.85:v.b>.5?vec3(.115,.117,.11):vec3(.084,.103,.071);
        if(high<top) {
          if(v.g>.5) {
            if(high>top*.25) return vec3(.039,.075,.027)*(.5+high/top);
          } else {
            vec2 grid=fract(vec2(p.x+p.z,high)/3.);
            vec2 border=smoothstep(vec2(.20),vec2(.34),abs(grid-.5));
            return mix(vec3(.061,.076,.087),vec3(.33,.31,.28),max(border.x,border.y));
          }
        }
        dist=dist*1.22+1.;
      }
      return view;
    }
  `+shader.fragmentShader;
  return true;
}

export function windowShader(shader) {
  if(!reflections(shader)) return;
  const head='varying vec3 facadePoint,facadeNormal;\n';
  shader.vertexShader=head+shader.vertexShader.replace(
    '#include <begin_vertex>',`#include <begin_vertex>
      facadePoint=(modelMatrix*vec4(position,1.)).xyz;
      facadeNormal=normalize(mat3(modelMatrix)*normal);
    `);
  shader.uniforms.glow=atmosphere.glow;
  shader.fragmentShader='uniform vec3 glow;\n'+head+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float glazing=1.-diffuseColor.a;
    if (glazing>.045) {
      vec3 dir=normalize(facadePoint-cameraPosition);
      vec3 refl=reflect(dir,facadeNormal);
      float edge=pow(1.-abs(dot(dir,facadeNormal)),3.);
      vec3 mirror=behindGlass(facadePoint,refl)*glow;
      outgoingLight=mix(outgoingLight,mirror,glazing*(.29+.58*edge));
      diffuseColor.a=1.;
    }
    #include <opaque_fragment>
  `);
}

// Jaśniejsze, suche i ciemniejsze plamy trawnika. Tak samo liczą się na ziemi i na źdźbłach (grassModel.js).
export const lawnTone=`
vec3 lawnTone(vec2 p,out float clumps){
  vec2 r=mat2(.8,-.6,.6,.8)*p;
  clumps=soil(r*.31)*.39+soil(p*.85)*.31+soil(r*3.1)*.19+soil(p*8.)*.11;
  float dry=smoothstep(.34,.77,soil(r*.123)*.41+clumps*.59);
  return mix(vec3(.51,.89,.73),vec3(1.34,1.09,.86),dry)*(.57+.8*clumps);
}
`;

// Różne skale trawy i cień u podstawy budynku ograniczają widoczną powtarzalność.
export function shadeLawn(material) {
  if(!terrain || !material.map) return;
  material.onBeforeCompile=shader=>{
    groundNoise(shader);
    shader.uniforms.neighbourhood={value:terrain};
    shader.vertexShader='varying vec2 lawnPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lawnPoint=position.xz;');
    shader.fragmentShader='varying vec2 lawnPoint; uniform sampler2D neighbourhood;\n'+shaderCoords+
      shader.fragmentShader.replace('void main() {',lawnTone+'void main() {').replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=groundUV(lawnPoint);
      float clumps;
      vec3 tone=lawnTone(lawnPoint,clumps);
      vec3 blades=texture2D(map,mat2(.8,-.6,.6,.8)*lawnPoint*.53).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,blades*diffuse,.36)*tone;
      {
        float ao=0.,worn=0.;
        for(int i=0;i<8;i++){
          float a=float(i)*.785398;
          float d=(1.75+.48*sin(lawnPoint.x*1.4+lawnPoint.y))/${SPAN}.;
          vec3 thing=textureLod(neighbourhood,uv+vec2(cos(a),sin(a))*d,0.).rgb;
          ao+=smoothstep(.0,.08,thing.r)*mix(1.,.36,thing.g);
          worn+=thing.b*(1.-smoothstep(.0,.03,thing.r));
        }
        diffuseColor.rgb*=1.-.085*ao;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.19,.74,.66),smoothstep(.4,4.,worn)*clumps);
      }
    `).replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*lampGlow(vec3(lawnPoint.x,rideAt.y-.8,lawnPoint.y),vec3(0.,1.,0.));\n#include <opaque_fragment>');
    lampLight(shader);
  };
}
