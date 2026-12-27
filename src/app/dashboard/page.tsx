"use client"
import CreateProject from "@/components/dashboard/createProject"
import ProjectCard from "@/components/dashboard/projectCard"
import { useEffect, useState } from "react"
import { Project } from "@/components/dashboard/projectCard"
import { useRouter } from "next/navigation"
import Navbar from "@/components/navbar"
import { Button } from '@/components/ui/button'

const Dashboard = () => {
    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null)
    const router = useRouter()


    useEffect(() => {
        getProjects()
    }, [])

    const getProjects = async () => {
        setError(null)
        try {
            const response = await fetch("/api/projects")

            if (response.status === 401) {
                router.replace("/signin?reason=session_expired")
                return
            }

            if (!response.ok) { throw new Error("Unable to load project") }
            const data = await response.json()
            setProjects(data.projects)
        }
        catch { setError("Unable to load projects. Please try again") }
        finally { setLoading(false) }

    }

    if (loading)
        return (<div>Loading... </div>)
    if (error)
        return (
            <> <Navbar />
                <div className="flex flex-col items-center gap-4 py-12">
                    <p className="text-red-500">{error}</p>
                    <Button onClick={() => {
                        setLoading(true)
                        getProjects()
                    }}>Retry</Button>
                </div>
            </>)
    return (
        <div>
            <Navbar />
            <div className="flex justify-center mt-8">
                <CreateProject />
            </div>


            {projects.length === 0 ?
                <>
                    <div className="flex flex-col items-center justify-center gap-2 py-12">
                        <p className="text-lg font-medium">You don't have projects</p>
                    </div>
                </>
                : projects.map((project) => {
                    return <ProjectCard key={project.id} name={project.name} description={project.description} id={project.id} status={project.status} />
                })}
        </div>
    )
}

export default Dashboard
