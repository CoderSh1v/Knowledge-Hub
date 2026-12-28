"use client"

import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { EditorProps } from "./NoteView"

const linkSchema = z.object({
    name: z.string().trim().min(1, "Enter a title").max(20),
    externalLink: z.string().trim().pipe(
        z.url({ protocol: /^https?$/, error: "Enter a valid HTTP or HTTPS URL" })),
    description: z.string().trim().max(200)
})

export function LinkView({ resource, isEditing, isPending, onSave }: EditorProps) {

    if (!isEditing) {
        const url = linkSchema.shape.externalLink.safeParse(resource.externalLink)
        if (!url.success) return <p>Edit this resource to add a valid web link.</p>

        return (
            <a href={url.data} target="_blank" rel="noopener noreferrer"
                className="break-all text-blue-600 underline">
                {url.data}
            </a>
        )
    }

    return (
        <form className="rounded-lg border p-6" onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const result = linkSchema.safeParse(Object.fromEntries(form))

            if (!result.success) {
                toast.error(result.error.issues[0].message)
                return
            }
            void onSave(result.data)
        }}>
            <fieldset disabled={isPending} className="grid gap-3">
                <label htmlFor="name">Title</label>
                <Input id="name" name="name" required maxLength={20}
                    defaultValue={resource.displayName} />

                <label htmlFor="externalLink">URL</label>

                <Input id="externalLink" name="externalLink" type="url" required
                    defaultValue={resource.externalLink ?? ""} />

                <label htmlFor="description">Description</label>

                <Textarea id="description" name="description" maxLength={200}
                    defaultValue={resource.description ?? ""} />

                <Button type="submit">
                    {isPending ? "Saving..." : "Save changes"}
                </Button>
            </fieldset>
        </form >)
}