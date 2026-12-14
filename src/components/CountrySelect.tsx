"use client";

import { COUNTRIES, flagUrl } from "@/lib/countries";
import { Select } from "./ui";

export function CountrySelect({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-6 w-9 shrink-0 place-items-center overflow-hidden rounded-sm bg-surface-2">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={flagUrl(value, 40)} alt="" className="size-full object-cover" />
        )}
      </span>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Sin nacionalidad</option>
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
