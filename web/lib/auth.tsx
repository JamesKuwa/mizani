"use client";
// Email + password sign-in with a required TOTP second factor (aal2).
// Staff RLS only works on aal2 sessions (migration 013), so this gate is enforced server-side too.
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { sb } from "./supabase";

type Stage = "loading" | "signin" | "recovery" | "enroll" | "verify" | "ready";

export function useStaffSession(redirectPath: string) {
  const [stage, setStage] = useState<Stage>("loading");
  const [session, setSession] = useState<Session | null>(null);

  async function evaluate(s: Session | null) {
    setSession(s);
    if (!s) return setStage("signin");
    const { data } = await sb().auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.currentLevel === "aal2") return setStage("ready");
    const f = await sb().auth.mfa.listFactors();
    setStage((f.data?.totp ?? []).some((x) => x.status === "verified") ? "verify" : "enroll");
  }

  useEffect(() => {
    sb().auth.getSession().then(({ data }) => evaluate(data.session));
    const { data: sub } = sb().auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") { setSession(s); setStage("recovery"); return; }
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "MFA_CHALLENGE_VERIFIED") evaluate(s);
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { stage, session, redirectPath, refresh: () => sb().auth.getSession().then(({ data }) => evaluate(data.session)) };
}

export function StaffGate({ stage, redirectPath, refresh, title }: { stage: Stage; redirectPath: string; refresh: () => void; title: string }) {
  if (stage === "loading") return <main><p className="muted">Loading…</p></main>;
  if (stage === "signin") return <SignIn redirectPath={redirectPath} title={title} />;
  if (stage === "recovery") return <NewPassword onDone={refresh} />;
  if (stage === "enroll") return <Enroll onDone={refresh} />;
  if (stage === "verify") return <Verify onDone={refresh} />;
  return null;
}

function SignIn({ redirectPath, title }: { redirectPath: string; title: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function signIn() {
    setBusy(true); setErr(null);
    const { error } = await sb().auth.signInWithPassword({ email, password });
    if (error) setErr("Email or password is wrong.");
    setBusy(false);
  }
  async function reset() {
    setErr(null);
    if (!email) return setErr("Enter your email first.");
    await sb().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}${redirectPath}` });
    setMsg("If that email has an account, a link to set your password is on its way.");
  }
  return (
    <main>
      <h1>{title}</h1>
      <p className="muted">Sign in with the email Mizani set up for you.</p>
      <div className="card">
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button onClick={signIn} disabled={busy || !email || !password}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); reset(); }}>Set or reset password</a></p>
        {msg && <p className="muted">{msg}</p>}
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    if (pw.length < 10) return setErr("Use at least 10 characters.");
    const { error } = await sb().auth.updateUser({ password: pw });
    if (error) return setErr(error.message);
    onDone();
  }
  return (
    <main>
      <h1>Choose a password</h1>
      <div className="card">
        <input type="password" placeholder="New password (10+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button onClick={save}>Save password</button>
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}

function Enroll({ onDone }: { onDone: () => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      // clear half-finished enrolments, then start a fresh one
      const f = await sb().auth.mfa.listFactors();
      for (const x of f.data?.all ?? []) if (x.status !== "verified") await sb().auth.mfa.unenroll({ factorId: x.id });
      const { data, error } = await sb().auth.mfa.enroll({ factorType: "totp", friendlyName: `Mizani ${Date.now()}` });
      if (error || !data) return setErr("Couldn't start authenticator setup. Refresh to try again.");
      setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);
  async function verify() {
    if (!factor) return;
    const { error } = await sb().auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (error) return setErr("That code didn't match. Try the newest one.");
    onDone();
  }
  return (
    <main>
      <h1>Protect your account</h1>
      <p className="muted">Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), then enter the 6-digit code.</p>
      <div className="card" style={{ textAlign: "center" }}>
        {factor ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={factor.qr} alt="Authenticator QR code" width={200} height={200} />
            <p className="muted" style={{ wordBreak: "break-all" }}>Or enter this key: {factor.secret}</p>
          </>
        ) : <p className="muted">Preparing…</p>}
        <input inputMode="numeric" placeholder="6-digit code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        <button onClick={verify} disabled={code.length !== 6 || !factor}>Verify</button>
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}

function Verify({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function verify() {
    const f = await sb().auth.mfa.listFactors();
    const totp = (f.data?.totp ?? []).find((x) => x.status === "verified");
    if (!totp) return setErr("No authenticator found.");
    const { error } = await sb().auth.mfa.challengeAndVerify({ factorId: totp.id, code });
    if (error) return setErr("That code didn't match. Try the newest one.");
    onDone();
  }
  return (
    <main>
      <h1>Enter your code</h1>
      <div className="card">
        <input inputMode="numeric" placeholder="6-digit code from your authenticator" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        <button onClick={verify} disabled={code.length !== 6}>Continue</button>
        <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); sb().auth.signOut(); }}>Sign out</a></p>
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}
