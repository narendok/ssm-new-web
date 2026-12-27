import {Button} from "@/components/ui/button";
import {SharedMasterSelect} from "./SharedMasterSelect";
import {Plus} from "lucide-react";

export function AddInventoryPartButton({onClick, expanded}: {onClick:()=>void; expanded?:boolean}) {
  return <Button type="button" variant="outline" aria-expanded={expanded} onClick={onClick}>
    <Plus className="size-4" aria-hidden="true"/>{expanded ? "Close inventory" : "Add Inventory part"}
  </Button>;
}

export function InventoryPartAdd({label,options,value,onChange,onAdd,disabled=false}:{
  label:string;options:{value:string;label:string}[];value:string;
  onChange:(id:string)=>void;onAdd:()=>void;disabled?:boolean;
}){
  return <>
    <SharedMasterSelect label={label} value={value} options={options} onChange={onChange}/>
    <Button type="button" variant="outline" disabled={disabled||!value||!options.some(p=>p.value===value)} onClick={onAdd}>Add Part</Button>
  </>;
}
