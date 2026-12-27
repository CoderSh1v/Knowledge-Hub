"use client"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { statusConfig } from '@/components/dashboard/projectCard'
import DeleteButton from '@/components/projects/deleteProject'
import Navbar from '@/components/navbar'
import ChangeStatusButton from '@/components/projects/changeStatusButton'
import EditButton from '@/components/projects/editDialog'
import CreateResourceDialog from '@/components/projects/createResourceDialog'
import { FolderX } from "lucide-react"
import ResourceSection from "@/components/resources/resourceSection"
import { useRouter } from "next/navigation"
import { Button } from '@/components/ui/button'


type Project = {
    name: string,
    id: string,
    description?: string,
    status: 'ACTIVE' | 'ARCHIVED',
    userId: string,
    createdAt: string,
    updatedAt: string,
    deletedAt?: string
}

const SingleProject = () => {
    const params = useParams<{ id: string }>()
    const [project, setProject] = useState<Project | null>(null)
    const [resources, setResources] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const router = useRouter()

    useEffect(() => { getProject() }, [])

    const getProject = async () => {
        setLoading(true)
        try {
            const response = await fetch(`/api/projects/${params.id}`)
            if (response.status === 401) {
                router.replace("/signin?reason=session_expired")
                return
            }
            if (response.status === 404) {
                setProject(null)
                setError(null)
                return
            }


            if (!response.ok) { throw new Error("Unable to load resources/projects") }
            const data = await response.json()

            setProject(data.project)
            setResources(data.resources)
            setError(null)
        } catch (error) {
            setError("Unable to load projects. Please try again")
        }
        finally { setLoading(false) }
    }

    if (loading) return <>Loading...</>
    if (error)
        return (
            <> <Navbar />
                <div className="flex flex-col items-center gap-4 py-12">
                    <p className="text-red-500">{error}</p>
                    <Button onClick={() => { getProject() }}>Retry</Button>
                </div>
            </>)
    if (!project) return (
        <div className="flex flex-col items-center justify-center gap-2 py-12">
            <FolderX className="h-10 w-10 text-muted-foreground" />
            <p className="text-lg font-medium">Project not found</p>
            <p className="text-base text-muted-foreground">
                This project may have been deleted or moved.
            </p>
        </div>
    )
    const config = statusConfig[project.status];
    return (<div>

        <Navbar />
        <main className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-4xl font-bold text-gray-900 mb-4">{project.name}</h1>
                    <span className={`${config.bg} ${config.text} border-0`}>
                        {config.label}
                    </span>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-8 mb-8">
                    <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">
                        Description
                    </h2>
                    <p className="text-gray-700 leading-relaxed">{project.description}</p>
                </div>
                <div className="flex gap-3">
                    <ChangeStatusButton id={project.id} status={project.status} onSuccess={getProject} />
                    <EditButton id={project.id} name={project.name} description={project.description} onSuccess={getProject} />
                    <DeleteButton id={params.id} />
                </div>
                <br />
                <CreateResourceDialog projectId={params.id} onSuccess={getProject} />
                <ResourceSection resources={resources} projectId={params.id} onDelete={getProject} />
            </div>
        </main>
    </div>
    )
}

export default SingleProject