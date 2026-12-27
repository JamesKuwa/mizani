"use client";
import { useState } from "react";
import { SignInCard, useSession } from "@/lib/traveller";
import { anonKey, functionsUrl, sb } from "@/lib/supabase";

export default function DeleteClient() {
  const session = useSession();
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  if (session === undefined) return <main><p className="muted">Loading…</p></main>;
  if (state === "done") return <main><h1>Account deleted</h1><p className="muted">Your personal details were erased and you&apos;re signed out.</p></main>;
  if (!session) return <SignInCard path="/account/delete/" title="Delete your Mizani account" blurb="Sign in to the account you want to delete." />;

  async function del() {
    setErr(null); setState("busy");
    const r = await fetch(`${functionsUrl}/delete-account`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${session!.access_token}` },
      body: JSON.stringify({ confirm: "DELETE" }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setState("idle"); return setErr(j.error === "active_bookings" ? "You have an upcoming booking. You can delete your account after your visit." : "Couldn't delete your account. Try again."); }
    await sb().auth.signOut();
    setState("done");
  }

  return (
    <main>
      <h1>Delete your Mizani account</h1>
      <div className="card">
        <p><strong>Erased:</strong> your name, phone number, notification token, group memberships, venue staff access and any resident ID images.</p>
        <p><strong>Kept:</strong> booking and M-Pesa payment records (amounts, dates, receipts, paying number) because Kenyan tax and payment rules require them. They&apos;re no longer linked to your name.</p>
        <p className="muted">You can&apos;t delete while you have an upcoming booking. Signed in as {session.user.email}.</p>
        <input placeholder='Type DELETE to confirm' value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button style={{ background: "#a12a1b" }} disabled={typed !== "DELETE" || state === "busy"} onClick={del}>{state === "busy" ? "Deleting…" : "Delete my account"}</button>
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}
