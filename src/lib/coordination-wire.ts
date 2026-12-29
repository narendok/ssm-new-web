type Projection = {records: {fields?:Record<string,string>}[]};
export type Wire<T> = {data:T; baselines:Record<string,string>};

// Compact older TEST servers at the portal boundary until the RPC is installed.
export function packCoordination<T extends Projection>(data:T):Wire<T>{
  const keys=new Map<string,string>();
  const baselines:Record<string,string>={};
  const records=data.records.map((r,i)=>{
    const value=r.fields?.["lifecycleBaseline"];
    if(typeof value!=="string")return r;
    const key=keys.get(value)??String(i+1);
    keys.set(value,key);
    baselines[key]=value;
    return {...r,fields:{...r.fields,lifecycleBaseline:key}};
  });
  return {data:{...data,records},baselines};
}

export function unpackCoordination<T extends Projection>({data,baselines}:Wire<T>):T{
  const records=data.records.map(r=>{
    const key=r.fields?.["lifecycleBaseline"];
    if(typeof key!=="string")return r;
    const value=baselines[key];
    if(!Object.prototype.hasOwnProperty.call(baselines,key)||typeof value!=="string")
      throw new Error("Missing lifecycle baseline. Retry project sync.");
    return {...r,fields:{...r.fields,lifecycleBaseline:value}};
  });
  return {...data,records};
}
