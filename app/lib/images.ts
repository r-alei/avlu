import { AppError } from "./domain.ts";
export const LOGO_MAX=256*1024;
export function inspectLogo(bytes:Uint8Array,mime:string){
 if(bytes.length<24||bytes.length>LOGO_MAX)throw new AppError("Logo en fazla 256 KB olmalı.");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let width=0,height=0;
 const ascii=(a:number,b:number)=>String.fromCharCode(...bytes.slice(a,b));
 if(mime==="image/png"&&bytes.slice(0,8).every((b,i)=>b===[137,80,78,71,13,10,26,10][i])&&ascii(12,16)==="IHDR") {width=view.getUint32(16);height=view.getUint32(20);}
 else if(mime==="image/jpeg"&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217){
  let pos=2;while(pos+4<bytes.length){if(bytes[pos++]!==255)break;while(bytes[pos]===255)pos++;const marker=bytes[pos++];if(marker===218||marker===217)break;if(marker===1||(marker>=208&&marker<=215))continue;if(pos+2>bytes.length)break;const size=view.getUint16(pos);if(size<2||pos+size>bytes.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&size>=7){height=view.getUint16(pos+3);width=view.getUint16(pos+5);break;}pos+=size;}
 }
 else if(mime==="image/webp"&&ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP"&&view.getUint32(4,true)+8===bytes.length){
  const kind=ascii(12,16);if(kind==="VP8X"&&bytes.length>=30){width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);}
  else if(kind==="VP8L"&&bytes.length>=25&&bytes[20]===47){width=1+bytes[21]+((bytes[22]&63)<<8);height=1+((bytes[22]>>6)|(bytes[23]<<2)|((bytes[24]&15)<<10));}
  else if(kind==="VP8 "&&bytes.length>=30&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42){width=view.getUint16(26,true)&16383;height=view.getUint16(28,true)&16383;}
 }
 if(!width||!height||width>2048||height>2048)throw new AppError("En fazla 2048×2048 boyutunda PNG, JPEG veya WebP logo yükleyin.");
 return {width,height};
}
