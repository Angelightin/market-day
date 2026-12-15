// Original block illustration. Low-resolution canvas keeps the hard edges of pixel art.
export function drawShop(canvas, level, busy) {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.scale(2, 2);
  function rect(x,y,w,h,color) { c.fillStyle = color; c.fillRect(x,y,w,h); }
  function poly(points,color) {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x,y], i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.closePath();
    c.fill();
  }
  function tree(x,y,size) {
    const d = size;
    rect(x-2,y+5,4,d,'#725844');
    rect(x-d,y-d,d*2,d+15,'#527951');
    rect(x-d+4,y-d-5,d*2-8,8,'#527951');
    rect(x-d-3,y-d+7,d*2+6,10,'#628b56');
    rect(x-d+3,y-d+2,d,6,'#82a766');
    rect(x+d-5,y+5,4,4,'#486f49');
  }
  function customer(x,y,coat,skin) {
    rect(x-6,y+21,13,3,'#9b9b75');
    rect(x-3,y+13,3,9,'#35463d');
    rect(x+2,y+13,3,8,'#35463d');
    rect(x-5,y+4,11,11,coat);
    rect(x-3,y-3,7,8,skin);
    rect(x-4,y-5,8,3,'#38352e');
    rect(x+6,y+10,5,8,'#f1d89c');
  }
  rect(0,0,320,160,'#d9e8ba');
  rect(0,37,320,10,'#d0dfa9');
  rect(0,83,320,77,'#bdd095');
  for (let x = 4; x < 320; x += 13) {
    const y = 93 + (x * 19 % 65);
    rect(x,y,6,2,'#9eb97f');
    rect(x+3,y-2,2,2,'#9eb97f');
  }
  poly([[0,132],[320,112],[320,152],[0,160]],'#d5c6a3');
  poly([[0,137],[320,118],[320,120],[0,140]],'#ece1bd');
  for (let x = 8; x < 320; x += 21) rect(x,145 - Math.floor(x/16),13,1,'#b7aa8a');
  tree(37,71,22); tree(68,86,13); tree(270,71,22); tree(303,83,15);
  rect(67,105,19,4,'#725844'); rect(69,109,3,5,'#625947'); rect(80,109,3,5,'#625947');
  const left = level ? 83 : 102;
  const right = level ? 233 : 211;
  const top = level === 2 ? 36 : 52;
  const width = right - left;
  const accent = level ? '#426f50' : '#bf6349';
  poly([[left-10,115],[right+14,115],[right+30,128],[left-14,135]],'#aeb185');
  poly([[right,top],[right+18,top+14],[right+18,109],[right,119]],'#b99d71');
  rect(left,top,width,67+(52-top),'#f5e3ba');
  rect(left,top,width,4,'#344e3e');
  rect(left+6,top+8,width-12,16,accent);
  c.fillStyle = '#fff6db';
  c.font = 'bold 9px monospace';
  c.textAlign = 'center';
  c.fillText(level === 2 ? 'MARKET' : 'LAVKA',left+width/2,top+19);
  rect(left+10,top+31,width-52,28,'#334d3c');
  rect(left+15,top+36,width-62,19,'#80a491');
  rect(left+20,top+46,width-73,3,'#4e6148');
  for (let x = left+22; x < right-52; x += 8) rect(x,top+40,4,6,(x % 3) ? '#f5cb6b' : '#c16c51');
  rect(right-32,top+33,23,113-top-32,'#456d5f');
  rect(right-29,top+38,17,12,'#bcd6ac');
  rect(right-16,top+55,3,3,'#ffd484');
  for (let x = left; x < right; x += 12) {
    poly([[x,top+25],[Math.min(x+12,right),top+25],[Math.min(x+11,right)+2,top+34],[x+2,top+34]],
      (x-left)%24 ? '#fff1cc' : accent);
  }
  rect(left-1,114,width+3,4,'#826550');
  rect(left+6,119,width-12,3,'#f0e2bd');
  rect(left-10,106,13,10,'#a66e45'); rect(left-12,103,17,3,'#ca925f');
  rect(left-9,100,4,4,'#ba5143'); rect(left-2,99,4,5,'#de7458');
  customer(135,111,'#d78155','#f2c08b');
  customer(229,115,'#496761','#c78f6c');
  if (busy) {
    customer(165,118,'#896986','#e0a975');
    customer(254,110,'#75894d','#f2c08b');
  }
}
