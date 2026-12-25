import { useId, type ReactNode } from "react";
import { Input } from "@/ui/shadcn/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { Switch } from "@/ui/shadcn/switch";
import { OptionLabel } from "../8-3-options/8-option-label";

export function SubHeader({ children }: { children: ReactNode; }) {
    return (
        <div className="pt-2 text-muted-foreground border-b">
            {children}
        </div>
    );
}

function OptionRow({ id, label, tip, children }: { id: string; label: string; tip?: ReactNode; children: ReactNode; }) {
    return (
        <div className="min-h-7 flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip={tip}>
                {label}
            </OptionLabel>
            {children}
        </div>
    );
}

export type SelectItems<T extends string | number> = readonly (readonly [label: string, value: T])[];

export function SelectRow<T extends string | number>({ label, tip, items, value, onChange }: { label: string; tip?: ReactNode; items: SelectItems<T>; value: T; onChange: (value: T) => void; }) {
    const id = useId();
    return (
        <OptionRow id={id} label={label} tip={tip}>
            <Select
                value={String(value)}
                onValueChange={(text) => {
                    const item = items.find(([, itemValue]) => String(itemValue) === text);
                    if (item) {
                        onChange(item[1]);
                    }
                }}
            >
                <SelectTrigger id={id} className="min-w-36" size="sm">
                    <SelectValue />
                </SelectTrigger>

                <SelectContent position="popper" align="end">
                    {items.map(
                        ([itemLabel, itemValue]) => (
                            <SelectItem value={String(itemValue)} key={itemValue}>
                                {itemLabel}
                            </SelectItem>
                        )
                    )}
                </SelectContent>
            </Select>
        </OptionRow>
    );
}

export function SwitchRow({ label, tip, checked, onChange }: { label: string; tip?: ReactNode; checked: boolean; onChange: (checked: boolean) => void; }) {
    const id = useId();
    return (
        <OptionRow id={id} label={label} tip={tip}>
            <Switch id={id} checked={checked} onCheckedChange={onChange} />
        </OptionRow>
    );
}

/** Whole number field. Values in range apply while typing; anything else is corrected on blur. */
export function NumberRow({ label, tip, value, min, max, onChange }: { label: string; tip?: ReactNode; value: number; min: number; max: number; onChange: (value: number) => void; }) {
    const id = useId();
    return (
        <OptionRow id={id} label={label} tip={tip}>
            <Input
                id={id}
                className="w-24 h-7"
                type="number"
                min={min}
                max={max}
                step={1}
                defaultValue={value}
                onChange={(e) => {
                    const next = e.target.valueAsNumber;
                    if (Number.isInteger(next) && next >= min && next <= max) {
                        onChange(next);
                    }
                }}
                onBlur={(e) => {
                    const typed = e.target.valueAsNumber;
                    const next = Number.isFinite(typed) ? Math.min(max, Math.max(min, Math.round(typed))) : value;
                    e.target.value = String(next);
                    onChange(next);
                }}
            />
        </OptionRow>
    );
}

export function ColorRow({ label, tip, value, onChange }: { label: string; tip?: ReactNode; value: string; onChange: (value: string) => void; }) {
    const id = useId();
    return (
        <OptionRow id={id} label={label} tip={tip}>
            <input
                id={id}
                className="p-0.5 w-12 h-7 bg-transparent border rounded cursor-pointer"
                type="color"
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </OptionRow>
    );
}
