"use client";

import { FormEvent, useMemo, useState } from "react";
import { motion } from "framer-motion";
import ReactFlow, { Background, Controls, Edge, MiniMap, Node } from "reactflow";
import "reactflow/dist/style.css";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type RepoAnalytics = {
  type: "repo";
  target: string;
  summary: {
    stars: number;
    forks: number;
    openIssues: number;
    watchers: number;
    subscribers: number;
    language: string | null;
    commitEstimate: number;
  };
  topContributors: Array<{ login: string; contributions: number }>;
  topLanguages: Array<{ name: string; bytes: number; percent: number }>;
};

type UserAnalytics = {
  type: "user";
  target: string;
  summary: {
    publicRepos: number;
    followers: number;
    following: number;
    totalStars: number;
    totalForks: number;
    totalOpenIssues: number;
  };
  topLanguages: Array<{ name: string; count: number }>;
  topReposByStars: Array<{ name: string; stargazersCount: number; htmlUrl: string }>;
};

type AnalyticsResponse = RepoAnalytics | UserAnalytics;

const FALLBACK_TARGET = "muonium-ai/muontickets-unpacked";

function formatNumber(value: number): string {
  return Intl.NumberFormat("en-US", { notation: "compact" }).format(value);
}

function buildFlow(data: AnalyticsResponse | null): { nodes: Node[]; edges: Edge[] } {
  if (!data) {
    return {
      nodes: [
        {
          id: "empty",
          type: "input",
          position: { x: 360, y: 120 },
          data: { label: "Enter a GitHub user or repo to build analytics graph" },
        },
      ],
      edges: [],
    };
  }

  if (data.type === "repo") {
    return {
      nodes: [
        {
          id: "repo",
          type: "input",
          position: { x: 340, y: 40 },
          data: { label: data.target },
        },
        {
          id: "stars",
          position: { x: 60, y: 190 },
          data: { label: `Stars: ${formatNumber(data.summary.stars)}` },
        },
        {
          id: "forks",
          position: { x: 280, y: 190 },
          data: { label: `Forks: ${formatNumber(data.summary.forks)}` },
        },
        {
          id: "issues",
          position: { x: 500, y: 190 },
          data: { label: `Open Issues: ${formatNumber(data.summary.openIssues)}` },
        },
        {
          id: "commits",
          position: { x: 720, y: 190 },
          data: { label: `Commits: ~${formatNumber(data.summary.commitEstimate)}` },
        },
      ],
      edges: [
        { id: "e-repo-stars", source: "repo", target: "stars", animated: true },
        { id: "e-repo-forks", source: "repo", target: "forks", animated: true },
        { id: "e-repo-issues", source: "repo", target: "issues", animated: true },
        { id: "e-repo-commits", source: "repo", target: "commits", animated: true },
      ],
    };
  }

  return {
    nodes: [
      {
        id: "user",
        type: "input",
        position: { x: 340, y: 40 },
        data: { label: data.target },
      },
      {
        id: "repos",
        position: { x: 60, y: 190 },
        data: { label: `Repos: ${formatNumber(data.summary.publicRepos)}` },
      },
      {
        id: "followers",
        position: { x: 280, y: 190 },
        data: { label: `Followers: ${formatNumber(data.summary.followers)}` },
      },
      {
        id: "stars",
        position: { x: 500, y: 190 },
        data: { label: `Total Stars: ${formatNumber(data.summary.totalStars)}` },
      },
      {
        id: "forks",
        position: { x: 720, y: 190 },
        data: { label: `Total Forks: ${formatNumber(data.summary.totalForks)}` },
      },
    ],
    edges: [
      { id: "e-user-repos", source: "user", target: "repos", animated: true },
      { id: "e-user-followers", source: "user", target: "followers", animated: true },
      { id: "e-user-stars", source: "user", target: "stars", animated: true },
      { id: "e-user-forks", source: "user", target: "forks", animated: true },
    ],
  };
}

export default function Home() {
  const [target, setTarget] = useState(FALLBACK_TARGET);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);

  const flow = useMemo(() => buildFlow(analytics), [analytics]);

  async function fetchAnalytics(queryTarget: string) {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/github-analytics?target=${encodeURIComponent(queryTarget)}`,
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to load analytics.");
      }

      setAnalytics(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchAnalytics(target);
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--mesh-surface)] text-foreground">
      <div className="mesh-bg" aria-hidden>
        <motion.div
          className="mesh-orb mesh-orb-a"
          animate={{ x: [0, 32, -24, 0], y: [0, -20, 16, 0], scale: [1, 1.1, 0.95, 1] }}
          transition={{ duration: 14, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
        />
        <motion.div
          className="mesh-orb mesh-orb-b"
          animate={{ x: [0, -24, 20, 0], y: [0, 28, -18, 0], scale: [1, 0.9, 1.06, 1] }}
          transition={{ duration: 16, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
        />
        <motion.div
          className="mesh-orb mesh-orb-c"
          animate={{ x: [0, 18, -30, 0], y: [0, -26, 14, 0], scale: [1, 1.05, 0.92, 1] }}
          transition={{ duration: 18, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
        />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-2xl border border-white/35 bg-white/70 p-5 backdrop-blur-md"
        >
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            GitHub Analytics Mesh
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-700 sm:text-base">
            Paste a GitHub user, `owner/repo`, or full GitHub URL to extract metrics and map
            relationships.
          </p>
          <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={onSubmit}>
            <Input
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              placeholder="muonium-ai/muontickets-unpacked or torvalds"
              className="h-10 border-slate-300 bg-white/80 text-slate-900 placeholder:text-slate-500"
            />
            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="h-10 bg-slate-900 px-6 text-white hover:bg-slate-700"
            >
              {loading ? "Loading..." : "Extract Analytics"}
            </Button>
          </form>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05 }}
          className="grid gap-4 md:grid-cols-2"
        >
          <Card className="border border-white/30 bg-white/75 backdrop-blur-md">
            <CardHeader>
              <CardTitle>Summary</CardTitle>
              <CardDescription>
                {analytics ? `Target: ${analytics.target}` : "Run a query to see key metrics."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {!analytics ? (
                <p className="text-slate-600">No analytics loaded yet.</p>
              ) : analytics.type === "repo" ? (
                <>
                  <p>Stars: {formatNumber(analytics.summary.stars)}</p>
                  <p>Forks: {formatNumber(analytics.summary.forks)}</p>
                  <p>Open Issues: {formatNumber(analytics.summary.openIssues)}</p>
                  <p>Primary Language: {analytics.summary.language ?? "N/A"}</p>
                </>
              ) : (
                <>
                  <p>Public Repos: {formatNumber(analytics.summary.publicRepos)}</p>
                  <p>Followers: {formatNumber(analytics.summary.followers)}</p>
                  <p>Total Stars: {formatNumber(analytics.summary.totalStars)}</p>
                  <p>Total Forks: {formatNumber(analytics.summary.totalForks)}</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border border-white/30 bg-white/75 backdrop-blur-md">
            <CardHeader>
              <CardTitle>Top Signals</CardTitle>
              <CardDescription>
                {analytics
                  ? analytics.type === "repo"
                    ? "Contributors and language spread"
                    : "Languages and starred repositories"
                  : "Your top stats will appear here."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {!analytics ? <p className="text-slate-600">No signal data yet.</p> : null}
              {analytics?.type === "repo"
                ? analytics.topContributors.map((contributor) => (
                    <p key={contributor.login}>
                      {contributor.login}: {formatNumber(contributor.contributions)} contributions
                    </p>
                  ))
                : null}
              {analytics?.type === "user"
                ? analytics.topReposByStars.map((repo) => (
                    <a
                      key={repo.name}
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="block text-slate-700 hover:text-slate-950 hover:underline"
                    >
                      {repo.name}: {formatNumber(repo.stargazersCount)} stars
                    </a>
                  ))
                : null}
            </CardContent>
          </Card>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="h-[380px] overflow-hidden rounded-2xl border border-white/35 bg-white/70 backdrop-blur-md sm:h-[460px]"
        >
          <ReactFlow
            nodes={flow.nodes}
            edges={flow.edges}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            proOptions={{ hideAttribution: true }}
          >
            <MiniMap pannable zoomable />
            <Controls />
            <Background gap={24} size={1.2} />
          </ReactFlow>
        </motion.section>
      </main>
    </div>
  );
}
