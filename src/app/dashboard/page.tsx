"use client"
import CreateProject from "@/components/dashboard/createProject"
import ProjectCard from "@/components/dashboard/projectCard"
import { useEffect, useState } from "react"
import { Project } from "@/components/dashboard/projectCard"
import { toast } from "sonner"
import Navbar from "@/components/navbar"

const Dashboard = () => {
    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState()
    useEffect(() => {
        getprojects()
    }, [])
    const getprojects = async () => {
        setLoading(true)
        const response = await fetch("/api/projects")
        const data = await response.json()
        if (!response.ok) {
            setLoading(false)
            return toast.error(data.message)
        }
        setProjects(data.projects)
        setLoading(false)
    }

    if (loading)
        return (<div>Loading... </div>)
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
