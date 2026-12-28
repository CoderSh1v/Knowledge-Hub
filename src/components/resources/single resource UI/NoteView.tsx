"use client"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { ResourceType } from "@/generated/prisma/enums"

export type ResourceTag = {
    id: string
    name: string
}

export type ResourceProps = {
    resource: {
        id: string
        projectId: string
        displayName: string
        type: ResourceType
        resourceTags: ResourceTag[]
        content?: string | null
        description?: string | null
        externalLink?: string | null
        file?: {
            fileURL: string
            mimeType: string
        } | null
        deletedAt?: string | null
    }
}

export type ResourceEdit =
    | { content: string }
    | {
        name: string
        externalLink: string
        description: string
    }

export type EditorProps = ResourceProps & {
    isEditing: boolean
    isPending: boolean
    onSave: (body: ResourceEdit) => Promise<void>
}

export function NoteView({ resource, isEditing, isPending, onSave }: EditorProps) {

    if (!isEditing) {
        return (
            <p className="whitespace-pre-wrap wrap-break-word rounded-lg border p-6">
                {resource.content || "No content yet. Click Edit to add content."}
            </p>
        )
    }

    return (
        <form
            className="space-y-4 rounded-lg border p-6"
            onSubmit={(event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)
                void onSave({ content: String(form.get("content") ?? "") })
            }}>
            <label htmlFor="content">Content</label>

            <Textarea id="content" name="content" rows={15}
                className="min-h-72 font-mono" disabled={isPending}
                defaultValue={resource.content ?? ""} />

            <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save changes"}
            </Button>
        </form>
    )
}