import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';

// Ten sam kierunek słońca (w nocy księżyca) dla cieni i poświaty na niebie.
const sunDirection = atmosphere.sunDir.value;

export function daylight(scene, sun, profile) {
  const radius = profile.shadow >= 4096 ? 97 : profile.normals ? 74 : 53;
  const light = scene.children.find(c => c.isHemisphereLight);
  light.color.setHex(0xc0dafa);
  light.groundColor.setHex(0xc5ac8e);
  light.intensity = 1.81;
  sun.color.setHex(0xffe6c6);
  sun.intensity = 4.65;
  scene.add(new THREE.AmbientLight(0xfffaff,.14));
  scene.fog.color.setHex(0xd0dee6);
  scene.fog.near = 36;
  scene.fog.far = 510;
  scene.background.copy(scene.fog.color);
  const {shadow} = sun;
  shadow.mapSize.setScalar(profile.shadow);
  Object.assign(shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:340});
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = .042;
  shadow.bias = -.000075;

  // Przesuwaj rzut tylko o całe piksele mapy cienia. Ogranicza migotanie w ruchu.
  const pixel = 2*radius/profile.shadow;
  const [right, up] = [new THREE.Vector3(), new THREE.Vector3()];
  const target = sun.target.position;
  return ({x,z,ground=0}) => {
    target.set(x,ground,z);
    right.crossVectors(sun.up,sunDirection).normalize();
    up.crossVectors(sunDirection,right);
    for(const axis of [right,up]) {
      const along = target.dot(axis);
      target.addScaledVector(axis,Math.round(along/pixel)*pixel-along);
    }
    sun.position.copy(target).addScaledVector(sunDirection,170);
  };
}

// Zachód: ciepło przy słońcu, chłodny fiolet i granat po drugiej stronie. Noc: gwiazdy, księżyc i ledwo widoczne chmury.
const skyPhases = `
vec3 duskSky(vec3 ray,float mu,float cloud){
  float side=.5+.5*dot(normalize(ray.xz+1e-5),normalize(sunDir.xz));
  float low=1.-smoothstep(.0,.55,ray.y);
  vec3 base=mix(vec3(.105,.155,.31),mix(vec3(.40,.26,.33),vec3(.98,.43,.16),side*side),low*low);
  vec3 puff=mix(vec3(.30,.21,.27),vec3(1.05,.52,.30),side);
  vec3 color=mix(base,puff,cloud*.8);
  return color+vec3(1.,.55,.22)*(.42*pow(mu,6.)+.7*pow(mu,90.))+vec3(3.2,2.1,1.1)*smoothstep(.99955,.9998,mu);
}
vec3 nightSky(vec3 ray,float mu,float cloud){
  vec3 color=mix(vec3(.012,.019,.047),vec3(.0035,.0065,.02),smoothstep(0.,.6,ray.y));
  vec3 cell=floor(ray*150.),at=fract(ray*150.)-.5;
  float seed=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
  color+=vec3(.75,.84,1.)*step(.9955,seed)*(seed-.995)*170.*smoothstep(.34,.05,length(at))*(1.-cloud)*smoothstep(.04,.3,ray.y);
  color+=vec3(.030,.037,.058)*cloud*(1.+5.*pow(mu,14.));
  float disc=smoothstep(.99962,.99974,mu);
  float seas=.8+.2*sin(ray.x*310.+sin(ray.y*270.)*1.7)*sin(ray.z*290.);
  return color+vec3(.36,.45,.66)*(.10*pow(mu,60.)+.4*pow(mu,1500.))+vec3(1.25,1.2,1.05)*disc*seas;
}
`;

export function daylightSky(sky, scene) {
  sky.userData.daytimes = true; // niebo samo rysuje zachód i noc
  sky.material.onBeforeCompile = shader => {
    for(const name of ['sunDir','dusk','night','overcast']) shader.uniforms[name] = atmosphere[name];
    shader.uniforms.horizon = {value:scene.fog.color};
    shader.vertexShader = 'varying vec3 skyDir;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n skyDir=position;');
    shader.fragmentShader = 'varying vec3 skyDir; uniform vec3 sunDir,horizon; uniform float dusk,night,overcast;\n'+skyPhases+shader.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
      vec3 ray=normalize(skyDir);
      float mu=max(0.,dot(ray,sunDir));
      vec3 blue=mix(vec3(.86,1.02,1.03),vec3(.39,.65,.82),smoothstep(.05,.81,ray.y));
      float cloud=smoothstep(.35,.8,diffuseColor.r);
      vec3 skyColor=diffuseColor.rgb*mix(blue,vec3(1.09),cloud);
      skyColor+=diffuse*vec3(1.,.86,.64)*(.25*pow(mu,7.)+.6*pow(mu,95.)+2.7*smoothstep(.99991,.99998,mu));
      if(dusk>.5) skyColor=diffuse*duskSky(ray,mu,cloud);
      if(night>.5) skyColor=diffuse*nightSky(ray,mu,cloud);
      // Pełne zachmurzenie: szara, nierówna warstwa chmur bez słońca.
      vec2 deck=ray.xz/(ray.y+.16);
      float rolls=.5+.5*sin(deck.x*1.3+sin(deck.y*1.9)*1.4+cloud*2.)*sin(deck.y*1.1+sin(deck.x*2.3));
      skyColor=mix(skyColor,horizon*(mix(.74,.95,rolls)+.17*cloud),overcast);
      diffuseColor.rgb=mix(horizon,skyColor,smoothstep(0.,dusk>.5?.1:.24,ray.y));`);
  };
}

// Odtworzenie pozycji w przestrzeni kamery z bufora głębokości. Sąsiednie
// powierzchnie zacieniają piksel tylko po widocznej stronie jego płaszczyzny.
const fragmentShader = `
uniform sampler2D imageMap, depthMap;
uniform vec2 pixel, invProj, clipRange;
varying vec2 coord;
vec3 positionAt(vec2 uv) {
  float d=textureLod(depthMap,uv,0.).r;
  float z=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,d);
  return vec3((2.*uv-1.)*invProj,-1.)*z;
}
vec3 tangentAt(vec3 p,vec2 offset) {
  vec3 a=positionAt(coord+offset)-p,b=p-positionAt(coord-offset);
  return abs(a.z)<abs(b.z)?a:b;
}
float contact(vec3 p) {
  float z=-p.z;
  if(z>85. || z<.35) return 1.;
  vec3 dx=tangentAt(p,vec2(pixel.x,0.)),dy=tangentAt(p,vec2(0.,pixel.y));
  vec3 n=normalize(cross(dx,dy));
  float radius=clamp(z*.10,.27,1.95);
  float span=min(64.,radius/(2.*pixel.y*invProj.y*z));
  float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<TAPS;i++){
    float s=(float(i)+.5)/float(TAPS);
    vec2 shift=round(dir*(1.+s*s*span))*pixel;
    vec3 q=positionAt(coord+shift)-p;
    float len2=max(dot(q,q),.000001);
    float h=(dot(n,q)-.00076*z)*inversesqrt(len2);
    sum+=max(0.,h-.08)*max(0.,1.-len2/(radius*radius));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return 1.-min(.61,2.25*sum/float(TAPS))*(1.-smoothstep(42.,85.,z));
}
void main() {
  vec3 rgb=texture2D(imageMap,coord).rgb;
  vec3 p=positionAt(coord);
  rgb*=contact(p);
  // Lekki kontrast półtonów i łagodne przejście świateł do bieli.
  rgb=max(vec3(0.),rgb);
  float lum=dot(rgb,vec3(.2126,.7152,.0722));
  rgb=mix(vec3(lum),rgb,.91);
  rgb*=mix(.78,1.15,smoothstep(.005,.36,lum));
  rgb+=vec3(.002,.003,.005);
  float peak=max(rgb.r,max(rgb.g,rgb.b));
  if(peak>.66) {
    float mapped=1.-.1156/(peak-.32);
    rgb=mix(rgb*(mapped/peak),vec3(mapped),.32*(1.-exp(mapped-peak)));
  }
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
}`;

// Jeden przebieg sceny. Oświetlenie kontaktowe wykorzystuje tę samą głębię
// co geometria. Wnętrza i słabsze urządzenia korzystają ze zwykłego renderowania.
export function cityCamera(renderer,scene,camera,profile) {
  if(!profile?.normals || !renderer.extensions.has('EXT_color_buffer_float')) return null;
  const size=new THREE.Vector2();
  const ultra=profile.shadow>=4096;
  const target=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType, samples:Math.min(renderer.capabilities.maxSamples,ultra?4:2),
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
  });
  const uniforms={
    imageMap:{value:target.texture},depthMap:{value:target.depthTexture},
    pixel:{value:new THREE.Vector2()},invProj:{value:new THREE.Vector2()},
    clipRange:{value:new THREE.Vector2(camera.near,camera.far)}
  };
  const shader=new THREE.ShaderMaterial({
    uniforms,defines:{TAPS:ultra?20:12},depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader,
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader);
  quad.frustumCulled=false;
  const lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.pixel.value.set(1/size.x,1/size.y);
    const proj=camera.projectionMatrix.elements;
    uniforms.invProj.value.set(1/proj[0],1/proj[5]);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(quad,lens);
  };
}
