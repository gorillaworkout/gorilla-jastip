"use client";

import { useEffect, useState } from "react";
import {
  addCinaTeamMember,
  getCinaTeam,
  removeCinaTeamMember,
} from "@/lib/cina-service";
import { formatTanggal, type CinaTeamMember } from "@/lib/cina";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function CinaPengaturanPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "admin";
  const [team, setTeam] = useState<CinaTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setTeam(await getCinaTeam());
    } catch {
      setError("Could not load the team. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isSuperAdmin) void load();
    else setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setMessage("Enter a valid Gmail address.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await addCinaTeamMember(clean, name);
      setEmail("");
      setName("");
      setMessage(`${clean} added to the China team.`);
      await load();
    } catch (cause) {
      console.error("Could not add to the China team", cause);
      setMessage("Could not add the member. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(memberEmail: string) {
    if (!window.confirm(`Remove ${memberEmail} from the China team?`)) return;
    try {
      await removeCinaTeamMember(memberEmail);
      setMessage(`${memberEmail} removed from the China team.`);
      await load();
    } catch {
      setMessage("Could not delete. Check your connection and try again.");
    }
  }

  if (!isSuperAdmin) {
    return (
      <div className="rounded-xl border bg-card p-4">
        <h1 className="text-base font-bold">Team settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This page is only for the super admin (Bayu). Team members do not need to change the access list.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-base font-bold">Team settings</h1>
        <p className="text-xs text-muted-foreground">
          Emails added here can log in with Google and go straight to the China workspace. Bayu (super admin) can always open both Japan and China.
        </p>
      </div>

      {message && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <form onSubmit={handleAdd} className="space-y-3 rounded-xl border bg-card p-3">
        <h2 className="text-sm font-bold">Add a team member</h2>
        <div className="space-y-1.5">
          <Label>Gmail address</Label>
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@gmail.com"
            inputMode="email"
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Name (optional)</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Team member name"
            className="h-11"
          />
        </div>
        <Button type="submit" disabled={saving} className="h-11 w-full">
          {saving ? "Saving…" : "Add to team"}
        </Button>
      </form>

      <section className="space-y-2">
        <h2 className="text-sm font-bold">China team members ({team.length})</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : team.length === 0 ? (
          <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground">
            No team members yet. Add their Gmail address above. They can log in as soon as it is on the list.
          </p>
        ) : (
          team.map((m) => (
            <div
              key={m.email}
              className="flex items-center justify-between gap-2 rounded-xl border bg-card p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{m.name || m.email}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {m.email}
                  {m.addedAt ? ` · since ${formatTanggal(m.addedAt)}` : ""}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 text-red-600"
                onClick={() => void handleRemove(m.email)}
              >
                Remove
              </Button>
            </div>
          ))
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Note: team access works once the latest Firestore rules are published. Without them, team members get a permission-denied message.
      </p>
    </div>
  );
}
