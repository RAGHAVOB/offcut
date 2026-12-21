// ZIP store, UTF-8 filenames, one local record per layout and a central directory.
export function zip(files){
 const enc=new TextEncoder(),chunks=[],entries=[]
 const u16=x=>[x&255,(x>>>8)&255],u32=x=>[...u16(x),...u16(x>>>16)]
 let pos=0
 for(const [key,value] of Object.entries(files)){
  const name=enc.encode(key),data=enc.encode(value)
  let crc=-1
  for(let byte of data){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const common=[20,0,0,8,0,0,0,0,33,0,...u32(~crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0]
  const header=new Uint8Array([80,75,3,4,...common,...name])
  chunks.push(header,data)
  entries.push(new Uint8Array([80,75,1,2,20,0,...common,0,0,0,0,0,0,0,0,0,0,...u32(pos),...name]))
  pos+=header.length+data.length
 }
 const end=new Uint8Array([80,75,5,6,0,0,0,0,...u16(entries.length),...u16(entries.length),...u32(entries.reduce((n,s)=>n+s.length,0)),...u32(pos),0,0])
 return new Blob([...chunks,...entries,end],{type:'application/zip'})
}
