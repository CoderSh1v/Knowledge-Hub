'use client';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import Image from 'next/image';
import { ResourceProps } from './NoteView';
import { Input } from '@/components/ui/input';
import { useState, Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export function FileView({ resource, isEditing, setIsEditing }: { resource: ResourceProps['resource'], isEditing: boolean, setIsEditing: Dispatch<SetStateAction<boolean>> }) {
   
    const router = useRouter()
    const [editTitle, setEditTitle] = useState(resource.displayName);
    const [editDescription, setEditDescription] = useState(resource.description);
    const [editfile, setEditFile] = useState<File | null>(null);
    const handleSave = async () => {
        const formData = new FormData();
        formData.append("title", editTitle);
        formData.append("description", editDescription ?? "");
        formData.append("type", resource.type)
        if (editfile) formData.append("file", editfile);
        const response = await fetch(`/api/resources/${resource.id}`, {
            method: "PUT",
            body: formData,
        });
        const data = await response.json()
        if (!response.ok) {
            toast.error(data.message)
            return
        }
        router.refresh()
        setIsEditing(false);
    };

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
                                    <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="File title" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 mb-2">File</label>
                                    <Input type="file" onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        setEditFile(file)
                                    }} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 mb-2">Description</label>
                                    <textarea value={editDescription ?? ''} onChange={(e) => setEditDescription(e.target.value)} rows={4} className="w-full border border-gray-300 rounded-md p-2 text-sm" placeholder="Enter description" />
                                </div>
                                <Button onClick={handleSave} className="w-full">
                                    Save Changes
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
