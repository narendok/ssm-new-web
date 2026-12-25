import type { ReactNode } from "react";

export function DvpCaseList({rows, renderSource}: {
  rows: readonly string[][];
  renderSource?: (source:string)=>ReactNode;
}) {
  return <div className="grid gap-3 text-xs [overflow-wrap:anywhere]" aria-label="Planned verification cases">
    {rows.map(([field, value, source], i)=>{
      const lines = (value || "").split(/\r?\n/).filter(Boolean);
      const fields = lines.flatMap(line=>line.split(/ · (?=Fixture:|Method \/ sample \/ configuration:|Acceptance criteria:|Planned only · not executed)/)
        .map(part=>part.startsWith("Planned only · not executed") ? "Status: "+part : part));
      return <article key={i} className="overflow-hidden rounded-lg border print:break-inside-avoid">
        <h4 className="bg-muted/60 px-3 py-2 font-semibold">{field || "Test definition needed"}</h4>
        <dl className="divide-y">
          {fields.map((line,j)=>{
            const split=line.indexOf(":");
            const label=split>0 ? line.slice(0,split) : "Details";
            const content=split>0 ? line.slice(split+1).trim() : line;
            return <div key={j} className="grid gap-1 px-3 py-1.5 sm:grid-cols-[30%_1fr]">
              <dt className="font-medium text-muted-foreground">{label}</dt>
              <dd className={label==="Status" || label==="Acceptance criteria" ? "font-semibold" : ""}>{content}</dd>
            </div>;
          })}
        </dl>
        <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">Source · {source ? renderSource?.(source) ?? source : "Source reference not recorded"}</div>
      </article>;
    })}
  </div>;
}
