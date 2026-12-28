'use client'
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { X, Plus } from 'lucide-react';
import { ResourceProps, ResourceTag } from './single resource UI/NoteView';
import { toast } from 'sonner';
import { useMutation } from '@/hooks/useMutation';
import { apiRequest } from '@/lib/apiRequest';

const ShowAndEditTags = ({ resource }: { resource: ResourceProps['resource'] }) => {
    const [newTag, setNewTag] = useState('');
    const [tags, setTags] = useState<ResourceTag[]>(resource.resourceTags);
    const { mutate, isPending } = useMutation()

    const handleAddTag = async () => {
        const tagName = newTag.trim().toLowerCase()

        if (!tagName) return
        if (tagName.length > 20) {
            toast.error("Tag cannot exceed 20 characters")
            return
        }
        if (tags.some(tag => tag.name === tagName)) {
            toast.error("Tag already exists")
            return
        }

        const result = await mutate(() =>
            apiRequest<{ message: string; tag: ResourceTag }>(
                `/api/resources/${resource.id}/tags`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tagName })
                }
            )
        )

        if (!result?.success) return

        const tag = result.data.tag
        setTags(prev =>
            prev.some(t => t.id === tag.id) ? prev : [...prev, tag]
        )
        setNewTag("")
    }

    const handleRemoveTag = async (tagId: string) => {
        const result = await mutate(() =>
            apiRequest<{ message: string }>(
                `/api/resources/${resource.id}/tags/${tagId}`,
                { method: "DELETE" }
            )
        )
        if (!result?.success) return
        setTags(prev => prev.filter(tag => tag.id !== tagId))
    }
    return (
        <>
            <div className="bg-white rounded-lg border border-gray-200 p-8">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Tags</h2>

                {/* Add Tag */}
                <div className="flex gap-2 mb-4">
                    <Input placeholder="Add a new tag"
                        value={newTag} disabled={isPending}
                        maxLength={20} onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault()
                                void handleAddTag()
                            }
                        }} />
                    <Button type="button" size="sm" variant="outline"
                        disabled={isPending || !newTag.trim()}
                        onClick={handleAddTag} className="px-3">
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>

                {/* Display Tags */}
                {tags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                        {tags.map((tag) => (
                            <Badge key={tag.id} variant="secondary" className="flex gap-2 items-center py-2">
                                {tag.name}
                                <button type="button" disabled={isPending}
                                    onClick={() => handleRemoveTag(tag.id)}
                                    aria-label={`Remove ${tag.name}`}
                                    className="hover:text-red-600 disabled:opacity-50">
                                    <X className="w-3 h-3" />
                                </button>
                            </Badge>
                        ))}
                    </div>
                ) : (<p className="text-sm text-gray-500">No tags yet</p>)}
            </div>
        </>
    )
}

export default ShowAndEditTags
