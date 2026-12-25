import { unzipSync, strFromU8 } from "fflate";
import { pcbReviewInputs } from "./pcb-review-inputs";
import type { InputSheet } from "./project-inputs";

export type BomSource={combined:boolean;name:string;hash:string;sections:{title:string;rows:string[][]}[];issues:string[]};
export function bomRows(data:string[][], start:number, single:boolean, sheet:string) {
  const issues:string[]=[];
  const rows=data.map((r,index)=>{
    const line=start+index, refs=r[single?4:3]||"", qty=r[single?6:5]||"";
    const count=new Set(refs.split(/[,;\s]+/).filter(Boolean)).size;
    const flags=[];
    if(!r[1]) flags.push("MPN missing");
    if(!count || count!==Number(qty)) flags.push("Check quantity against "+count+" distinct designators");
    if(flags.length) issues.push(sheet+" row "+line+" · "+flags.join(", "));
    return [(r[1]||"Unspecified")+" · "+(r[0]||""),"Reference qty "+(qty||"missing")+" · "+(refs||"no designators"),sheet+" row "+line+" · "+(r[2]||"Manufacturer missing")+(flags.length?" · "+flags.join(", "):"")];
  });
  return {rows,issues};
}
export function verifyRepeatedTop(a:string[][],b:string[][]){
  if(a.length!==41 || b.length!==41)throw Error("Expected 41 TOP lines.");
  a.forEach((r,i)=>r.slice(0,6).forEach((v,j)=>{if(v!==b[i]![j])throw Error("TOP mismatch at "+String.fromCharCode(65+j)+(i+3)+" vs BOT row "+(82+i));}));
}
export async function readReferenceBom(file: File, combined:boolean, expected:string):Promise<BomSource>{
  if(file.size>12*1024*1024)throw Error("Check the reference workbook size.");
  const bytes=await file.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==expected.toLowerCase())throw Error("Workbook differs from the inventoried revision. Select the matching source.");
  const zip=unzipSync(new Uint8Array(bytes),{filter:f=>/^xl\/(sharedStrings|worksheets\/sheet[123])\.xml$/.test(f.name)});
  function xml(path:string){return new DOMParser().parseFromString(strFromU8(zip[path]!),"application/xml")}
  const strings=zip["xl/sharedStrings.xml"]?Array.from(xml("xl/sharedStrings.xml").querySelectorAll("si"),n=>n.textContent??""):[];
  function read(n:number){
    const table=new Map<number,string[]>();
    xml("xl/worksheets/sheet"+n+".xml").querySelectorAll("row").forEach(row=>{
      const fields=Array<string>(7).fill("");
      row.querySelectorAll("c").forEach(c=>{
        const address=c.getAttribute("r")||"";
        if(!/^[A-G]\d+$/.test(address))return;
        const col=address.charCodeAt(0)-65;
        if(col<0||col>6)return;
        const raw=c.querySelector("v")?.textContent??c.querySelector("is")?.textContent??"";
        fields[col]=(c.getAttribute("t")==="s"?strings[Number(raw)]??"":raw).trim();
      });
      table.set(Number(row.getAttribute("r")),fields);
    });
    return (start:number,end:number)=>Array.from({length:end-start+1},(_,i)=>{
      const row=table.get(start+i);
      if(!row?.[1])throw Error("Missing source line "+(start+i));
      return row;
    });
  }
  const base=read(combined?1:2);
  const bot=bomRows(base(3,combined?80:76),3,!combined,combined?"BOT AIS-140 BOM":"OBD_BOT_V3.3.5_AIS-140_BOM_2404");
  const sections=[{title:"BOT · tentative component lines",rows:bot.rows}];
  if(combined){
    const top=read(3)(3,43);
    verifyRepeatedTop(base(82,122),top);
    const result=bomRows(top,3,false,"TOP AIS-140 BOM rs232 remove");
    sections.push({title:"TOP · tentative component lines",rows:result.rows});
    bot.issues.push(...result.issues);
  }
  return {combined,name:file.name,hash,sections,issues:bot.issues};
}
export function buildReferenceBom(sheet:InputSheet|undefined,projectId:string,source:BomSource|undefined,combined:boolean){
  const inputs=pcbReviewInputs(sheet,projectId);
  if(!inputs || !source || source.combined!==combined)return;
  const holds=["EHW · Select assembly revision and reconcile schematic, netlist and placement export.","Purchasing · Confirm alternates and obtain current quotes before ordering.","QA · Verify installed parts and record disposition."];
  return {sections:[
    {title:"Tentative BOM basis",rows:[
      ["Applicability","Reference candidates only. No procurement, build or release authorization.",inputs.reference],
      ["Source",source.name,"SHA-256 "+source.hash],
      ["Counting rule",combined?"BOT rows 82–122 repeat TOP rows 3–43. Counted once on TOP. Sheet2 excluded due to broken formula references.":"Standalone BOT only. Do not add the alternate combined assembly.","No stock, costs or order quantities imported."],
      ["Quantity checks",source.issues.length+" lines flagged for reconciliation","Listed quantity compared with distinct designators."],
    ]},
    {title:"Frozen requirements",rows:inputs.rows},...source.sections,
  ],missingFields:[...inputs.missing,...holds,...source.issues]};
}
