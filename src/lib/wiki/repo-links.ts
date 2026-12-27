interface RepositoryConfig {
  url: string;
  branch?: string;
}

interface RepoLinks {
  editHref: string;
  historyHref: string;
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildRepoLinks(
  filePath: string | undefined,
  repository?: RepositoryConfig,
): RepoLinks | null {
  const baseUrl = repository?.url.trim().replace(/\/+$/, "");
  if (!filePath || !baseUrl) return null;

  const branch = encodeURIComponent(repository?.branch?.trim() || "main");
  const path = encodeRepoPath(filePath);
  if (!path) return null;

  return {
    editHref: `${baseUrl}/edit/${branch}/${path}`,
    historyHref: `${baseUrl}/commits/${branch}/${path}`,
  };
}
