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

export type PromptFilters = {
  projectId: string
  includeDescendants?: boolean
}

type Data = { items: PromptDto[] }

/** Prompts are fetched once per project view and then kept current from our own
 * writes, so there is no focus refetch and no refetch after a save. Copying and
 * searching never touch this module at all. */
export function usePrompts(filters: PromptFilters) {
  return useQuery({
    queryKey: [...KEY, filters],
    queryFn: ({ signal }) =>
      api<Data>(`/api/v1/prompts${toQueryString(filters)}`, { signal }),
    select: (d) => d.items,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })
}

type Snapshot = [QueryKey, Data | undefined][]

function snapshot(qc: QueryClient): Snapshot {
  return qc.getQueriesData<Data>({ queryKey: KEY })
}

function restore(qc: QueryClient, saved?: Snapshot) {
  saved?.forEach(([key, data]) => qc.setQueryData(key, data))
}

/** Applies `change` to every cached prompt list, passing that list's filters. */
function patchLists(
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

/** Swaps the optimistic row for what the server returned, in place. */
function replace(qc: QueryClient, prompt: PromptDto) {
  patchLists(qc, (items) =>
    items.some((p) => p.id === prompt.id)
      ? items.map((p) => (p.id === prompt.id ? prompt : p))
      : items
  )
}

export type CreatePromptInput = {
  /** Generated once per attempt so a retried request can't make a duplicate. */
  clientId: string
  projectId: string
  title: string
  body: string
}

export function useCreatePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.create"),
    mutationFn: (input: CreatePromptInput) =>
      api<PromptDto>("/api/v1/prompts", { method: "POST", body: input }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshot(qc)
      const now = new Date().toISOString()
      const optimistic: PromptDto = {
        id: input.clientId,
        projectId: input.projectId,
        title: resolvePromptTitle(input.title, input.body),
        body: input.body,
        createdAt: now,
        updatedAt: now,
      }
      patchLists(qc, (items, filters) =>
        inProject(
          qc,
          input.projectId,
          filters.projectId,
          filters.includeDescendants
        )
          ? [optimistic, ...items]
          : items
      )
      return { saved }
    },
    onSuccess: (prompt) => replace(qc, prompt),
    onError: (error, _input, context) => {
      restore(qc, context?.saved)
      toast.error(`Couldn't create prompt: ${error.message}`)
    },
  })
}

export type UpdatePromptInput = {
  id: string
  projectId: string
  title: string
  body: string
}

export function useUpdatePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.update"),
    mutationFn: ({ id, title, body }: UpdatePromptInput) =>
      api<PromptDto>(`/api/v1/prompts/${id}`, {
        method: "PATCH",
        body: { title, body },
      }),
    onMutate: async ({ id, title, body }) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshot(qc)
      const updatedAt = new Date().toISOString()
      patchLists(qc, (items) =>
        items
          .map((p) =>
            p.id === id
              ? {
                  ...p,
                  title: resolvePromptTitle(title, body),
                  body,
                  updatedAt,
                }
              : p
          )
          .sort(newestFirst)
      )
      return { saved }
    },
    onSuccess: (prompt) => replace(qc, prompt),
    onError: (error, _input, context) => {
      restore(qc, context?.saved)
      toast.error(`Couldn't save prompt: ${error.message}`)
    },
  })
}

export function useDeletePrompt() {
  const qc = useQueryClient()
  return useMutation({
    ...syncMutation("prompt.delete"),
    mutationFn: ({ id }: { id: string; projectId: string }) =>
      api<null>(`/api/v1/prompts/${id}`, { method: "DELETE" }),
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = snapshot(qc)
      patchLists(qc, (items) => items.filter((p) => p.id !== id))
      return { saved }
    },
    onSuccess: () => toast.success("Prompt moved to Trash"),
    onError: (error, _input, context) => {
      restore(qc, context?.saved)
      toast.error(`Couldn't delete prompt: ${error.message}`)
    },
  })
}
