// Żorska 16. Obrys i szyld według widoków z góry, środek jest scenografią gry.
import { landmark, painted, randomSequence } from './landmark.js';
import { textureImage } from './textures.js';
import { avenueTrees, bushMaterial } from './districtPlants.js';
import { COUNTERS, DOOR, SHELVES, SHELF, shopFrame } from './praktiker.js';

const blue=0x34537a, iron=0x49443e, rust=0x784c35, zinc=0x989d99;
const pi=Math.PI;
function wear(c,w,h,r,wall=false){
  for(let i=0;i<2300;i++){
    const x=r()*w,y=r()*h;
    c.fillStyle=r()<.45?'#fcebc82b':'#291d122a';
    c.fillRect(x,y,1+r()*6,1+r()*2);
  }
  for(let i=0;i<140;i++){
    const x=r()*w,y=wall?(r()<.4?0:h):r()*h;
    const g=c.createRadialGradient(x,y,0,x,y,70);
    g.addColorStop(0,'#291d1222');g.addColorStop(1,'#291d1200');c.fillStyle=g;
    c.fillRect(x-70,y-70,140,140);
    if(wall){
      c.fillStyle='#2d23161c';c.fillRect(x,y,1+r()*5,(y?-1:1)*h*r()**3*.62);
    }
  }
}
function concrete(wall){
  return painted(wall?'leakingSheet':'wornFloor',1024,1024,(c,w,h,r)=>{
    c.fillStyle='#a49f97';c.fillRect(0,0,w,h);
    const img=textureImage(wall?'plaster':'concrete');
    if(img)c.drawImage(img,0,0,w,h);
    wear(c,w,h,r,wall);
    for(let i=0;i<w;i+=wall?128:512){
      c.fillStyle='#16181499';c.fillRect(i,0,3,h);
      c.fillStyle='#fff9da55';c.fillRect(i+3,0,3,h);
      if(!wall)c.fillRect(0,i,w,2);
    }
    if(!wall)for(let i=0;i<8;i++){
      let x=r()*w,y=r()*h;c.beginPath();c.moveTo(x,y);
      const dx=r()*20-10;
      for(let j=0;j<20;j++)c.lineTo(x+=dx+24*r()-12,y+=12*r());
      c.lineWidth=r()*2+.4;c.strokeStyle='#19171288';c.stroke();
    }
  });
}
function board(text,logo=false){
  return painted('store'+text,1024,224,(c,w,h,r)=>{
    c.fillStyle='#224573';c.fillRect(0,0,w,h);
    c.fillStyle='#ecd372';
    if(logo){c.fillRect(26,20,w-52,h-40);c.fillStyle='#254881'}
    c.font=logo?'italic 1000 209px Arial':'bold 144px Arial';
    c.textAlign='center';c.fillText(text,w/2,logo?183:160,w-80);
    wear(c,w,h,r);
  });
}
function paintTag(text='RYB • 44'){
  return painted('spray'+text,1024,320,(c,w,h,r)=>{
    c.lineJoin='round';c.lineCap='round';
    c.save();c.transform(1,-.05,-.23,1,100,0);
    c.font='1000 245px Arial';
    for(const [color,thick] of [['#ded8c4',49],['#15141c',34],['#69516a',17]]){
      c.lineWidth=thick;c.strokeStyle=color;c.strokeText(text,0,270,902);
    }
    c.fillStyle=text==='NOC'?'#9b6161':'#a8a39c';c.fillText(text,0,270,902);c.restore();
    for(let i=0;i<95;i++){
      const x=75+r()*860,y=75+r()*184;
      c.fillStyle='#251c258a';c.fillRect(x,y,2,r()**3*95);
    }
    c.globalCompositeOperation='destination-out';wear(c,w,h,r);
  },{alphaTest:.47});
}

function shell(m,frame,r){
  const {box,panel,beam,floor}=m;
  const {front,length,ring,door}=frame;
  const dx=(front[1][0]-front[0][0])/length,dz=(front[1][1]-front[0][1])/length;
  const local=ring.map(([x,z])=>{
    x-=front[0][0];z-=front[0][1];return [x*dx+z*dz,z*dx-x*dz];
  });
  const wall=concrete(true);
  for(let i=0;i<ring.length;i++){
    const [x,z]=local[i],[a,b]=local[(i+1)%ring.length];
    const len=Math.hypot(a-x,b-z),angle=Math.atan2(b-z,a-x);
    function piece(start,end,low,high,tint,mat){
      const n=Math.ceil((end-start)/9);
      for(let k=0;k<n;k++){
        const w=(end-start)/n,t=(start+w*(k+.5))/len;
        box([x+(a-x)*t,(low+high)/2,z+(b-z)*t],[w+.008,high-low,.27],tint,[0,-angle,0],mat);
      }
    }
    if(ring[i]===front[0]){
      piece(0,door[0],0,6.65,0xd3d7d2,wall);
      piece(door[1],length,0,6.65,0xd3d7d2,wall);
      piece(door[0],door[1],DOOR.height,6.65,0xc0c1ba,wall);
    }else piece(0,len,0,6.65,0xd0d1cb,wall);
    piece(0,len,6.65,8.48,blue,wall);
    piece(0,len,8.48,8.62,0x495766);
  }
  const ground=concrete(false);
  for(const [x,a,z,b] of [[-48,94.25,5,63.35],[0,length,0,5],[-24,1,63.35,82.2]]){
    const nx=Math.ceil((a-x)/10),nz=Math.ceil((b-z)/10),w=(a-x)/nx,h=(b-z)/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
      floor([x+w*(i+.5),.047,z+h*(j+.5)],w,h,ground,r()<.25?0xb7b6af:0xc2c0bc);
  }
  // Rozcięcia połaci przepuszczają słońce, także przez szkielet świetlików.
  function roof(x,a,z,b){
    if(a===94)a=94.25;if(b===63)b=63.35;if(b===82)b=82.2;
    box([(a+x)/2,8.22,(z+b)/2],[a-x,.32,b-z],0x605e58);
    for(let i=x;i<a;i+=9){
      const w=Math.min(a-i,9);
      floor([i+w/2,8.39,(z+b)/2],w,b-z,wall,0xddd9cb);
    }
  }
  for(const args of [[-48,64,5,31],[-48,64,35,63],[-48,-45,31,35],[0,length,0,5],[-24,1,63,82],
    [64,94,5,18],[64,94,49,63],[64,66,18,49],[69,75,18,49],[78,84,18,49],[87,94,18,49]])roof(...args);
  function skylight(x,z,n,cross){
    const at=(u,h,v)=>cross?[x+v,h,z+u]:[x+u,h,z+v];
    const size=(u,h,v)=>cross?[v,h,u]:[u,h,v];
    const w=cross?3:4;
    for(const v of [0,w])box(at(n/2,8.54,v),size(n,.39,.18),iron);
    for(let u=0;u<n;u+=2.5){
      for(const v of [0,w])beam(at(u,8.65,v),at(u,9.24,w/2),.055,zinc,true);
      if(r()<(cross?.57:.19))box(at(u+1,8.74,w/2),size(2,.05,w),0x8e907f);
    }
  }
  skylight(-45,31,109,false);
  for(const x of [66,75,84])skylight(x,18,31,true);
  for(let i=-40;i<93;i+=23)for(const z of [14,56]){
    box([i,8.56,z],[2,.45,2],zinc);box([i,8.8,z],[1.68,.1,1.68],0x373638);
  }
  for(const x of [-35,-19,-3,14,29,44,61,77,91]){
    for(const h of [6.8,7.99])box([x,h,34],[.19,.17,58],iron);
    for(let i=0;i<29;i++)beam([x,i%2?6.8:8,5+2*i],[x,i%2?8:6.8,7+2*i],.05,r()<.3?rust:iron,true);
    if(x!==29&&x!==91)for(const z of [16,45])box([x,3.54,z],[.34,7,.34],0x625e55);
  }
  for(let d=6;d<63;d+=2)if(d<31||d>35)box([8,7.98,d],[111,.18,.1],0x413e39);
  for(const [x,z,yaw] of [[-34,62.95,pi],[9,62.95,pi],[32,62.95,pi],[64,62.95,pi],[9,.23,0],[47,.23,0],[9,-.38,pi],[-36,63.55,0],[54,63.55,0]])
    panel([x,1.73,z],10,3.15,paintTag(x===32||x===47||x===-34?'NOC':x===9||x===-36?'ŚLĄSK':'RYB • 44'),0xffffff,yaw);
}

function interior({beam,box,panel,floor},r){
  const sections=['DREWNO','FARBY','NARZĘDZIA','ELEKTRYKA','OGRÓD'];
  for(const [i,{u,d,l}] of SHELVES.entries()){
    const n=Math.floor(l/3),width=SHELF.width;
    for(let k=0;k<=n;k++){
      const z=d+l*k/n;
      for(const s of [-1,1])box([u+s*.54,1.56,z],[.092,3.04,.105],r()<.4?rust:0x385065);
      beam([u-.54,.32,z],[u+.54,2.88,z],.029,iron,true);
      if(!k)continue;
      for(let j=0;j<4;j++){
        if(r()<.24)continue;
        const y=.28+j*.83,zMid=z-l/n/2;
        for(const s of [-1,1])box([u+s*.54,y,zMid],[.1,.115,l/n],r()<.29?rust:0x995738);
        if(r()<.32)box([u,y+.04,zMid],[width,.058,l/n-.06],0x746855,[r()<.83?0:r()*.32,0,0]);
      }
    }
    if(i%6===0){
      const h=4.64+r()*.9;
      for(const s of [-1,1])beam([u+s*1.6,h,d],[u+s*1.6,8.1,d],.014,iron);
      const roll=r()*.19-.095;
      panel([u,h,d],4.6,1.09,board(sections[i/6]),0xc2b197,pi,roll);
      panel([u,h,d+.02],4.6,1.09,board(sections[i/6]),0xc2b197,0,-roll);
    }
  }
  for(const {u,d,l,width} of COUNTERS){
    box([u,.51,d+l/2],[width,.96,l],0x4a5254);
    box([u,1,d+l/2],[width+.04,.07,l+.08],0x282726);
    box([u,1.19,d+.55],[.66,.35,.6],0x978e7a);
    box([u,1.54,d+.6],[.51,.36,.15],0x363439,[0,r()*.8,.15]);
    box([u,.71,d-.01],[width,.19,.04],blue);
  }
  // Wiszące, pozbawione zasilania oprawy i zerwane przewody.
  for(let x=-38;x<89;x+=8)for(let z=11;z<60;z+=10){
    const y=5.8+r()*.55,tilt=r()<.17?r()*.92-.46:0;
    for(const s of [-1,1])beam([x+s,8,z],[x+s*Math.cos(tilt),y+s*Math.sin(tilt),z],.012,iron);
    if(r()<.15)continue;
    box([x,y,z],[2.5,.15,.37],zinc,[0,0,tilt]);
    box([x,y-.08,z],[2.42,.045,.27],0x484742,[0,0,tilt]);
    if(r()<.3)for(let k=0;k<8;k++){
      const at=t=>[x+t*.8,6.8-2.6*Math.sin(t*.38),z];
      beam(at(k),at(k+1),.023,0x211c16);
    }
  }
  const wet=painted('pools',512,512,(c,w,h,r)=>{
    for(let i=0;i<80;i++){
      c.fillStyle=i%6?'#343434':'#464641';
      c.beginPath();c.arc(256+(r()-.5)*327,256+(r()-.5)*292,15+64*r(),0,pi*2);c.fill();
    }
  },{alphaTest:.5,roughness:.16});
  for(let i=0;i<53;i++){
    const x=r()*130-44,z=i<24?32+r()*4:r()*51+7;
    floor([x,.061+i*.00024,z],2+r()*8,1+r()*3,wet,0xffffff,r()*pi);
    for(let j=0;j<14;j++){
      const a=r()*.29+.05;
      box([x+r()*6-3,.084,z+r()*4-2],[a,.021+r()*.038,a*.7],
        [0x938776,0xd3cabb,0x767b79,0x403833,0x63533f][j%5],[r()*.2,r()*pi,r()*.16],undefined,false);
    }
  }
  for(const [x,z] of [[22,11],[-12,14],[45,38],[38,16],[-26,29],[17,50]]){
    for(let k=0;k<7;k++)box([x-.63+.21*k,.24,z],[.155,.044,1.3],0x786045);
    for(const v of [-.5,0,.5])box([x,.15,z+v],[1.45,.16,.13],0x604735);
  }
  // Porzucone wózki poza pasem przejazdu i wyraźne zacieki przy podstawach ścian.
  for(const [x,z] of [[24.3,12],[23.6,13],[35.8,27],[47,41],[-15,28]]){
    for(const s of [-1,1]){
      for(const d of [0,1.05]){
        beam([x+s*.28,.14,z+d],[x+s*.35,.96,z+d],.022,zinc);
        box([x+s*.28,.126,z+d],[.091,.15,.13],0x383531);
      }
      for(let j=0;j<=6;j++){
        const y=.42+j*.088;
        beam([x+s*.33,y,z],[x+s*.33,y,z+1.05],.012,iron);
        beam([x-.33,y,z+s*.525+.525],[x+.33,y,z+s*.525+.525],.01,zinc);
      }
      for(let j=0;j<12;j++)beam([x+s*.33,.43,z+.09*j],[x+s*.33,.96,z+.09*j],.009,zinc);
    }
    box([x,.41,z+.525],[.67,.04,1.05],0x57534c);
    box([x,1,z],[.76,.06,.062],blue);
  }
  const stains=painted('damp',512,256,(c,w,h,r)=>{
    for(let i=0;i<320;i++){
      const x=w*r(),y=h*(.25+.75*r());
      const g=c.createRadialGradient(x,y,0,x,y,44);
      g.addColorStop(0,'#2f211426');g.addColorStop(1,'#36291b00');
      c.fillStyle=g;c.fillRect(x-44,y-44,88,88);
    }
  },{transparent:true,depthWrite:false});
  for(let i=0;i<17;i++){
    const h=1+r()*4;
    panel([-44+i*8.2,h/2,63],8.4,h,stains);
  }
}

function outside(m,mid,r){
  const {root,box,beam,panel,floor}=m;
  for(const [x,a,z] of [[-47,-1,5],[.6,mid-3.4,0],[mid+3.4,57.7,0]]){
    for(let i=x+1;i<a;i+=2){
      box([i,4.52,z-.18],[1.96,2.64,.11],0x29343b);
      for(const h of [3.25,4.9,5.82])box([i,h,z-.252],[2,.07,.07],zinc);
      if(r()<.53)box([i,4.16,z-.292],[1.95,1.72,.1],r()<.5?0x736855:0x8c8272);
      if(r()<.42)box([i,4.23,z-.39],[2.18,.24,.084],0x62523e,[0,0,r()-.5]);
      if(z===0&&r()<.67)box([i,1.3,-.17],[1.16,.83,.21],0x333e43);
    }
  }
  box([-24,5.95,4],[48,.18,2.3],blue);
  panel([-25,7.53,4.95],9,1.58,board('OGRÓD'));
  panel([76,7.53,4.95],20,1.52,board('Materiały budowlane'));
  panel([47,1.71,-.39],11,3.2,paintTag('NOC'));
  for(const x of [mid-3.12,mid+3.12])box([x,1.8,-.25],[.24,3.6,.68],blue);
  box([mid,3.9,-1.7],[9,.3,3.8],iron);
  for(const s of [-1,1]){
    const a=mid+s*7,b=mid;
    const at=(t,y)=>[a+(b-a)*t,y,-.55-9.7*t];
    for(const h of [4.6,6.8,9.3,12.4,14.7])beam(at(0,h),at(1,h),.13,blue,true);
    for(let k=0;k<=4;k++){
      beam(at(k/4,k===0?0:4.6),at(k/4,14.7),.105,blue,true);
      if(k<4)beam(at(k/4,4.6),at((k+1)/4,6.8),.07,blue,true);
    }
    const p=at(.5,10.85);p[0]+=s*.16;p[2]-=.13;
    panel(p,11.98,3.03,board('Praktiker',true),0xffffff,pi-s*.946);
  }
  for(const y of [6.8,9.3,12.4,14.7])box([mid,y,-.55],[14,.18,.18],blue);
  const trees=[];
  const overgrown=painted('nettles',512,256,(c,w,h,r)=>{
    for(let i=0;i<1500;i++){
      c.strokeStyle=['#7b7347','#51482f','#99904f','#454d29'][i%4];
      const x=w*r(),y=h*(.1+r()*.8);
      c.lineWidth=1+3*r();c.beginPath();c.moveTo(x,h);c.lineTo(x+r()*24-12,y);c.stroke();
    }
  },{alphaTest:.44});
  const bush=bushMaterial();
  function weeds(x,z,s){
    for(let i=0;i<3;i++)panel([x,s/2,z],s*1.48,s,bush??overgrown,0xe3cd8c,i*pi/3+r()*.5);
  }
  for(const x of [-36,-20,-4,12,46,62,78,92]){
    floor([x,.045,-20],8,13,concrete(false),0x6a6b45);
    for(let i=0;i<21;i++)weeds(x+r()*7-3.5,-26+r()*12,.32+r()*.74);
    trees.push([x,-20,3.5+3*r(),0x91915e]);
    for(let i=0;i<4;i++)floor([x-6,.055,-25+i*3.2],3.7,.095,undefined,0xb7b4a1);
  }
  for(let i=0;i<180;i++){
    const x=-47+140*r();
    if(Math.abs(x-mid)>4.8)weeds(x,(x<0||x>58?4:-1)-r()*2,r()*1.7+.3);
  }
  for(let k=0;k<30;k++)floor([mid,.06,-12-k*.83],3.85,.45,concrete(false),0xebe6d3);
  floor([35,.033,76],118,25,concrete(false),0x98948c);
  for(let k=0;k<8;k++)floor([4+k*12,.041,69],.12,10,undefined,0xb7b4a1);
  for(let k=0;k<20;k++)trees.push([k%2?98:-52,3+k*3,8+6*r(),0x8b9b74]);
  for(const x of [3,20,48,74]){
    box([x,1.36,63.53],[2,2.7,.12],0x554634);
    for(let k=0;k<18;k++)weeds(x-4+8*r(),64+2*r(),.36+r());
  }
  avenueTrees(root,trees);
}

export function buildPraktiker(scene,building){
  const frame=shopFrame(building),[[x,z],[a,b]]=frame.front;
  const m=landmark(scene,x,z,Math.atan2(b-z,a-x));
  const r=randomSequence(681);
  shell(m,frame,r);
  interior(m,r);
  outside(m,frame.length/2,r);
  m.finish();
}
