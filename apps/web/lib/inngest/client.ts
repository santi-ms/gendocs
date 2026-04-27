import { Inngest, EventSchemas } from "inngest";

export interface RepoChangedEvent {
  data: {
    /** GitHub App installation ID. */
    installationId: number;
    /** "owner/repo" form. */
    repoFullName: string;
    /** Default branch name (target branch for PRs). */
    defaultBranch: string;
    /** Commit before the push. Use this as `fromSha` for diff-based runs. */
    fromSha: string;
    /** Commit after the push. */
    toSha: string;
    /**
     * If true, skip the diff and run a full `init`. Used the first time
     * a repo is connected, or when explicitly requested.
     */
    fullRebuild?: boolean;
  };
}

type Events = {
  "github/repo-changed": RepoChangedEvent;
};

export const inngest = new Inngest({
  id: "gendocs",
  schemas: new EventSchemas().fromRecord<Events>(),
});
