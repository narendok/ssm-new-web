import {deflateSync,inflateSync,strFromU8,strToU8} from "fflate";

export function compactBom(snapshot:Record<string,unknown>){
  const sections=snapshot["sections"];
  if(!Array.isArray(sections)||!sections.length) throw Error("Missing BOM sections");
  const bytes=strToU8(JSON.stringify(sections));
  if(bytes.length>128000)throw Error("BOM exceeds reference size");
  const compressed=deflateSync(bytes,{level:9});
  if(compressed.length>7000)throw Error("BOM exceeds storage limit");
  return {...snapshot,sections:[],bomDeflateV1:btoa(String.fromCharCode(...compressed))};
}

export function expandBom(snapshot:Record<string,unknown>){
  const encoded=snapshot["bomDeflateV1"];
  if(encoded===undefined)return snapshot;
  try{
    if(typeof encoded!=="string"||encoded.length>9400||!["PINOUT-REFERENCE","BOT-REFERENCE","ASSEMBLY-REFERENCE"].includes(String(snapshot["templateType"])))return;
    const out=inflateSync(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{out:new Uint8Array(128001)});
    if(out.length>128000)return;
    const sections=JSON.parse(strFromU8(out));
    if(Array.isArray(sections)&&sections.length)return {...snapshot,sections} as Record<string,unknown>;
  }catch{return}
  return undefined;
}
