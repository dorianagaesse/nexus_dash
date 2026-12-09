"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";

import { ProjectIcon } from "@/components/project-icon";
import { ProjectIconField } from "@/components/project-icon-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmojiInputField, EmojiTextareaField } from "@/components/ui/emoji-field";
import { ListSearchInput } from "@/components/ui/list-search-input";
import { cn } from "@/lib/utils";

interface ProjectListItem {
  id: string;
  role: "owner" | "editor" | "viewer";
  name: string;
  description: string | null;
  icon: string | null;
  updatedAt: string;
  updatedAtLabel: string;
  resourceCount: number;
  taskCompletion: { total: number; completed: number } | null;
}

interface ProjectListActions {
  onUpdateProject: (formData: FormData) => Promise<void>;
  onUpdateIcon: (projectId: string, icon: string | null) => Promise<boolean>;
  onDeleteProject: (formData: FormData) => Promise<void>;
}

const desktopColumns =
  "@3xl:grid-cols-[minmax(0,1fr)_8.5rem_4.5rem_4.25rem_6.25rem_5.75rem]";

export function ProjectListClient({
  projects,
  onUpdateProject,
  onUpdateIcon,
  onDeleteProject,
}: ProjectListActions & { projects: ProjectListItem[] }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleProjects = normalizedQuery
    ? projects.filter(({ name, description }) =>
        name.toLocaleLowerCase().includes(normalizedQuery) ||
        description?.toLocaleLowerCase().includes(normalizedQuery)
      )
    : projects;

  return (
    <div className="@container space-y-3">
      <ListSearchInput
        className="max-w-sm"
        value={query}
        onValueChange={setQuery}
        placeholder="Search by name or description"
        ariaLabel="Search projects"
        clearAriaLabel="Clear project search"
      />

      <p role="status" className={visibleProjects.length ? "sr-only" : "text-sm text-muted-foreground"}>
        {visibleProjects.length === 0
          ? "No matching projects. Try another search."
          : `${visibleProjects.length} ${visibleProjects.length === 1 ? "project" : "projects"}`}
      </p>

      {visibleProjects.length > 0 ? (
        <div
          role="region"
          aria-label="Project list"
          tabIndex={0}
          className="max-h-[clamp(16rem,54dvh,42rem)] overflow-y-auto rounded-lg border border-border/60 bg-card [scrollbar-gutter:stable] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:max-h-[clamp(20rem,64dvh,42rem)] @3xl:scroll-pt-9"
        >
          <div
            aria-hidden="true"
            className={cn(
              "sticky top-0 z-10 hidden items-center gap-3 border-b border-border/60 bg-card px-3 py-2 text-xs font-medium text-muted-foreground @3xl:grid",
              desktopColumns
            )}
          >
            <span>Project</span>
            <span>Completion</span>
            <span>Resources</span>
            <span>Access</span>
            <span>Updated</span>
            <span className="text-right">Actions</span>
          </div>

          <ul role="list" className="divide-y divide-border/60">
            {visibleProjects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                onUpdateProject={onUpdateProject}
                onUpdateIcon={onUpdateIcon}
                onDeleteProject={onDeleteProject}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function ProjectRow({
  project,
  onUpdateProject,
  onUpdateIcon,
  onDeleteProject,
}: ProjectListActions & { project: ProjectListItem }) {
  const [isSavingIcon, startIconUpdate] = useTransition();
  const [iconError, setIconError] = useState(false);

  function handleIconChange(icon: string | null) {
    setIconError(false);
    if (icon === project.icon) return;

    startIconUpdate(async () => {
      const saved = await onUpdateIcon(project.id, icon).catch(() => false);
      setIconError(!saved);
    });
  }

  return (
    <li
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-muted/20 @3xl:py-1.5",
        desktopColumns
      )}
    >
      <div
        className={cn(
          "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 @3xl:col-span-1",
          project.role !== "owner" && "col-span-2"
        )}
      >
        {project.role === "owner" ? (
          <ProjectIconField
            icon={project.icon}
            label={`Project icon for ${project.name}`}
            inline={false}
            disabled={isSavingIcon}
            onChange={handleIconChange}
          />
        ) : (
          <span className="flex size-11 items-center justify-center">
            <ProjectIcon icon={project.icon} className="size-6" />
          </span>
        )}
        <Link
          href={`/projects/${project.id}`}
          aria-labelledby={`project-title-${project.id}`}
          className="group/link flex min-h-8 max-w-full flex-col justify-center rounded-sm py-1 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-11"
        >
          <h2
            id={`project-title-${project.id}`}
            className="flex items-start gap-1.5 text-sm font-semibold leading-5 group-hover/link:underline"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{project.name}</span>
            <ArrowRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground group-hover/link:text-primary" />
          </h2>
          {project.description ? (
            <p title={project.description} className="truncate text-xs text-muted-foreground">
              {project.description}
            </p>
          ) : null}
        </Link>
        {iconError ? (
          <p role="alert" className="col-span-2 mt-1 text-xs text-destructive">Could not save icon. Try again.</p>
        ) : null}
      </div>

      <div className="col-span-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums @3xl:contents">
        <ProjectCompletion name={project.name} completion={project.taskCompletion} />
        <span className="text-muted-foreground @3xl:text-sm">
          {project.resourceCount}
          <span className="@3xl:sr-only"> {project.resourceCount === 1 ? "resource" : "resources"}</span>
        </span>
      </div>

      <div className="col-span-2 row-start-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @3xl:contents">
        <span>
          <Badge variant={project.role === "owner" ? "secondary" : "outline"} className="capitalize">
            {project.role}
          </Badge>
        </span>
        <time dateTime={project.updatedAt} className="text-xs text-muted-foreground @3xl:text-sm">
          <span className="@3xl:sr-only">Updated </span>
          {project.updatedAtLabel}
        </time>
      </div>

      {project.role === "owner" ? (
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 self-start @3xl:col-start-auto @3xl:row-start-auto @3xl:self-auto">
          <ProjectActions
            project={project}
            onUpdateProject={onUpdateProject}
            onDeleteProject={onDeleteProject}
          />
        </div>
      ) : null}
    </li>
  );
}

function ProjectCompletion({
  name,
  completion,
}: {
  name: string;
  completion: ProjectListItem["taskCompletion"];
}) {
  if (!completion) {
    return <span className="text-xs text-muted-foreground">Task metrics unavailable</span>;
  }

  if (completion.total === 0) {
    return <span className="text-xs text-muted-foreground @3xl:text-sm">No tasks</span>;
  }

  const percent = Math.round((completion.completed / completion.total) * 100);
  const taskSummary = `${completion.completed} of ${completion.total} ${completion.total === 1 ? "task" : "tasks"}`;

  return (
    <div
      role="progressbar"
      aria-label={`${name} completion`}
      aria-valuenow={percent}
      aria-valuetext={`${percent}% complete, ${taskSummary} completed`}
      className="min-w-0 text-xs tabular-nums"
    >
      <div className="flex flex-wrap items-baseline gap-x-1.5 @3xl:justify-between">
        <span className="font-semibold @3xl:text-sm">
          {percent}%<span className="@3xl:sr-only"> complete</span>
        </span>
        <span className="text-muted-foreground">{taskSummary}</span>
      </div>
      <div className="mt-1 hidden h-1 overflow-hidden rounded-full bg-muted @3xl:block">
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function ProjectActions({
  project,
  onUpdateProject,
  onDeleteProject,
}: Pick<ProjectListActions, "onUpdateProject" | "onDeleteProject"> & { project: ProjectListItem }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            aria-label={`Edit project ${project.name}`}
            title="Edit project"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[calc(100dvh-1rem)] max-w-lg overflow-y-auto p-5 sm:max-h-[calc(100dvh-2rem)]"
        >
          <DialogTitle className="mb-4 text-lg">Edit project</DialogTitle>
          <ProjectEditForm
            project={project}
            onSave={async (formData) => {
              await onUpdateProject(formData);
              setIsEditOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <Button
        ref={deleteButtonRef}
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete project ${project.name}`}
        title="Delete project"
        onClick={() => setIsDeleteOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
      <ConfirmDialog
        isOpen={isDeleteOpen}
        title="Delete project"
        description={`Delete “${project.name}”? This action cannot be undone.`}
        confirmLabel="Delete project"
        isConfirming={isDeleting}
        onConfirm={() => startDelete(async () => {
          const formData = new FormData();
          formData.set("projectId", project.id);
          await onDeleteProject(formData);
          setIsDeleteOpen(false);
        })}
        onCancel={() => setIsDeleteOpen(false)}
        onCloseAutoFocus={(event) => {
          const button = deleteButtonRef.current;
          if (button) {
            event.preventDefault();
            button.focus();
          }
        }}
      />
    </>
  );
}

function ProjectEditForm({
  project,
  onSave,
}: {
  project: ProjectListItem;
  onSave: (formData: FormData) => Promise<void>;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [icon, setIcon] = useState(project.icon);
  const isDirty =
    name.trim() !== project.name.trim() ||
    description.trim() !== (project.description ?? "").trim() ||
    icon !== project.icon;
  const canSave = isDirty && name.trim().length >= 2;

  return (
    <form action={onSave} className="grid gap-4">
      <input type="hidden" name="projectId" value={project.id} />
      {icon !== project.icon ? <input type="hidden" name="icon" value={icon ?? ""} /> : null}
      <ProjectIconField icon={icon} onChange={setIcon} />
      <div className="grid gap-2">
        <label htmlFor={`name-${project.id}`} className="text-sm font-medium">
          Name
        </label>
        <EmojiInputField
          id={`name-${project.id}`}
          name="name"
          required
          minLength={2}
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-11 rounded-md border border-input bg-background px-3 text-sm"
        />
      </div>
      <div className="grid gap-2">
        <label htmlFor={`description-${project.id}`} className="text-sm font-medium">
          Description
        </label>
        <EmojiTextareaField
          id={`description-${project.id}`}
          name="description"
          rows={3}
          maxLength={500}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <DialogClose asChild>
          <Button type="button" variant="secondary" className="min-h-11">Cancel</Button>
        </DialogClose>
        <SaveProjectButton canSave={canSave} />
      </div>
    </form>
  );
}

function SaveProjectButton({ canSave }: { canSave: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="min-h-11" disabled={!canSave || pending}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}
