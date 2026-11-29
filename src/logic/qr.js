import qrcode from 'qrcode-generator';

// UPI QR as a PNG (base64), drawn in plain JS so no extra native module is needed.
export const upiLink=(upi,name,amount,note)=>`upi://pay?pa=${encodeURIComponent(upi).replace('%40','@')}&pn=${encodeURIComponent(name||'')}&am=${Math.round(amount)}&cu=INR&tn=${encodeURIComponent(note||'')}`;

const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
const chunk=(type,data)=>{const t=[...type].map(c=>c.charCodeAt(0)),body=new Uint8Array([...t,...data]);return [...u32(data.length),...body,...u32(crc32(body))];};
// zlib stream with uncompressed blocks: simple and always valid.
function zlib(raw){
  const out=[0x78,0x01];let a=1,b=0;
  for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i);out.push(i+n>=raw.length?1:0,n&255,n>>8,~n&255,(~n>>8)&255);
    for(let j=i;j<i+n;j++){out.push(raw[j]);a=(a+raw[j])%65521;b=(b+a)%65521;}}
  return out.concat(u32(((b<<16)|a)>>>0));
}
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const base64=b=>{let s='';for(let i=0;i<b.length;i+=3){const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);
  s+=B64[(n>>18)&63]+B64[(n>>12)&63]+(i+1<b.length?B64[(n>>6)&63]:'=')+(i+2<b.length?B64[n&63]:'=');}return s;};

export function qrPng(text,scale=8,margin=4){
  const q=qrcode(0,'M');q.addData(text);q.make();
  const n=q.getModuleCount(),size=(n+margin*2)*scale,row=size+1,raw=new Uint8Array(row*size);
  for(let y=0;y<size;y++){raw[y*row]=0;const my=Math.floor(y/scale)-margin;
    for(let x=0;x<size;x++){const mx=Math.floor(x/scale)-margin,dark=mx>=0&&my>=0&&mx<n&&my<n&&q.isDark(my,mx);raw[y*row+1+x]=dark?0:255;}}
  const png=[137,80,78,71,13,10,26,10,...chunk('IHDR',[...u32(size),...u32(size),8,0,0,0,0]),...chunk('IDAT',zlib(raw)),...chunk('IEND',[])];
  return base64(png);
}
