import { unzipSync, strFromU8 } from "fflate";
import { pcbReviewInputs } from "./pcb-review-inputs";
import type { InputSheet } from "./project-inputs";

export type BomSource={pinout?:boolean;combined:boolean;name:string;hash:string;sections:{title:string;rows:string[][]}[];issues:string[]};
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
async function readWorkbook(file:File,expected:string){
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
      const fields=Array<string>(9).fill("");
      row.querySelectorAll("c").forEach(c=>{
        const address=c.getAttribute("r")||"";
        if(!/^[A-I]\d+$/.test(address))return;
        const col=address.charCodeAt(0)-65;
        if(col<0||col>8)return;
        const raw=c.querySelector("v")?.textContent??c.querySelector("is")?.textContent??"";
        fields[col]=(c.getAttribute("t")==="s"?strings[Number(raw)]??"":raw).trim();
      });
      table.set(Number(row.getAttribute("r")),fields);
    });
    return (start:number,end:number)=>Array.from({length:end-start+1},(_,i)=>{
      const row=table.get(start+i);
      if(!row)throw Error("Missing source line "+(start+i));
      return row;
    });
  }
  return {hash,read};
}
export async function readReferenceBom(file: File, combined:boolean, expected:string):Promise<BomSource>{
  const {hash,read}=await readWorkbook(file,expected);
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
  if(!inputs || !source || source.pinout || source.combined!==combined)return;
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

export function pinRows(data:string[][],sheet:string) {
  if(data.length!==16 || new Set(data.map(row=>row[2])).size!==16)throw Error("Check connector positions");
  return data.map((r,i)=>{
    if(r[1]!=="PIN "+(i+1)||!/^PIN ([1-9]|1\d|20)$/.test(r[2]??"")||!r[3])throw Error("Check "+sheet+" row "+(i+3));
    return [r[1]+" → "+r[2], [r[3],r[4],r[5]&&r[5]+" mm²",r[7]].filter(Boolean).join(" · "),
      [sheet+" row "+(i+3),r[6]&&"Label: "+r[6],r[8]].filter(Boolean).join(" · ")];
  });
}
export async function readPinout(file:File,expected:string):Promise<BomSource>{
  const {hash,read}=await readWorkbook(file,expected);
  const issues=["EHW · Reconcile changed workbook against the controlled drawing and confirm connector orientation.",
    "EHW / QA · Confirm board revision, harness and lot cut-in. Resolve conflicting pin 9 and 14 labels and the row 20 note before wiring.",
    "Firmware · Confirm vehicle profile and CAN applicability. Keep optional RPM out of acceptance until approved."];
  const variants=read(3)(2,19);
  const rows:string[][]=[];
  variants.forEach((r,i)=>{
    if(!r[1]||r[1]==="Open reference")return;
    if(!r[0]&&rows.length){const last=rows[rows.length-1]!;last[1]+=" "+r[1];last[2]=last[2]!.split("–")[0]+"–"+(i+2);}
    else rows.push([r[0]||"Scope",r[1],"Variant Applicability row "+(i+2)]);
  });
  const sections=[{title:"Variant applicability · reference only",rows}];
  ["OLD-AIS140(for alReady 50 unit)","New PCB-AIS140"].forEach((sheet,i)=>{
    const get=read(i+1),header=get(2,2)[0]!;
    sections.push({title:(i?"New PCB":"First 50 units")+" · connector orientation",rows:[
      ["Connector A",header[1]!,sheet+" B2"],["Connector B",header[2]!,sheet+" C2"],["Unverified note",get(20,20)[0]![1]!,sheet+" B20"]]});
    sections.push({title:(i?"New PCB":"First 50 units")+" · pin map",rows:pinRows(get(3,18),sheet)});
  });
  const oldPins=read(1)(3,18),newPins=read(2)(3,18);
  const differences=oldPins.flatMap((old,i)=>{
    const next=newPins[i]!;
    if(old.slice(1).join("|")===next.slice(1).join("|"))return [];
    return [[old[1]+" · row "+(3+i),"First 50: "+old[3]+" · "+old[4],"New PCB: "+next[3]+" · "+next[4]+" · Compare both pin maps before use."]];
  });
  if(differences.length)sections.unshift({title:"Changed rows · check functions and notes",rows:differences});
  return {pinout:true,combined:false,name:file.name,hash,sections,issues};
}
export function buildPinout(sheet:InputSheet|undefined,id:string,source:BomSource|undefined){
  const inputs=pcbReviewInputs(sheet,id);
  if(!inputs||!source?.pinout)return;
  return {sections:[{title:"Connector comparison · engineering review only",rows:[
    ["Hold","Reference changed. No assembly selected. Do not use for wiring or release.",inputs.reference],
    ["Source",source.name,"SHA-256 "+source.hash],...source.issues.map(issue=>["Open",issue,"Owner review required"])]},
    {title:"Frozen requirements",rows:inputs.rows},...source.sections],missingFields:[...inputs.missing,...source.issues]};
}
