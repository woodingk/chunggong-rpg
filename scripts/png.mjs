// 외부 의존성 없는 PNG 읽기 · 쓰기(8비트 RGBA, 인터레이스 없음). QA 스크립트와 노드 테스트가 함께 쓴다.
import {inflateSync,deflateSync,crc32} from 'node:zlib';
export function decodePng(buffer){
 let pos=8,width=0,height=0,depth=0,type=0;const idat=[];
 while(pos<buffer.length){
  const len=buffer.readUInt32BE(pos),kind=buffer.toString('ascii',pos+4,pos+8),data=buffer.subarray(pos+8,pos+8+len);
  if(kind==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);depth=data[8];type=data[9];}
  if(kind==='IDAT')idat.push(data);
  pos+=12+len;
 }
 if(depth!==8||(type!==6&&type!==2))throw Error('8비트 RGB/RGBA PNG 만 지원합니다.');
 const channels=type===6?4:3,raw=inflateSync(Buffer.concat(idat)),stride=width*channels,rows=Buffer.alloc(stride*height);
 for(let y=0;y<height;y++){
  const filter=raw[y*(stride+1)],row=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1));
  for(let x=0;x<stride;x++){
   const a=x>=channels?rows[y*stride+x-channels]:0,b=y?rows[(y-1)*stride+x]:0,c=x>=channels&&y?rows[(y-1)*stride+x-channels]:0;
   const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
   const pred=[0,a,b,(a+b)>>1,pa<=pb&&pa<=pc?a:pb<=pc?b:c][filter];
   rows[y*stride+x]=(row[x]+pred)&255;
  }
 }
 const data=new Uint8ClampedArray(width*height*4);
 for(let i=0,j=0;i<width*height;i++,j+=channels){data[i*4]=rows[j];data[i*4+1]=rows[j+1];data[i*4+2]=rows[j+2];data[i*4+3]=channels===4?rows[j+3]:255;}
 return {width,height,data};
}
function chunk(kind,data){
 const len=Buffer.alloc(4);len.writeUInt32BE(data.length);
 const body=Buffer.concat([Buffer.from(kind,'ascii'),data]);
 const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(body)>>>0);
 return Buffer.concat([len,body,crc]);
}
export function encodePng({width,height,data}){
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
 const raw=Buffer.alloc((width*4+1)*height);
 for(let y=0;y<height;y++){raw[y*(width*4+1)]=0;Buffer.from(data.buffer,data.byteOffset+y*width*4,width*4).copy(raw,y*(width*4+1)+1);}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
