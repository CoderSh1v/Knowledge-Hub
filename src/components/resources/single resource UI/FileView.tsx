'use client';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import Image from 'next/image';
import { ResourceProps } from './NoteView';
import { Input } from '@/components/ui/input';
import { useState, Dispatch, SetStateAction, useRef } from 'react';
import { toast } from 'sonner'
import { useRouter } from "next/navigation"

type FileViewProps = {
    resource: ResourceProps["resource"]
    isEditing: boolean
    setIsEditing: Dispatch<SetStateAction<boolean>>
    onSuccess: () => Promise<void>
    isSubmitting: boolean
    setIsSubmitting: Dispatch<SetStateAction<boolean>>
}
export function FileView({ resource, isEditing, setIsEditing, onSuccess, isSubmitting, setIsSubmitting }: FileViewProps) {

    const [editTitle, setEditTitle] = useState(resource.displayName)
    const [editDescription, setEditDescription] = useState(resource.description ?? "")
    const [editfile, setEditFile] = useState<File>()
    const fileId = useRef<string | undefined>(undefined)
    const router = useRouter()

    const handleSave = async () => {
        if (isSubmitting) return
        const name = editTitle.trim()
        const description = editDescription?.trim() ?? ""

        if (!name || name.length > 20) {
            toast.error("Title must contain 1-20 characters")
            return
        }
        if (description.length > 200) {
            toast.error("Description cannot exceed 200 characters")
            return
        }
        setIsSubmitting(true)

        try {
            if (editfile && !fileId.current) {
                const fd = new FormData()
                fd.append("file", editfile)
                fd.append("body", JSON.stringify({ title: name, type: resource.type }))

                const response = await fetch("/api/upload", {
                    method: "POST",
                    body: fd
                })
                if (response.status === 401) {
                    router.replace("/signin?reason=session_expired")
                    return
                }

                const upload = await response.json()
                if (!response.ok || !upload.fileId) {
                    toast.error(upload.message || "File upload failed")
                    return
                }
                fileId.current = upload.fileId
            }
            const body: { name?: string, description?: string, fileId?: string } = {}

            if (name !== resource.displayName) body.name = name


            if (description !== (resource.description ?? "")) body.description = description


            if (fileId.current) body.fileId = fileId.current


            if (Object.keys(body).length === 0) {
                toast.info("No changes to save")
                return
            }
            const response = await fetch(`/api/resources/${resource.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ body })
            })
            if (response.status === 401) {
                router.replace("/signin?reason=session_expired")
                return
            }
            const data = await response.json()

            if (!response.ok) {
                toast.error(data.message || "Update failed")
                return
            }
            fileId.current = undefined
            setEditFile(undefined)
            setIsEditing(false)
            toast.success("Resource updated")

            await onSuccess()
        } catch { toast.error("Request failed. Check your connection and try again.") }
        finally { setIsSubmitting(false) }
    }
    return (
        <div className=" bg-gray-50">
            <div className="max-w-4xl mx-auto">
                <div className="bg-white rounded-lg border border-gray-200 p-8 mb-8">
                    <div className="flex flex-col items-center justify-center bg-gray-100 rounded-lg overflow-hidden">
                        {!isEditing && resource.type === "IMAGE" && resource.file?.fileURL ? (
                            <>
                                <div className="relative w-full h-96">
                                    <Image src={resource.file?.fileURL} alt={resource.displayName} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-contain" loading="eager" />
                                </div>
                                <div className="w-full p-4 bg-white border-t border-gray-200 flex items-center justify-center">
                                    <Button asChild size="sm">
                                        <a href={resource.file?.fileURL} target="_blank" rel="noopener noreferrer">
                                            <Download className="w-4 h-4 mr-2" /> Download
                                        </a>
                                    </Button>
                                </div>
                            </>
                        ) : !isEditing && resource.type === "PDF" && resource.file?.fileURL ? (
                            <>
                                <Button asChild size="sm">
                                    <a href={resource.file.fileURL} target="_blank" rel="noopener noreferrer">
                                        Open PDF
                                    </a>
                                </Button>
                            </>
                        ) : !isEditing ? (
                            <div className="p-12 text-center">
                                <div className="text-6xl mb-4">📄</div>
                                <p className="text-gray-600">No File uploaded</p>
                            </div>
                        ) : null}
                    </div>
                    {isEditing && (
                        <div className="bg-white rounded-lg border border-gray-200 p-8 mb-8">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 mb-2">Title</label>
                                    <Input disabled={isSubmitting} value={editTitle}
                                        onChange={e => setEditTitle(e.target.value)} placeholder="File title" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 mb-2">File</label>
                                    <Input type="file" disabled={isSubmitting}
                                        accept={resource.type === "PDF" ? "application/pdf" : "image/jpeg,image/png,image/webp,image/gif"}
                                        onChange={(e) => {
                                            fileId.current = undefined;
                                            setEditFile(e.target.files?.[0]);
                                        }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 mb-2">Description</label>
                                    <textarea disabled={isSubmitting} value={editDescription ?? ''} onChange={(e) => setEditDescription(e.target.value)} rows={4} className="w-full border border-gray-300 rounded-md p-2 text-sm" placeholder="Enter description" />
                                </div>
                                <Button onClick={handleSave} disabled={isSubmitting} className="w-full">
                                    {isSubmitting ? "Saving..." : "Save Changes"}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
