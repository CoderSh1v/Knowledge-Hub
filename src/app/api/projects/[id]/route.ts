import prisma from "@/lib/db"
import verifySession from "@/lib/verifySession"
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/client";
import z from "zod"


export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const { id } = await params;


    try {
        const project = await prisma.project.findUnique({
            where: { id, userId: session.userId, deletedAt: null },
            select: {
                description: true,
                name: true,
                status: true,
                id: true,
                resources: {
                    where: { userId: session.userId, deletedAt: null },
                    select: {
                        id: true,
                        type: true,
                        displayName: true,
                        description: true,
                        externalLink: true,
                        file: {
                            where: { userId: session.userId, deletedAt: null },
                            select: {
                                fileURL: true,
                                mimeType: true,
                            }
                        },
                        resourceTags: {
                            select: {
                                tag: {
                                    select: {
                                        id: true,
                                        name: true
                                    }
                                }
                            }
                        }
                    }
                }

            }
        })
        if (!project)
            return Response.json({ message: "Project not found" }, { status: 404 })

        const projectData = {
            description: project.description,
            name: project.name,
            id: project.id,
            status: project.status,
        }
        const resources = project.resources.map((resource) => ({
            ...resource,
            resourceTags: resource.resourceTags?.map((rt) => rt.tag)
        }))

        return Response.json({ project: projectData, resources }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const { id } = await params;

    try {
        await prisma.$transaction(async (tx) => {
            const project = await tx.project.update({
                where: { id, userId: session.userId, deletedAt: null },
                data: { deletedAt: new Date() }
            })

            await tx.activityLog.create({
                data: {
                    actionType: "PROJECT_DELETED",
                    user: { connect: { id: session.userId } },
                    project: { connect: { id: project.id } },
                    metadata: { message: "Project moved to trash" }
                }
            })
        })
        return Response.json({ message: "Project moved to trash" }, { status: 200 })
    } catch (error) {
        if (error instanceof PrismaClientKnownRequestError && error.code === "P2025")
            return Response.json({ message: "Project Not found" }, { status: 404 })

        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}

const patchRequestSchema = z.object({
    name: z.string().trim().min(1).max(20).optional(),
    description: z.string().trim().max(300).optional(),
    status: z.enum(["ARCHIVED", "ACTIVE"]).optional()
}).refine(
    data => Object.keys(data).length > 0,
    { message: "At least one field must be provided" }
)

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {

    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const { id } = await params;

    let request: unknown;
    try { request = await req.json(); }
    catch { return Response.json({ message: "Invalid JSON body" }, { status: 400 }) }

    const result = patchRequestSchema.safeParse(request);
    if (!result.success)
        return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 });

    const body = result.data

    try {
        await prisma.$transaction(async (tx) => {
            const project = await tx.project.update({
                where: { id: id, userId: session.userId, deletedAt: null },
                data: {
                    status: body.status,
                    name: body.name,
                    description: body.description
                }
            })
            await tx.activityLog.create({
                data: {
                    actionType: "PROJECT_UPDATED",
                    user: { connect: { id: session.userId } },
                    project: { connect: { id: project.id } },
                    metadata: { changes: body }
                }
            })
        })
        return Response.json({ message: "Project Updated" }, { status: 200 })
    } catch (error) {
        if (error instanceof PrismaClientKnownRequestError) {
            if (error.code === "P2025")
                return Response.json({ message: "Project Not found" }, { status: 404 })
            if (error.code === "P2002")
                return Response.json({ message: "Project already exists" }, { status: 409 })
        }
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }

}