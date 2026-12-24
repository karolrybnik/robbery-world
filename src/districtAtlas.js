// Wspólna tekstura fasad. 10 kolumn × 10 rzędów. 80 pól okien, 10 wejść,
// bramy, witryny i ślepe ściany. Rysujemy raz, bez połączenia z usługą AI.
import * as THREE from 'three';
import { makeCanvas } from './builders.js';
import { CELL, openingOf } from './facadeCells.js';

const SIZE = CELL;

export function facadeAtlas() {
  const canvas = makeCanvas(SIZE*10,SIZE*10);
  const ctx = canvas.getContext('2d');
  let seed = 2473;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
  function rect(x,y,w,h,style) {
    ctx.fillStyle = style;
    ctx.fillRect(x,y,w,h);
  }
  function gradient(y,h,...colors) {
    const grad = ctx.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  }
  function glass(x,y,w,h,blind) {
    const shade = Math.floor(random()*22);
    // Czysty niebieski: tu shader (facadeShader.js) wstawia pokój widoczny pod właściwym kątem.
    rect(x,y,w,h,'#0000fa');
    let drop=0;
    if (blind) {
      drop = Math.floor(h*(.16+random()*.8));
      rect(x,y,w,drop,'#aaa9a1');
      for (let k=1;k<drop;k+=3) rect(x,y+k,w,1,'#686863');
      rect(x,y+drop,w,2,'#191919');
    } else {
      const gap = random()*.42;
      for(let k=0;k<w;k+=2) {
        if(Math.abs(k/w-.5)<gap) continue;
        const light = 140 + 31*Math.sin(k*1.22) + shade;
        rect(x+k,y,2,h,'rgba('+light+','+light+','+(light-5)+',.54)');
      }
    }
    rect(x,y,w,h,gradient(y,h,'#0006','#0000','#0000','#74869424'));
    rect(x,y,w,2,'#0a121780');
    rect(x,y,1.3,h,'#0008');
    rect(x,y+h-1,w,1,'#d7e4f236');
    // Kanał alfa steruje odbiciem. Ściana pozostaje nieprzezroczysta.
    ctx.save();ctx.globalCompositeOperation='destination-out';
    rect(x+1,y+1,w-2,h-2,'rgba(0,0,0,.24)');
    if(h-drop>2) rect(x+1,y+drop+1,w-2,h-drop-2,'rgba(0,0,0,.63)');
    ctx.restore();
  }
  for(let id=0;id<100;id++) {
    ctx.save();
    ctx.translate(id%10*SIZE,Math.floor(id/10)*SIZE);
    ctx.beginPath();ctx.rect(0,0,SIZE,SIZE);ctx.clip();
    // Zielony kanał koduje udział barwionego tynku. Ramy pozostają neutralne.
    rect(0,0,SIZE,SIZE,'#00fa00');
    const door = id>=80 && id<90, gate = id>=90 && id<94, shop = id>=94 && id<98;
    const balcony = id>=70 && id<80, small = id>=60 && id<70;
    const panels = id>=20 && id<40;
    const frame = id<40 && id>=20?'#faf9f5':['#e7e5df','#d4d1c9','#f4f3ef','#69594e','#52575b'][id%5];
    if(panels) {
      rect(0,3,SIZE,1,'#0004'); rect(3,0,1,SIZE,'#0003');
      rect(0,4,SIZE,1,'#fff9'); rect(4,0,1,SIZE,'#fff9');
    }
    const hole = openingOf(id);
    if (hole) {
      const {x,y,w,h} = hole;
      // Wnęka, cień nadproża i parapet z zaciekami.
      rect(x-6,y-5,w+12,h+12,'#00000012');
      rect(x-4,y-4,w+8,h+8,'#89877f');
      rect(x-2,y-2,w+6,h+5,'#c7c7c4');
      rect(x,y,w,h,'#252426');rect(x+1,y+1,w-2,h-2,frame);
      if (gate) {
        rect(x+3,y+3,w-6,h-3,gradient(y,h,'#3b3c39','#737473','#393937'));
        for(let i=5;i<h;i+=6) rect(x+3,y+i,w-6,1,'#0008');
        rect(x+w/2-5,y+h-27,10,3,'#ccc');
      } else if (door) {
        rect(x+4,y+4,w-8,h-4,['#352e29','#465255','#655041'][id%3]);
        glass(x+11,y+10,w-22,h*.52,false);
        rect(x+8,y+90,2,19,'#ccc7bb');
        rect(x+12,y+105,w-24,28,'#17141044');
        rect(x+w+8,y+65,8,16,'#3c3a36');rect(x+w+9,y+68,6,3,'#beb7a9');
      } else {
        const n = shop||small?4:balcony||w>110?3:2;
        const pitch = (w-4)/n;
        const blind = random()<.27;
        for(let i=0;i<n;i++) {
          const left = x+4+i*pitch;
          glass(left,y+4,pitch-4,h-8,blind || random()<.13);
          if(id>=40 && id<60) rect(left,y+24,pitch-4,4,frame);
        }
        rect(x-6,y+h+4,w+12,14,gradient(y+h+4,14,'#140d094a','#10090000'));
        rect(x-7,y+h+1,w+14,3,'#b3b0a8');
        rect(x-7,y+h,w+14,1,'#f8f6f1');
        for (const edge of [x-4,x+w+2]) rect(edge,y+h+4,3,28,gradient(y+h+4,28,'#49372418','#49372400'));
      }
      rect(x,y,w,8,gradient(y,8,'#0a050441','#0000'));
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; // całkowita część współrzędnej to numer pokoju (facadeCells.js)
  return map;
}
