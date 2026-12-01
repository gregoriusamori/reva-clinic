"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useDebounce } from "@/hooks/use-clinic";
import { sanitizeSearch, unwrap } from "@/lib/utils";

type PatientOption = { id: string; full_name: string; medical_record_no: string; nik: string | null; phone: string | null };

/** Combobox pencarian pasien (nama / no. RM / NIK). */
export function PatientPicker({
  value,
  onChange,
  invalid,
}: {
  value?: string;
  onChange: (id: string) => void;
  invalid?: boolean;
}) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<PatientOption | null>(null);
  const debounced = useDebounce(term);

  const { data = [], isFetching } = useQuery({
    queryKey: ["patient-search", debounced],
    enabled: open,
    queryFn: async () => {
      let q = createClient()
        .from("patients")
        .select("id, full_name, medical_record_no, nik, phone")
        .order("full_name")
        .limit(8);
      const t = sanitizeSearch(debounced);
      if (t) q = q.or(`full_name.ilike.%${t}%,medical_record_no.ilike.%${t}%,nik.ilike.%${t}%`);
      return unwrap<PatientOption[]>(await q);
    },
  });

  if (value && selected) {
    return (
      <div className="flex h-9 items-center justify-between rounded-md border bg-muted/40 px-3 text-sm">
        <span className="truncate">
          <b>{selected.full_name}</b> <span className="text-muted-foreground">· {selected.medical_record_no}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            onChange("");
          }}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
      <Input
        className="pl-9"
        placeholder="Cari nama, no. RM, atau NIK pasien..."
        value={term}
        aria-invalid={invalid}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => setTerm(e.target.value)}
      />
      {open && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover shadow-lg">
          {isFetching && <p className="p-3 text-sm text-muted-foreground">Mencari...</p>}
          {!isFetching && data.length === 0 && <p className="p-3 text-sm text-muted-foreground">Pasien tidak ditemukan</p>}
          {data.map((p) => (
            <button
              type="button"
              key={p.id}
              className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-accent"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setSelected(p);
                onChange(p.id);
                setOpen(false);
                setTerm("");
              }}
            >
              <span className="font-medium">{p.full_name}</span>
              <span className="text-xs text-muted-foreground">
                {p.medical_record_no} {p.nik ? `· NIK ${p.nik}` : ""} {p.phone ? `· ${p.phone}` : ""}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
