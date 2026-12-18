"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "react-hot-toast"

import {
  LIBRARY_WRITES,
  patchPromptLists,
  restorePrompts,
  snapshotPrompts,
} from "@/hooks/queries/prompts"
import { api } from "@/lib/api-client"
import type { PromptFolderDto } from "@/lib/prompts/folders"
import { syncMutation } from "@/lib/sync/mutations"

const KEY = ["prompt-folders"]

type Data = { items: PromptFolderDto[] }

export function usePromptFolders() {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => api<Data>("/api/v1/prompt-folders", { signal }),
    select: (d) => d.items,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })
}

/** Optimistic change to the folder list; returns what to restore on failure. */
function useFolderCache() {
  const qc = useQueryClient()
  return {
    qc,
    async apply(change: (items: PromptFolderDto[]) => PromptFolderDto[]) {
      await qc.cancelQueries({ queryKey: KEY })
      const saved = qc.getQueryData<Data>(KEY)
      if (saved) qc.setQueryData<Data>(KEY, { items: change(saved.items) })
      return saved
    },
    rollback(saved?: Data) {
      if (saved) qc.setQueryData(KEY, saved)
    },
  }
}

export function useCreatePromptFolder() {
  const cache = useFolderCache()
  return useMutation({
    ...syncMutation("prompt-folder.create"),
    scope: LIBRARY_WRITES,
    mutationFn: (input: {
      clientId: string
      name: string
      parentId: string | null
    }) =>
      api<PromptFolderDto>("/api/v1/prompt-folders", {
        method: "POST",
        body: input,
      }),
    onMutate: async ({ clientId, name, parentId }) => ({
      saved: await cache.apply((items) => [
        ...items,
        { id: clientId, name, parentId },
      ]),
    }),
    onError: (error, _input, context) => {
      cache.rollback(context?.saved)
      toast.error(`Couldn't create folder: ${error.message}`)
    },
  })
}

export function useUpdatePromptFolder() {
  const cache = useFolderCache()
  return useMutation({
    ...syncMutation("prompt-folder.update"),
    scope: LIBRARY_WRITES,
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: { name?: string; parentId?: string | null }
    }) =>
      api<PromptFolderDto>(`/api/v1/prompt-folders/${id}`, {
        method: "PATCH",
        body: patch,
      }),
    onMutate: async ({ id, patch }) => ({
      saved: await cache.apply((items) =>
        items.map((f) => (f.id === id ? { ...f, ...patch } : f))
      ),
    }),
    onError: (error, _input, context) => {
      cache.rollback(context?.saved)
      toast.error(`Couldn't save folder: ${error.message}`)
    },
  })
}

export function useDeletePromptFolder() {
  const cache = useFolderCache()
  return useMutation({
    ...syncMutation("prompt-folder.delete"),
    scope: LIBRARY_WRITES,
    mutationFn: ({ id }: PromptFolderDto) =>
      api<null>(`/api/v1/prompt-folders/${id}`, { method: "DELETE" }),
    // Mirrors the server: the folder's contents move up to its parent.
    onMutate: async ({ id, parentId }) => {
      const saved = await cache.apply((items) =>
        items
          .filter((f) => f.id !== id)
          .map((f) => (f.parentId === id ? { ...f, parentId } : f))
      )
      await cache.qc.cancelQueries({ queryKey: ["prompts"] })
      const prompts = snapshotPrompts(cache.qc)
      patchPromptLists(cache.qc, (items) =>
        items.map((p) => (p.folderId === id ? { ...p, folderId: parentId } : p))
      )
      return { saved, prompts }
    },
    onSuccess: () => toast.success("Folder deleted"),
    onError: (error, _input, context) => {
      cache.rollback(context?.saved)
      restorePrompts(cache.qc, context?.prompts)
      toast.error(`Couldn't delete folder: ${error.message}`)
    },
  })
}
