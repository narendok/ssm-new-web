import { SharedMasterSelect } from "./SharedMasterSelect";

type SupplierOption = { value: string; label: string };

/** Supplier links use the same canonical, literal-search picker as other shared masters. */
export function SharedSupplierSelect({
  options,
  value,
  onChange,
}: {
  options: SupplierOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-1">
      <SharedMasterSelect
        label="Supplier"
        options={options}
        value={value}
        onChange={onChange}
      />
      {!options.length && (
        <span className="text-xs text-muted-foreground">
          Shared supplier master is not connected. No DEMO suppliers are used.
        </span>
      )}
    </div>
  );
}
