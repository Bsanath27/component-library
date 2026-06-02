import type { NextRequest } from "next/server";

type AnalyticsTarget =
  | { kind: "user"; username: string }
  | { kind: "repo"; owner: string; repo: string };

type RepoAnalytics = {
  type: "repo";
  target: string;
  owner: string;
  repo: string;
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
  timestamps: {
    createdAt: string;
    pushedAt: string;
  };
};

type UserAnalytics = {
  type: "user";
  target: string;
  username: string;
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

type RepoResponseShape = {
  stargazers_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  watchers_count?: number;
  subscribers_count?: number;
  language?: string | null;
  created_at?: string;
  pushed_at?: string;
};

type ContributorShape = {
  login?: string;
  contributions?: number;
};

type UserResponseShape = {
  public_repos?: number;
  followers?: number;
  following?: number;
};

type UserRepoShape = {
  stargazers_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  language?: string | null;
  full_name?: string;
  html_url?: string;
};

function parseTarget(rawInput: string): AnalyticsTarget {
  const cleaned = rawInput.trim();

  if (!cleaned) {
    throw new Error("Empty target provided.");
  }

  const normalized = cleaned.endsWith(".git") ? cleaned.slice(0, -4) : cleaned;

  if (normalized.includes("github.com")) {
    const match = normalized.match(
      /github\.com\/([^/\s?#]+)(?:\/([^/\s?#]+))?/i,
    );
    if (!match) {
      throw new Error(
        "Could not parse GitHub URL. Use github.com/<user> or github.com/<owner>/<repo>.",
      );
    }

    const ownerOrUser = match[1]?.trim();
    const repo = match[2]?.trim();

    if (!ownerOrUser) {
      throw new Error("Could not parse owner or username from URL.");
    }

    if (repo) {
      return { kind: "repo", owner: ownerOrUser, repo };
    }

    return { kind: "user", username: ownerOrUser };
  }

  const slashParts = normalized.split("/").filter(Boolean);
  if (slashParts.length === 2) {
    return { kind: "repo", owner: slashParts[0], repo: slashParts[1] };
  }

  if (slashParts.length === 1) {
    return { kind: "user", username: slashParts[0] };
  }

  throw new Error(
    "Unsupported target format. Use username, owner/repo, or full GitHub URL.",
  );
}

async function githubFetch(path: string): Promise<Response> {
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "muon-analytics-app",
  };

  const token = process.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return fetch(`https://api.github.com${path}`, {
    headers,
    cache: "no-store",
  });
}

function parseLastPageFromLink(linkHeader: string | null): number {
  if (!linkHeader) {
    return 1;
  }

  const lastRel = linkHeader
    .split(",")
    .map((part) => part.trim())
    .find((part) => part.includes('rel="last"'));

  if (!lastRel) {
    return 1;
  }

  const match = lastRel.match(/[?&]page=(\d+)/);
  if (!match) {
    return 1;
  }

  const page = Number(match[1]);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

async function getRepoAnalytics(owner: string, repo: string): Promise<RepoAnalytics> {
  const [repoRes, contribRes, langRes, commitsRes] = await Promise.all([
    githubFetch(`/repos/${owner}/${repo}`),
    githubFetch(`/repos/${owner}/${repo}/contributors?per_page=5`),
    githubFetch(`/repos/${owner}/${repo}/languages`),
    githubFetch(`/repos/${owner}/${repo}/commits?per_page=1`),
  ]);

  if (repoRes.status === 404) {
    throw new Error(`Repository not found: ${owner}/${repo}`);
  }

  if (!repoRes.ok) {
    throw new Error(
      `GitHub API error while loading repository data (${repoRes.status}).`,
    );
  }

  const repoData = (await repoRes.json()) as RepoResponseShape;
  const contribData = contribRes.ok
    ? ((await contribRes.json()) as ContributorShape[])
    : [];
  const langData = langRes.ok
    ? ((await langRes.json()) as Record<string, number>)
    : {};

  const totalBytes = Object.values(langData).reduce(
    (sum, value) => sum + (typeof value === "number" ? value : 0),
    0,
  );

  const topLanguages = Object.entries(langData)
    .map(([name, bytes]) => ({
      name,
      bytes: Number(bytes),
      percent: totalBytes > 0 ? (Number(bytes) / totalBytes) * 100 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5);

  let commitEstimate = 0;
  if (commitsRes.ok) {
    const firstPage = await commitsRes.json();
    const linkHeader = commitsRes.headers.get("link");
    const fromLink = parseLastPageFromLink(linkHeader);
    commitEstimate = Array.isArray(firstPage) && firstPage.length > 0 ? fromLink : 0;
  }

  return {
    type: "repo",
    target: `${owner}/${repo}`,
    owner,
    repo,
    summary: {
      stars: repoData.stargazers_count ?? 0,
      forks: repoData.forks_count ?? 0,
      openIssues: repoData.open_issues_count ?? 0,
      watchers: repoData.watchers_count ?? 0,
      subscribers: repoData.subscribers_count ?? 0,
      language: repoData.language ?? null,
      commitEstimate,
    },
    topContributors: Array.isArray(contribData)
      ? contribData.map((contributor) => ({
          login: contributor.login ?? "unknown",
          contributions: contributor.contributions ?? 0,
        }))
      : [],
    topLanguages,
    timestamps: {
      createdAt: repoData.created_at ?? "",
      pushedAt: repoData.pushed_at ?? "",
    },
  };
}

async function getUserAnalytics(username: string): Promise<UserAnalytics> {
  const [userRes, reposRes] = await Promise.all([
    githubFetch(`/users/${username}`),
    githubFetch(`/users/${username}/repos?per_page=100&sort=updated`),
  ]);

  if (userRes.status === 404) {
    throw new Error(`User not found: ${username}`);
  }

  if (!userRes.ok) {
    throw new Error(`GitHub API error while loading user data (${userRes.status}).`);
  }

  const userData = (await userRes.json()) as UserResponseShape;
  const reposData = reposRes.ok ? ((await reposRes.json()) as UserRepoShape[]) : [];
  const repos = Array.isArray(reposData) ? reposData : [];

  const totalStars = repos.reduce(
    (sum, repoItem) => sum + (repoItem.stargazers_count ?? 0),
    0,
  );
  const totalForks = repos.reduce(
    (sum, repoItem) => sum + (repoItem.forks_count ?? 0),
    0,
  );
  const totalOpenIssues = repos.reduce(
    (sum, repoItem) => sum + (repoItem.open_issues_count ?? 0),
    0,
  );

  const languageCounts = repos.reduce<Record<string, number>>((acc, repoItem) => {
    if (!repoItem.language) {
      return acc;
    }

    acc[repoItem.language] = (acc[repoItem.language] ?? 0) + 1;
    return acc;
  }, {});

  const topLanguages = Object.entries(languageCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topReposByStars = repos
    .map((repoItem) => ({
      name: repoItem.full_name ?? "unknown-repo",
      stargazersCount: repoItem.stargazers_count ?? 0,
      htmlUrl: repoItem.html_url ?? "#",
    }))
    .sort((a, b) => b.stargazersCount - a.stargazersCount)
    .slice(0, 5);

  return {
    type: "user",
    target: username,
    username,
    summary: {
      publicRepos: userData.public_repos ?? repos.length,
      followers: userData.followers ?? 0,
      following: userData.following ?? 0,
      totalStars,
      totalForks,
      totalOpenIssues,
    },
    topLanguages,
    topReposByStars,
  };
}

export async function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get("target") ?? "";

  try {
    const parsedTarget = parseTarget(target);

    const data: AnalyticsResponse =
      parsedTarget.kind === "repo"
        ? await getRepoAnalytics(parsedTarget.owner, parsedTarget.repo)
        : await getUserAnalytics(parsedTarget.username);

    return Response.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown analytics loading error.";
    return Response.json({ error: message }, { status: 400 });
  }
}
