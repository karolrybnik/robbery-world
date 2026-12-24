// Wysokości w metrach, względem punktu startowego. Dla całego miasta
// obowiązuje ta sama siatka niezależnie od jakości grafiki i położenia kamery.
let active=null;
export const setTerrain=grid=>{active=grid};
export const terrainAt=(x,z)=>active?.height(x,z)??0;
export const hasTerrain=()=>!!active;

export function makeTerrain({x0,z0,width,height,step,origin,scale},rows){
  function sample(x,z){
    const u=(x-x0)/step,v=(z-z0)/step;
    const i=Math.floor(u),j=Math.floor(v);
    if(i<0||j<0||i>=width-1||j>=height-1)return 0;
    const a=rows[j],b=rows[j+1];
    const s=i-a.start,t=i-b.start;
    const h00=a.data[s]??0,h10=a.data[s+1]??0,h01=b.data[t]??0,h11=b.data[t+1]??0;
    const dx=u-i,dz=v-j;
    // Ta sama przekątna co w siatce pod kołami.
    return scale*(dx+dz<=1 ? h00+dx*(h10-h00)+dz*(h01-h00)
      :h11+(1-dx)*(h01-h11)+(1-dz)*(h10-h11));
  }
  return {height:sample,origin,step};
}

// Strumieniowo odtwarzamy różnice między kolejnymi wysokościami.
// Odcinki poza miastem nie zajmują pamięci w trakcie gry.
export async function decodeTerrain(stream){
  const reader=stream.getReader();
  let block=new Uint8Array(),offset=0;
  async function fill(target){
    let j=0;
    while(j<target.length){
      if(offset===block.length){
        const {value,done}=await reader.read();
        if(done)throw Error('Niepełny model terenu');
        block=value;offset=0;
      }
      const n=Math.min(block.length-offset,target.length-j);
      target.set(block.subarray(offset,offset+n),j);offset+=n;j+=n;
    }
  }
  const header=new Uint8Array(32);
  await fill(header);
  const view=new DataView(header.buffer);
  const [x0,z0,width,height,step]=[4,8,12,16,20].map(i=>view.getInt32(i,true));
  const origin=view.getFloat32(24,true),scale=view.getFloat32(28,true);
  if(view.getUint32(0)!==0x4e4d5431 || width<2 || height<2 || width*height>70000000 ||
     step!==2 || !(origin>100&&origin<500&&scale>0&&scale<1))throw Error('Nieznany format NMT');
  const row=new Int16Array(width),raw=new Uint8Array(row.buffer),rows=[];
  for(let j=0;j<height;j++){
    await fill(raw);
    let start=width,end=0,n=0;
    for(let i=0;i<width;i++){
      n+=row[i];
      if(n!==0){
        if(Math.abs(n*scale)>180)throw Error('Niepoprawna wysokość NMT');
        if(start===width)start=i;
        end=i+1;
      }
      row[i]=n;
    }
    rows.push({start,data:row.slice(start,end)});
  }
  if(offset<block.length || !(await reader.read()).done)throw Error('Nadmiar danych NMT');
  return makeTerrain({x0,z0,width,height,step,origin,scale},rows);
}

export async function loadTerrain(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),60000);
  try{
    const res=await fetch('assets/maps/rybnik-terrain.bin',{signal:controller.signal});
    if(!res.ok)throw Error('HTTP '+res.status);
    return await decodeTerrain(res.body.pipeThrough(new DecompressionStream('gzip')));
  }catch(error){
    console.warn('Brak NMT, uruchamiam płaską mapę.',error);
    return null;
  }finally{clearTimeout(timer)}
}

// Nachylenie w kierunku jazdy i w poprzek pojazdu. Dłuższy pomiar
// uspokaja zawieszenie na granicach trójkątów i przy małych nierównościach.
export function roadSlope({x,z,heading},reach=1.6){
  const s=Math.sin(heading)*reach,c=Math.cos(heading)*reach;
  return {pitch:Math.atan2(terrainAt(x-s,z-c)-terrainAt(x+s,z+c),2*reach),
          roll:Math.atan2(terrainAt(x+c,z-s)-terrainAt(x-c,z+s),2*reach)};
}
