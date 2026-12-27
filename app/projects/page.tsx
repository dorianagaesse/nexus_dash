import { Suspense } from "react";

import { AutoDismissingAlert } from "@/components/auto-dismissing-alert";
import { CreateProjectDialog } from "@/components/create-project-dialog";

import { createProjectAction } from "./actions";
import { ProjectList } from "./project-list";
import { ProjectListSkeleton } from "./project-list-skeleton";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const STATUS_MESSAGES: Record<string, string> = {
  created: "Project created successfully.",
  updated: "Project updated successfully.",
  deleted: "Project deleted successfully.",
  "email-verified": "Email verified. Your workspace is now fully unlocked.",
};

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "You must be signed in to manage projects.",
  "email-unverified": "Verify your email to access project APIs and workspace actions.",
  "name-too-short": "Project name must be at least 2 characters long.",
  "invalid-project-icon": "Choose a project emoji from the picker.",
  "missing-project-id": "Project identifier is missing.",
  "create-failed": "Could not create project. Please retry.",
  "update-failed": "Could not update project. Please retry.",
  "delete-failed": "Could not delete project. Please retry.",
};

function readQueryValue(value: string | string[] | undefined): string | null {
  if (!value) {
    return null;
  }
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const resolvedSearchParams = await searchParams;
  const status = readQueryValue(resolvedSearchParams?.status);
  const error = readQueryValue(resolvedSearchParams?.error);

  return (
    <main className="container py-4 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <CreateProjectDialog action={createProjectAction} />
        </div>

        {status && STATUS_MESSAGES[status] ? (
          <AutoDismissingAlert
            message={STATUS_MESSAGES[status]}
            className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200"
          />
        ) : null}

        {error && ERROR_MESSAGES[error] ? (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {ERROR_MESSAGES[error]}
          </div>
        ) : null}

        <Suspense fallback={<ProjectListSkeleton />}>
          <ProjectList />
        </Suspense>
      </div>
    </main>
  );
}
