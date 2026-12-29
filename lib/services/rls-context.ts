import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma } from "@prisma/client";

import { shouldUseActorRlsContext } from "@/lib/env.server";
import { prisma } from "@/lib/prisma";

export type DbClient = Prisma.TransactionClient | typeof prisma;
const RLS_CONTEXT_TRANSACTION_TIMEOUT_MS = 30_000;
const RLS_CONTEXT_TRANSACTION_MAX_WAIT_MS = 5_000;

function normalizeActorUserId(actorUserId: string | null | undefined): string {
  if (typeof actorUserId !== "string") {
    return "";
  }

  return actorUserId.trim();
}

export async function withActorRlsContext<T>(
  actorUserId: string | null | undefined,
  operation: (db: Prisma.TransactionClient) => Promise<T>,
  options?: {
    forceTransaction?: boolean;
    actorKind?: "human" | "agent";
    allowPrivateNoteTodoContext?: boolean;
  }
): Promise<T> {
  const normalizedActorUserId = normalizeActorUserId(actorUserId);
  if (!normalizedActorUserId) {
    throw new Error("unauthorized");
  }

  const unit = humanUnit.getStore();
  if (unit) {
    if (unit.actor !== normalizedActorUserId || options?.actorKind === "agent" || options?.allowPrivateNoteTodoContext) {
      throw new Error("transaction-actor-mismatch");
    }
    return operation(unit.db);
  }

  const useActorContext = shouldUseActorRlsContext();
  if (!useActorContext && !options?.forceTransaction) {
    return operation(prisma as unknown as Prisma.TransactionClient);
  }

  return prisma.$transaction(
    async (db) => {
      if (useActorContext && typeof db.$executeRaw !== "function") {
        throw new Error(
          "Prisma client does not support $executeRaw; cannot set RLS context"
        );
      }

      if (useActorContext) {
        await db.$executeRaw`SELECT set_config('app.user_id', ${normalizedActorUserId}, true)`;
        if (options?.actorKind) {
          await db.$executeRaw`SELECT set_config('app.actor_kind', ${options.actorKind}, true)`;
        }
        if (options?.allowPrivateNoteTodoContext) {
          await db.$executeRaw`SELECT set_config('app.allow_private_note_todo_context', 'true', true)`;
        }
      }
      return operation(db);
    },
    {
      timeout: RLS_CONTEXT_TRANSACTION_TIMEOUT_MS,
      maxWait: RLS_CONTEXT_TRANSACTION_MAX_WAIT_MS,
    }
  );
}

// Explicit opt-in for composing multiple human service operations atomically.
const humanUnit = new AsyncLocalStorage<{actor:string;db:Prisma.TransactionClient}>();
export function withHumanUnitOfWork<T>(actor:string,run:(db:Prisma.TransactionClient)=>Promise<T>){
  return withActorRlsContext(actor,db=>humanUnit.run({actor,db},()=>run(db)),{forceTransaction:true,actorKind:"human"});
}
