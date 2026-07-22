import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck } from "lucide-react";

// Beta namespace not always in TS types; use a small local wrapper.
type OAuthNS = {
  getAuthorizationDetails: (id: string) => Promise<{ data: any; error: any }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: any }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: any }>;
};

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) return setError("Missing authorization_id in the URL.");
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        window.location.href = "/auth?next=" + encodeURIComponent(next);
        return;
      }
      const oauth = (supabase.auth as any).oauth as OAuthNS | undefined;
      if (!oauth) return setError("OAuth SDK unavailable. Please refresh the page.");
      const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) return setError(error.message || "Could not load this authorization request.");
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(data);
    })();
    return () => { active = false; };
  }, [authorizationId]);

  const decide = async (approve: boolean) => {
    if (busy) return;
    setBusy(true);
    const oauth = (supabase.auth as any).oauth as OAuthNS;
    const { data, error } = approve
      ? await oauth.approveAuthorization(authorizationId)
      : await oauth.denyAuthorization(authorizationId);
    if (error) {
      setBusy(false);
      return setError(error.message || "Could not complete the authorization.");
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      return setError("The authorization server did not return a redirect URL.");
    }
    window.location.href = target;
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-destructive/40 bg-card/60 p-6">
          <h1 className="text-lg font-semibold text-destructive mb-2">Authorization error</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!details) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const clientName = details.client?.name || details.client?.client_name || "an app";
  const redirectUri = details.client?.redirect_uris?.[0] || details.client?.redirect_uri || "";

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="max-w-md w-full rounded-2xl border border-border/60 bg-card/70 backdrop-blur p-8 shadow-glow">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-10 w-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
            <ShieldCheck className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold leading-tight">
              Connect {clientName}
            </h1>
            <p className="text-xs text-muted-foreground">to BTU SecondBrain AI</p>
          </div>
        </div>

        <p className="text-sm text-foreground/90 mb-4">
          <span className="font-semibold">{clientName}</span> will be able to call this app's
          enabled tools while you are signed in. It can search your Knowledge Base and read
          your chat messages as you.
        </p>

        {redirectUri && (
          <p className="text-[11px] text-muted-foreground break-all mb-4">
            Redirect: {redirectUri}
          </p>
        )}

        <ul className="text-xs text-muted-foreground mb-6 space-y-1 list-disc pl-4">
          <li>Share your basic profile</li>
          <li>Search and read your uploaded documents & notes</li>
          <li>Read your chat history in this app</li>
        </ul>

        <p className="text-[11px] text-muted-foreground mb-6">
          This does not bypass this app's permissions — the connected app only sees data you
          could see yourself.
        </p>

        <div className="flex gap-2">
          <Button
            onClick={() => decide(false)}
            disabled={busy}
            variant="outline"
            className="flex-1"
          >
            Cancel connection
          </Button>
          <Button
            onClick={() => decide(true)}
            disabled={busy}
            className="flex-1 bg-gradient-primary text-primary-foreground"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Approve
          </Button>
        </div>
      </div>
    </div>
  );
}
