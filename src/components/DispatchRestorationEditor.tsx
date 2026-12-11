import { Button } from "@/components/ui/button";
import { dispatchRestorationColumns, dispatchRestorationControls, parseDispatchRestorationRows } from "@/lib/hardware-retest-evidence";

const fieldClass = "min-w-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm";
const labels = {
  "DEBUG JUMPER": "Debug jumpers",
  "TEMPORARY OVERRIDE": "Temporary overrides",
  "PRODUCTION FIRMWARE": "Production firmware",
  "FINAL INSPECTION": "Final inspection",
};

export function DispatchRestorationEditor({value, disabled, onChange}: {value:string; disabled:boolean; onChange:(value:string)=>void}) {
  const saved = parseDispatchRestorationRows(value)?.map(([control = "", ...fields]) => [control.trim(), ...fields]);
  if (!saved || saved.some(row => row.length !== dispatchRestorationColumns.length || !dispatchRestorationControls.some(control => control === row[0]))) {
    return <label className="grid gap-1 text-xs">Shipping restoration checklist · correct the saved row format
      <textarea className={fieldClass} rows={6} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}/>
    </label>;
  }
  return <fieldset disabled={disabled} className="grid gap-2 rounded-md border border-border p-3 text-xs">
    <legend className="px-1 font-medium">Shipping restoration checklist</legend>
    {dispatchRestorationControls.map(control => {
      const otherRows = saved.filter(row => row[0] !== control);
      const controlRows = saved.filter(row => row[0] === control);
      const canExclude = control === "DEBUG JUMPER" || control === "TEMPORARY OVERRIDE";
      const blank = () => [control, "", "", "", "", "", "", ""];
      const rows = controlRows.length ? controlRows : [blank()];
      const save = (next: string[][]) => onChange(JSON.stringify([...otherRows, ...next]));
      return <details key={control} className="rounded-md border border-border px-2 py-1.5">
        <summary className="cursor-pointer font-medium">{labels[control]} {controlRows.length > 0 && <span className="font-normal text-muted-foreground">· {controlRows.length}</span>}</summary>
        {rows.map((row, index) => {
          const update = (column: number, text: string) => save(rows.map((candidate, position) =>
            position !== index ? candidate : candidate.map((cell, cellColumn) => {
              if (cellColumn === column) return text;
              return column === 6 && text === "NA" && cellColumn >= 2 && cellColumn <= 5 ? "" : cell;
            })));
          return <div key={index} className="mt-2 grid gap-2 rounded-md bg-muted/30 p-2 sm:grid-cols-2">
            <label className="grid gap-1">Item<input className={fieldClass} value={row[1] ?? ""} onChange={event => update(1,event.target.value)}/></label>
            <label className="grid gap-1">Result<select className={fieldClass} value={row[6] ?? ""} onChange={event => update(6,event.target.value)}>
              <option value="">Awaiting verification</option><option value="VERIFIED">Verified</option>
              {canExclude && <option value="NA">Not applicable</option>}
            </select></label>
            {row[6] !== "NA" && dispatchRestorationColumns.slice(2,6).map((label,i) => <label className="grid gap-1" key={label}>{label}
              <input className={fieldClass} value={row[i+2] ?? ""} onChange={event => update(i+2,event.target.value)}/>
            </label>)}
            <label className="grid gap-1 sm:col-span-2">{row[6] === "NA" ? "Reason and evidence" : "Evidence reference"}
              <input className={fieldClass} value={row[7] ?? ""} onChange={event => update(7,event.target.value)}/>
            </label>
            {rows.length > 1 && <Button type="button" size="sm" variant="ghost" className="justify-self-start"
              onClick={() => save(rows.filter((_,position) => position !== index))}>Remove item {index+1}</Button>}
          </div>;
        })}
        {canExclude && !rows.some(row => row[6] === "NA") && <Button className="mt-2" type="button" size="sm" variant="outline"
          onClick={() => save([...rows,blank()])}>Add item</Button>}
      </details>;
    })}
  </fieldset>;
}
