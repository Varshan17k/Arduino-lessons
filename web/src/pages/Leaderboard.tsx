import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Award, RefreshCw, Trophy } from "lucide-react";
import { api, useAuth } from "../lib/api";
import { Badge, Button, Card, ErrorState, PageHeader, PageLoader, Skeleton } from "../components/ui";
import { cn, initials } from "../lib/utils";

interface LeaderEntry {
  rank: number;
  userId: number;
  name: string;
  avatar?: string | null;
  xp: number;
  streak: number;
  skillLevel: string;
  completedLessons: number;
  quizAttempts: number;
  badges: number;
}

export default function LeaderboardPage() {
  const user = useAuth((s) => s.user);
  const [data, setData] = useState<{ top: LeaderEntry[]; me: any; updatedAt: number } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    setError("");
    api("/leaderboards")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, [user?.id]);

  const top = data?.top ?? [];
  const me = data?.me;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader
        eyebrow="Rankings"
        title="Leaderboard"
        subtitle="The top 20 learners by XP. XP comes from completing lessons, quizzes, projects and challenges. Ties are broken by user id."
        actions={
          <Button size="sm" variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : (
        <>
          {top.length === 0 ? (
            <Card className="p-6 text-center text-muted">No learners have XP yet. Complete your first lesson to appear here.</Card>
          ) : (
            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Learner</th>
                      <th className="px-4 py-3">XP</th>
                      <th className="px-4 py-3">Streak</th>
                      <th className="px-4 py-3">Lessons</th>
                      <th className="px-4 py-3">Quizzes</th>
                      <th className="px-4 py-3">Badges</th>
                      <th className="px-4 py-3">Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {top.map((e) => {
                      const isMe = user && e.userId === user.id;
                      const medal = e.rank === 1 ? "🥇" : e.rank === 2 ? "🥈" : e.rank === 3 ? "🥉" : null;
                      return (
                        <tr key={e.userId} className={cn("transition", isMe ? "bg-electric-500/10" : "hover:bg-raised/40")}>
                          <td className="px-4 py-3 font-mono font-bold">
                            {medal ? (
                              <span className="text-base">{medal}</span>
                            ) : (
                              <span className="text-muted">#{e.rank}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-raised text-xs font-bold text-electric-300">
                                {initials(e.name)}
                              </div>
                              <div className="min-w-0">
                                <div className={cn("truncate font-semibold", isMe && "text-electric-300")}>
                                  {e.name} {isMe && <span className="text-xs text-muted">(you)</span>}
                                </div>
                                <div className="text-xs text-muted">{e.skillLevel}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-electric-300">{e.xp}</td>
                          <td className="px-4 py-3">{e.streak} 🔥</td>
                          <td className="px-4 py-3">{e.completedLessons}</td>
                          <td className="px-4 py-3">{e.quizAttempts}</td>
                          <td className="px-4 py-3">{e.badges}</td>
                          <td className="px-4 py-3 text-xs text-muted">{e.skillLevel}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {me && !me.inTop && (
            <Card className="mt-4 border-electric-400/30 bg-electric-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-electric-400/40 bg-electric-500/15 text-xs font-bold text-electric-300">
                    {initials(me.name)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-electric-300">You — rank #{me.rank}</div>
                    <div className="text-xs text-muted">{me.xp} XP · {me.streak} streak · {me.completedLessons ?? 0} lessons · {me.badges ?? 0} badges</div>
                  </div>
                </div>
                <Link to="/dashboard">
                  <Button size="sm" variant="secondary">
                    View dashboard
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                <Trophy className="h-3.5 w-3.5 text-amber-400" /> Top XP
              </div>
              <div className="text-2xl font-extrabold text-electric-300">{top[0]?.xp ?? 0}</div>
              <div className="text-xs text-muted">{top[0]?.name ?? "—"} leads</div>
            </Card>
            <Card className="p-4">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                <Award className="h-3.5 w-3.5 text-violet-400" /> Learners ranked
              </div>
              <div className="text-2xl font-extrabold">{top.length}</div>
              <div className="text-xs text-muted">with XP above zero</div>
            </Card>
            <Card className="p-4">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                <Trophy className="h-3.5 w-3.5 text-emerald-400" /> Your rank
              </div>
              <div className="text-2xl font-extrabold text-electric-300">{me ? `#${me.rank}` : "—"}</div>
              <div className="text-xs text-muted">Updated {data.updatedAt ? new Date(data.updatedAt * 1000).toLocaleTimeString() : "now"}</div>
            </Card>
          </div>

          <p className="mt-6 text-xs text-muted">
            XP is earned by completing lessons, passing quizzes, finishing projects and challenges, and daily learning. XP and streaks are calculated on the server.
          </p>
        </>
      )}
    </div>
  );
}
