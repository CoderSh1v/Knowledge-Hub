'use client'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import Navbar from '@/components/navbar'
import { NoteView, ResourceProps } from '@/components/resources/single resource UI/NoteView'
import { LinkView } from '@/components/resources/single resource UI/LinkView'
import { useRouter } from "next/navigation"
import DeleteResourceButton from '@/components/resources/deleteResource'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ShowAndEditTags from '@/components/resources/ShowAndEditTags'
import { FileView } from '@/components/resources/single resource UI/FileView'
import { FolderX } from 'lucide-react'
import type { ResourceEdit } from "@/components/resources/single resource UI/NoteView"
import { useMutation } from "@/hooks/useMutation"
import { apiRequest } from "@/lib/apiRequest"
import { toast } from "sonner"

const SingleResource = () => {
  const params = useParams<{ id: string }>()
  const [resource, setResource] = useState<ResourceProps["resource"] | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [key, setKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [isSavingFile, setIsSaving] = useState(false)
  const { mutate, isPending } = useMutation()
  const isSaving = isSavingFile || isPending
  const router = useRouter()

  useEffect(() => { getSingleResource() }, [])

  async function getSingleResource() {
    setError(null)
    setNotFound(false)
    try {
      const response = await fetch(`/api/resources/${params.id}`)
      if (response.status === 404) {
        setNotFound(true)
        setResource(null)
        return
      }

      if (response.status === 401) {
        router.replace("/signin?reason=session_expired")
        return
      }

      if (!response.ok) { throw new Error("Unable to load resource") }

      const data = await response.json()
      setResource(data.resource)
    }
    catch { setError("Unable to load resource. Please try again") }
    finally { setLoading(false) }
  }

  if (loading)
    return <><Navbar />Loading...</>


  if (error)
    return (
      <> <Navbar />
        <div className="flex flex-col items-center gap-4 py-12">
          <p className="text-red-500">{error}</p>
          <Button onClick={() => {
            setLoading(true)
            getSingleResource()
          }}>Retry</Button>
        </div>
      </>)


  if (notFound || !resource) return (
    <div className="flex flex-col items-center justify-center gap-2 py-12">
      <FolderX className="h-10 w-10 text-muted-foreground" />
      <p className="text-lg font-medium">Resource not found</p>
      <p className="text-base text-muted-foreground">
        This resource may have been deleted or moved.
      </p>
    </div>
  )
  const saveEdit = async (body: ResourceEdit) => {
    const result = await mutate(() =>
      apiRequest<{ message: string }>(`/api/resources/${resource.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      }
      )
    )
    if (!result?.success) return

    const changes = "content" in body ? { content: body.content } : {
      displayName: body.name,
      externalLink: body.externalLink,
      description: body.description
    }
    setResource({ ...resource, ...changes })
    setIsEditing(false)
    toast.success("Resource updated")
  }

  const editorProps = { resource, isEditing, isPending, onSave: saveEdit }

  let whichResourceToShow

  switch (resource.type) {
    case "NOTE": whichResourceToShow = (<NoteView key={resource.id} {...editorProps} />)
      break

    case "LINK": whichResourceToShow = (<LinkView key={resource.id} {...editorProps} />)
      break

    case "PDF":
    case "IMAGE":
      whichResourceToShow = (
        <FileView resource={resource} key={`${resource.id}-${key}`} isEditing={isEditing}
          setIsEditing={setIsEditing} onSuccess={getSingleResource} isSubmitting={isSaving}
          setIsSubmitting={setIsSaving} />
      )
      break

    default:
      whichResourceToShow = (<div className="text-center p-8">Unknown resource type</div>)
  }

  return (
    <>
      <Navbar />

      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          {/* Name with Edit and Delete Button*/}
          <div className="mb-8">
            <div className="flex items-start justify-between mb-1">
              <h1 className="text-4xl font-bold text-gray-900">{resource.displayName}</h1>
              <div className="flex gap-2">
                <Button variant="outline" disabled={isSaving}
                  onClick={() => {
                    setKey(prev => prev + 1)
                    setIsEditing(prev => !prev)
                  }}>
                  <Pencil className="w-4 h-4 mr-2" />
                  {isEditing ? "Cancel" : "Edit"}
                </Button>

                {!isEditing && !isSaving && (
                  <DeleteResourceButton id={resource.id} projectId={resource.projectId} />
                )}
              </div>
            </div>
          </div>

          {whichResourceToShow}

          {/* Description */}
          {(!isEditing && resource.type !== "NOTE") && (
            <div className="bg-white rounded-lg border border-gray-200 p-8 mb-8">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">
                Description
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {resource.description || 'No description provided.'}
              </p>
            </div>
          )}

          {/* Tags */}
          <ShowAndEditTags resource={resource} />
        </div>
      </div>
    </>
  )
}

export default SingleResource