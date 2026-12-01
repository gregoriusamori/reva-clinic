"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HeartPulse, Volume2 } from "lucide-react";
import { useRealtime } from "@/hooks/use-clinic";
import { createClient } from "@/lib/supabase/client";
import { cn, unwrap } from "@/lib/utils";
import type { QueueBoardItem } from "@/types";

/** Layar antrean publik (TV ruang tunggu) - update real-time via Supabase Realtime. */
export default function DisplayPage() {
  const [now, setNow] = useState(new Date());
  const [soundOn, setSoundOn] = useState(false);
  const lastCalled = useRef<Record<string, string | null>>({});

  const { data: board = [] } = useQuery({
    queryKey: ["queue-board"],
    queryFn: async () => unwrap<QueueBoardItem[]>(await createClient().rpc("get_queue_board")),
    refetchInterval: 15_000,
  });
  useRealtime("queues", ["queue-board"]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Suara panggilan saat ada nomor baru dipanggil
  useEffect(() => {
    for (const item of board) {
      const key = `${item.current_code}-${item.called_at}`;
      const prev = lastCalled.current[item.poli_id];
      if (prev !== undefined && item.current_code && prev !== key && soundOn && "speechSynthesis" in window) {
        const spoken = item.current_code.split("").join(" ").replace("-", ",");
        const u = new SpeechSynthesisUtterance(`Nomor antrean ${spoken}, silakan menuju ${item.poli_name}`);
        u.lang = "id-ID";
        window.speechSynthesis.speak(u);
      }
      lastCalled.current[item.poli_id] = item.current_code ? key : null;
    }
  }, [board, soundOn]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 p-6 text-white">
      <header className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-14 items-center justify-center rounded-xl bg-teal-500">
            <HeartPulse className="size-8" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-wide">REVA CLINIC</h1>
            <p className="text-teal-200">Informasi Antrean Pasien</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-4xl font-bold">
            {new Intl.DateTimeFormat("id-ID", { timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(now)}
          </p>
          <p className="text-teal-200">
            {new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(now)}
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {board.map((item) => (
          <div key={item.poli_id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 backdrop-blur">
            <div className="bg-teal-600 px-5 py-3 text-xl font-semibold">{item.poli_name}</div>
            <div className="px-5 py-8 text-center">
              <p className="text-sm tracking-widest text-teal-200 uppercase">Nomor dipanggil</p>
              <p
                className={cn(
                  "my-3 font-mono text-7xl font-black",
                  item.current_status === "called" ? "animate-pulse text-amber-300" : "text-white",
                )}
              >
                {item.current_code ?? "-"}
              </p>
              <p className="text-sm text-teal-100">
                {item.current_status === "in_progress" ? "Sedang dilayani" : item.current_code ? "Silakan masuk" : "Belum ada panggilan"}
              </p>
            </div>
            <div className="grid grid-cols-3 border-t border-white/10 text-center text-sm">
              <div className="p-3">
                <p className="text-teal-200">Berikutnya</p>
                <p className="text-lg font-bold">{item.next_code ?? "-"}</p>
              </div>
              <div className="border-x border-white/10 p-3">
                <p className="text-teal-200">Menunggu</p>
                <p className="text-lg font-bold">{item.waiting_count}</p>
              </div>
              <div className="p-3">
                <p className="text-teal-200">Selesai</p>
                <p className="text-lg font-bold">{item.done_count}</p>
              </div>
            </div>
          </div>
        ))}
        {board.length === 0 && <p className="text-teal-200">Belum ada poli aktif.</p>}
      </div>

      <button
        onClick={() => setSoundOn((s) => !s)}
        className={cn(
          "fixed right-6 bottom-6 flex items-center gap-2 rounded-full px-4 py-2 text-sm",
          soundOn ? "bg-teal-500" : "bg-white/10",
        )}
      >
        <Volume2 className="size-4" /> Suara {soundOn ? "aktif" : "nonaktif"}
      </button>
    </div>
  );
}
