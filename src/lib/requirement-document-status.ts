type Sheet={project_record_id?:string|null;id:string;status:string;scope:string;revision:number};
type Event={sheet_id:string;revision:number;action:string;details:Record<string,unknown>};
export function requirementDocumentStatus(sheet:Sheet,events:readonly Event[]){
  if(!sheet.project_record_id)return;
  if(sheet.status==="Approved")return "Frozen Rev "+sheet.revision+" · Verify each draft’s source revision in Vault.";
  const revisions=events.filter(e=>e.sheet_id===sheet.id&&e.action==="approve"&&Number.isInteger(e.revision)&&
    e.revision>0&&e.revision<sheet.revision&&e.details["projectId"]===sheet.project_record_id&&e.details["scope"]===sheet.scope);
  const previous=Math.max(0,...revisions.map(e=>e.revision));
  return "Rev "+sheet.revision+" is unapproved. "+(previous?"Last recorded approval · Rev "+previous+". ":"")+"Existing drafts retain their saved baseline.";
}
