export const trailerInput = {
  id:"AIS140-A3-TRAILER-ID",name:"Trailer RFID identification",cat:"Project-specific",
  depts:["EHW","FW","QA"],unit:"",trigger:"Trailer identification in the source scope",std:"",val:""
};
export function structuredScope(text:string){
  const result:Record<string,string>={};
  const conflicts=new Set<string>();
  for(const line of text.split(/\r?\n/)){
    const match=/^\s*(INT-\d{4}|AIS140-A3-TRAILER-ID)\s*=\s*(.+?)\s*$/.exec(line);
    if(!match)continue;
    const id=match[1]!,value=match[2]!.trim();
    if(!value||value.length>2000||conflicts.has(id)|| (id in result&&result[id]!==value)){
      conflicts.add(id);
      delete result[id];
    } else result[id]=value;
  }
  return result;
}
