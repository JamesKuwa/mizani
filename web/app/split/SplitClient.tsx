"use client";

import { useCallback, useEffect, useState } from "react";
import { anonKey, functionsUrl, sb } from "@/lib/supabase";
import { kes, nairobi, normalizeKePhone } from "@/lib/format";

type Contributor = { id: string; name: string; phone_masked: string; owe_kes: number; paid_kes: number };
type Split = {
  share_code: string;
  deadline: string;
  target_kes: number;
  paid_kes: number;
  status: string;
  members_only: boolean;
  venue: string;
  pass: string;
  visit_date: string;
  guests: number;
  contributors: Contributor[];
};

function codeFromPath(): string | null {
  if (typeof window === "undefined") return null;
  const m = window.location.pathname.match(/\/split\/([^/]+)/);
  if (m) return decodeURIComponent(m[1]);
  return new URLSearchParams(window.location.search).get("c");
}

export default function SplitClient() {
  const [code, setCode] = useState<string | null>(null);
  const [split, setSplit] = useState<Split | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");

  const load = useCallback(async (c: string) => {
    const { data, error } = await sb().rpc("get_split_public", { p_code: c });
    if (error) return setState("error");
    if (!data) return setState("missing");
    setSplit(data as Split);
    setState("ok");
  }, []);

  useEffect(() => {
    const c = codeFromPath();
    setCode(c);
    if (!c) return setState("missing");
    load(c);
    const t = setInterval(() => load(c), 5000); // live progress
    return () => clearInterval(t);
  }, [load]);

  if (state === "loading") return <main><p className="muted">Loading…</p></main>;
  if (state === "missing") return <main><h1>Link not found</h1><p className="muted">Check the link your friend sent.</p></main>;
  if (state === "error" || !split) return <main><h1>Something went wrong</h1><p className="muted">Refresh to try again.</p></main>;

  const pct = split.target_kes > 0 ? Math.min(100, (split.paid_kes / split.target_kes) * 100) : 0;
  const open = split.status === "collecting" && new Date(split.deadline) > new Date();

  return (
    <main>
      <p className="muted">Split-pay with M-Pesa</p>
      <h1>{split.venue}</h1>
      <p className="muted">
        {split.pass} · {nairobi(split.visit_date, false)} · {split.guests} guests
      </p>

      <div className="card">
        <div className="row">
          <strong>{kes(split.paid_kes)} of {kes(split.target_kes)}</strong>
          <span className="pill">{statusLabel(split.status)}</span>
        </div>
        <div className="bar" style={{ marginTop: 10 }}><div style={{ width: `${pct}%` }} /></div>
        {split.status === "collecting" && (
          <p className="muted" style={{ marginBottom: 0 }}>Everyone pays by {nairobi(split.deadline)} (Nairobi time) or the booking is released.</p>
        )}
      </div>

      {split.contributors.map((c) => (
        <ShareRow key={c.id} c={c} code={code!} open={open} onPaid={() => load(code!)} />
      ))}
    </main>
  );
}

function statusLabel(s: string): string {
  return ({ collecting: "Collecting", confirmed: "Confirmed", expired: "Expired", cancelled: "Cancelled" } as Record<string, string>)[s] ?? s;
}

function ShareRow({ c, code, open, onPaid }: { c: Contributor; code: string; open: boolean; onPaid: () => void }) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const paid = c.paid_kes >= c.owe_kes;

  async function pay() {
    setErr(null);
    setMsg(null);
    const p = normalizeKePhone(phone);
    if (!p) return setErr("Enter a Safaricom number like 0712 345 678.");
    setBusy(true);
    try {
      const r = await fetch(`${functionsUrl}/mpesa-stk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ share_code: code, contributor_id: c.id, phone: p }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(errorText(j.error));
      setMsg("Check your phone and enter your M-Pesa PIN. This page updates once it goes through.");
      onPaid();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment could not start.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row">
        <div>
          <strong>{c.name}</strong>
          <div className="muted">{c.phone_masked}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <strong>{kes(c.owe_kes)}</strong>
          <div className="muted">{paid ? "Paid ✓" : c.paid_kes > 0 ? `${kes(c.paid_kes)} paid` : "Not paid"}</div>
        </div>
      </div>
      {!paid && open && (
        <>
          <input inputMode="tel" placeholder="M-Pesa number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button disabled={busy} onClick={pay}>{busy ? "Sending…" : `Pay ${kes(c.owe_kes - c.paid_kes)} with M-Pesa`}</button>
          {msg && <p className="muted">{msg}</p>}
          {err && <p className="err">{err}</p>}
        </>
      )}
    </div>
  );
}

function errorText(code?: string): string {
  switch (code) {
    case "invalid_phone": return "That number doesn't look right.";
    case "split_expired": case "hold_expired": return "This split has expired.";
    case "split_closed": return "This split is closed.";
    case "not_group_member": case "sign_in_required": return "This split is for group members only. Open it in the Mizani app.";
    case "already_paid": return "This share is already paid.";
    case "stk_failed": return "M-Pesa didn't accept the request. Try again in a moment.";
    default: return "Payment could not start. Try again.";
  }
}
