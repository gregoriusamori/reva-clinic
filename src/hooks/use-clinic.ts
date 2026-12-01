"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { unwrap } from "@/lib/utils";
import type { Doctor, Poli } from "@/types";

export function useDebounce<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/**
 * Supabase Realtime: dengarkan perubahan tabel lalu invalidasi cache TanStack Query.
 */
export function useRealtime(table: string, queryKey: readonly unknown[], filter?: string) {
  const qc = useQueryClient();
  const keyStr = JSON.stringify(queryKey);

  useEffect(() => {
    const supabase = createClient();
    const key = JSON.parse(keyStr) as unknown[];
    const channel = supabase
      .channel(`rt:${table}:${filter ?? "all"}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table, filter }, () => {
        qc.invalidateQueries({ queryKey: key });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter, keyStr, qc]);
}

export function usePolis(activeOnly = true) {
  return useQuery({
    queryKey: ["polis", { activeOnly }],
    queryFn: async () => {
      let q = createClient().from("polis").select("*").order("code");
      if (activeOnly) q = q.eq("is_active", true);
      return unwrap<Poli[]>(await q);
    },
  });
}

export function useDoctors(poliId?: string, activeOnly = true) {
  return useQuery({
    queryKey: ["doctors", { poliId, activeOnly }],
    queryFn: async () => {
      let q = createClient().from("doctors").select("*, polis(id, name, code)").order("full_name");
      if (poliId) q = q.eq("poli_id", poliId);
      if (activeOnly) q = q.eq("is_active", true);
      return unwrap<Doctor[]>(await q);
    },
  });
}
