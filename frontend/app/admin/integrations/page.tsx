"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Report = { name: string; status: string; detail: string }[];

export default function Integrations() {
  const [rows, setRows] = useState<Report>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(false);
  async function refresh(live: boolean) {
    setChecking(true);
    setError(false);
    try {
      setRows(
        await api<Report>(
          "/api/operations" + (live ? "/probe" : ""),
          { method: live ? "POST" : "GET" },
          true,
        ),
      );
    } catch {
      setError(true);
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    void refresh(false);
  }, []);
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <section className="rounded-2xl bg-slate-950 p-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
          IntakeAI / Operations
        </p>
        <h1 className="mt-3 text-3xl font-semibold">Integration health</h1>
        <p className="mt-2 max-w-xl text-sm text-slate-300">
          Check Telegram delivery and request one short AI reply. No client
          messages are sent. The probe uses your configured provider quota.
        </p>
        <button
          className="mt-6 rounded-lg bg-teal-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60"
          disabled={checking}
          onClick={() => refresh(true)}
        >
          {checking ? "Checking…" : "Run live checks"}
        </button>
      </section>
      {error && (
        <p role="alert">
          Checks failed. Previous results may be stale. Verify the API
          connection.
        </p>
      )}
      <div aria-live="polite" className="grid gap-4 md:grid-cols-2">
        {rows.map((r) => (
          <article
            key={r.name}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{r.name}</h2>
              <span
                className={
                  "rounded-full px-3 py-1 text-xs font-semibold " +
                  (r.status === "OK"
                    ? "bg-emerald-100 text-emerald-900"
                    : r.status === "FAIL"
                      ? "bg-rose-100 text-rose-900"
                      : "bg-amber-100 text-amber-900")
                }
              >
                {r.status}
              </span>
            </div>
            <p className="mt-3 break-words text-sm text-slate-600">
              {r.detail}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
