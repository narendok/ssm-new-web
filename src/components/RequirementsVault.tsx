import {useState,type ReactNode} from "react";
import {FolderOpen} from "lucide-react";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";

export function RequirementsVault({status,project,render}:{status:string;project:string;render:()=>ReactNode}){
 const [open,setOpen]=useState(false);
 return <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-1.5 text-xs">
   <span>{status}</span>
   <button type="button" className="inline-flex items-center gap-1.5 rounded border bg-card px-2 py-1 font-medium text-primary" onClick={()=>setOpen(true)}><FolderOpen className="size-4"/>Project Vault</button>
   {open&&<Dialog open onOpenChange={setOpen}>
    <DialogContent className="flex h-[94dvh] w-[97vw] max-w-none flex-col gap-2 overflow-hidden p-4 sm:max-w-none">
     <div className="shrink-0 pr-20">
      <DialogTitle className="truncate text-sm">{project}</DialogTitle>
      <DialogDescription className="text-xs">{status}</DialogDescription>
     </div>
     <div className="min-h-0 flex-1 overflow-y-auto">{render()}</div>
    </DialogContent>
   </Dialog>}
 </div>;
}
