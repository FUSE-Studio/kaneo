const listing = new Set<string>();

/**
 * Claims the workspace's one people listing on this server, since a listing
 * pages through every selected task and spends the source's rate limit.
 * Returns the release function, or null when a listing is already running.
 */
export function claimPeopleListing(workspaceId: string): (() => void) | null {
  if (listing.has(workspaceId)) return null;
  listing.add(workspaceId);
  return () => {
    listing.delete(workspaceId);
  };
}
