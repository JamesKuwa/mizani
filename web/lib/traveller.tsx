"use client";
// Traveller sign-in for the web (Google or email magic link), same accounts as the app.
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { sb } from "./supabase";

export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    sb().auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export function SignInCard({ path, title, blurb }: { path: string; title: string; blurb: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const redirectTo = () => `${window.location.origin}${path}`;
  return (
    <main>
      <h1>{title}</h1>
      <p className="muted">{blurb}</p>
      <div className="card">
        <button onClick={() => sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } })}>Continue with Google</button>
        <p className="muted" style={{ textAlign: "center" }}>or</p>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button disabled={!email || sent} onClick={async () => { await sb().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } }); setSent(true); }}>
          {sent ? "Check your email" : "Email me a sign-in link"}
        </button>
      </div>
    </main>
  );
}
