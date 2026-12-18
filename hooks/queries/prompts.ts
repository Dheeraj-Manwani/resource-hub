"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query"
import { toast } from "react-hot-toast"

import { api, toQueryString } from "@/lib/api-client"
import { inProject } from "@/lib/optimistic/lists"
import { resolvePromptTitle, type PromptDto } from "@/lib/prompts/dto"
import { syncMutation } from "@/lib/sync/mutations"

const KEY = ["prompts"]

/** Library writes run one at a time, in order, so a prompt can't reach the
 * server before the folder it was just filed into. */
export const LIBRARY_WRITES = { id: "prompt-library" }

/** No project means the whole library. */
export type PromptFilters = {
  projectId?: string
  includeDescendants?: boolean
}

type Data = { items: PromptDto[] }

/** Prompts are fetched once per view and then kept current from our own writes,
 * so there is no focus refetch and no refetch after a save. Copying and
 * searching never touch this module at all. */
export function usePrompts(filters: PromptFilters = {}) {
  return useQuery({
    queryKey: [...KEY, filters],
    queryFn: ({ signal }) =>
      api<Data>(`/api/v1/prompts${toQueryString(filters)}`, { signal }),
    select: (d) => d.items,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })
}

export type PromptSnapshot = [QueryKey, Data | undefined][]

export function snapshotPrompts(qc: QueryClient): PromptSnapshot {
  return qc.getQueriesData<Data>({ queryKey: KEY })
}

export function restorePrompts(qc: QueryClient, saved?: PromptSnapshot) {
  saved?.forEach(([key, data]) => qc.setQueryData(key, data))
}

/** Applies `change` to every cached prompt list, passing that list's filters. */
export function patchPromptLists(
  qc: QueryClient,
  change: (items: PromptDto[], filters: PromptFilters) => PromptDto[]
) {
  for (const [key, data] of qc.getQueriesData<Data>({ queryKey: KEY })) {
    if (!data) continue
    qc.setQueryData<Data>(key, {
      items: change(data.items, key[1] as PromptFilters),
    })
  }
}

const newestFirst = (a: PromptDto, b: PromptDto) =>
  a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0

/** Puts `prompt` into every list it now belongs to and out of the others. */
function place(qc: QueryClient, prompt: PromptDto) {
  patchPromptLists(qc, (items, filters) => {
    const others = items.filter((p) => p.id !== prompt.id)
    const belongs =
      !filters.projectId ||
      !!inProject(
        qc,
        prompt.projectId,
        filters.projectId,
        filters.includeDescendants
      )
    return belongs ? [prompt, ...others].sort(newestFirst) : others
  })
}

/** Swaps the optimistic row for what the server returned, in place. */
function replace(qc: QueryClient, prompt: PromptDto) {
  patchPromptLists(qc, (items) =>
    items.some((p) => p.id === prompt.id)
      ? items.map((p) => (p.id === prompt.id ? prompt : p))
      : items
  )
}

export type CreatePromptInput = {
  /** Generated once per attempt so a retried request can't make a duplicate. */
  clientId: string
  projectId: string | null
  folderId: string | null
  title: string
  body: string
}

export function useCreatePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.create"),
    scope: LIBRARY_WRITES,
    mutationFn: (input: CreatePromptInput) =>
      api<PromptDto>("/api/v1/prompts", { method: "POST", body: input }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshotPrompts(qc)
      const now = new Date().toISOString()
      place(qc, {
        id: input.clientId,
        projectId: input.projectId,
        folderId: input.folderId,
        title: resolvePromptTitle(input.title, input.body),
        body: input.body,
        createdAt: now,
        updatedAt: now,
      })
      return { saved }
    },
    onSuccess: (prompt) => replace(qc, prompt),
    onError: (error, _input, context) => {
      restorePrompts(qc, context?.saved)
      toast.error(`Couldn't create prompt: ${error.message}`)
    },
  })
}

export type PromptPatch = Partial<
  Pick<PromptDto, "title" | "body" | "projectId" | "folderId">
>

export function useUpdatePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.update"),
    scope: LIBRARY_WRITES,
    mutationFn: ({ id, patch }: { id: string; patch: PromptPatch }) =>
      api<PromptDto>(`/api/v1/prompts/${id}`, {
        method: "PATCH",
        body: patch,
      }),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshotPrompts(qc)
      const current = saved
        .flatMap(([, data]) => data?.items ?? [])
        .find((p) => p.id === id)
      if (current) {
        const body = patch.body ?? current.body
        const edited = patch.body !== undefined || patch.title !== undefined
        place(qc, {
          ...current,
          ...patch,
          body,
          title:
            patch.title === undefined
              ? current.title
              : resolvePromptTitle(patch.title, body),
          // Re-filing keeps a prompt's "updated" time, as the server does.
          updatedAt: edited ? new Date().toISOString() : current.updatedAt,
        })
      }
      return { saved }
    },
    onSuccess: (prompt) => replace(qc, prompt),
    onError: (error, _input, context) => {
      restorePrompts(qc, context?.saved)
      toast.error(`Couldn't save prompt: ${error.message}`)
    },
  })
}

export function useDeletePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.delete"),
    scope: LIBRARY_WRITES,
    mutationFn: ({ id }: { id: string }) =>
      api<null>(`/api/v1/prompts/${id}`, { method: "DELETE" }),
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshotPrompts(qc)
      patchPromptLists(qc, (items) => items.filter((p) => p.id !== id))
      return { saved }
    },
    onSuccess: () => toast.success("Prompt moved to Trash"),
    onError: (error, _input, context) => {
      restorePrompts(qc, context?.saved)
      toast.error(`Couldn't delete prompt: ${error.message}`)
    },
  })
}
