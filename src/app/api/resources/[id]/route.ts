import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";
import { Prisma } from "@/generated/prisma/client";
import z from "zod"
import { verifyMimeType } from "@/app/utils/verifyMimeType";
import { ApiError } from "@/app/utils/ApiError"
import { deleteCloudinaryFile } from "@/lib/cloudinary";


export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    try {
        const { id } = await params
        const fullResource = await prisma.resource.findFirst({
            where: {
                id, userId: session.userId, deletedAt: null,
                project: { userId: session.userId, deletedAt: null }
            },
            select: {
                id: true,
                type: true,
                displayName: true,
                description: true,
                externalLink: true,
                content: true,
                projectId: true,
                file: {
                    where: { userId: session.userId, deletedAt: null, status: "ATTACHED" },
                    select: {
                        fileURL: true,
                        mimeType: true,
                    }
                },
                resourceTags: {
                    where: { tag: { userId: session.userId } },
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
        })



        if (!fullResource)
            return Response.json({ message: "Resource not found" }, { status: 404 })


        const resource = {
            ...fullResource,
            resourceTags: fullResource.resourceTags.map(rt => rt.tag)
        }
        return Response.json({ resource }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}

const patchResourceRequestSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1).max(20).optional(),
        description: z.string().trim().max(200).optional(),
        externalLink: z.url().optional(),
        content: z.string().optional(),
        fileId: z.string().trim().min(1).optional()
    }),
    resourceType: z.enum(["PDF", "LINK", "NOTE", "IMAGE"])
}).transform((data) => {
    if (data.resourceType === "LINK") {
        data.body.content = undefined
        data.body.fileId = undefined
    }
    if (data.resourceType === "NOTE") {
        data.body.externalLink = undefined
        data.body.description = undefined
        data.body.fileId = undefined
    }
    if (data.resourceType === "PDF" || data.resourceType === "IMAGE") {
        data.body.externalLink = undefined
        data.body.content = undefined

    }
    return data
}).superRefine((data, ctx) => {
    if (!Object.values(data.body).some(value => value !== undefined))
        ctx.addIssue({ code: "custom", message: "At least one field is required", path: ["body"] })
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })
    let request: unknown
    try {
        request = await req.json();
        if (typeof request !== "object" || request === null || !("body" in request))
            return Response.json({ message: "Invalid request structure" }, { status: 400 });

    } catch (error) {
        if (error instanceof SyntaxError)
            return Response.json({ message: "Invalid JSON body" }, { status: 400 });
        throw error;
    }
    const { id } = await params
    try {
        const verify = await prisma.resource.findUnique({
            where: {
                id, deletedAt: null, userId: session.userId,
                project: { userId: session.userId, deletedAt: null }
            },
            select: { type: true }
        })
        if (!verify)
            return Response.json({ message: "Resource not found" }, { status: 404 })

        const result = patchResourceRequestSchema.safeParse({
            body: request.body,
            resourceType: verify.type
        })
        if (!result.success)
            return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

        const { name, fileId, ...rest } = result.data.body;

        const body = { ...rest, title: name?.toLowerCase(), displayName: name }

        const deletedFile = await prisma.$transaction(async (tx) => {
            const resource = await tx.resource.update({
                where: {
                    id, deletedAt: null, userId: session.userId,
                    project: { userId: session.userId, deletedAt: null }
                },
                data: body
            })
            let previousFile
            if (fileId && (result.data.resourceType == "IMAGE" || result.data.resourceType == "PDF")) {
                previousFile = await tx.file.update({
                    where: { resourceId: id, resource: { id, deletedAt: null, userId: session.userId }, status: "ATTACHED", userId: session.userId, deletedAt: null },
                    data: {
                        status: "DELETING",
                        resource: { disconnect: true }
                    },
                    select: {
                        id: true,
                        publicId: true
                    }
                })
                const file = await tx.file.update({
                    where: {
                        id: result.data.body.fileId,
                        userId: session.userId,
                        status: "PENDING",
                        AND: [{ resourceId: null }, { deletedAt: null }]
                    },
                    data: {
                        status: "ATTACHED",
                        resource: { connect: { id } }
                    }
                })
                const validation = verifyMimeType(result.data.resourceType, file.mimeType)
                if (!validation.success)
                    throw new ApiError(validation.message, validation.status)


            }
            const data = Object.entries(result.data.body).filter(([_, value]) => value != null).map(([key]) => key);
            if (!(data.length == 1 && data[0] === 'content'))
                await tx.activityLog.create({
                    data: {
                        actionType: "RESOURCE_UPDATED",
                        user: { connect: { id: session.userId } },
                        resource: { connect: { id: resource.id } },
                        metadata: {
                            data,
                            message: "Values updated"
                        }
                    }
                })

            return previousFile
        })
        try {
            if (deletedFile?.publicId) {
                const result = await deleteCloudinaryFile(deletedFile.publicId)
                if (result.success) {
                    await prisma.file.delete({
                        where: { status: "DELETING", userId: session.userId, id: deletedFile.id }
                    })
                }
            }
        } catch (error) {
            console.error("Cloudinary deletoion failed or API response failed", error)
            return Response.json({ message: "Updated" }, { status: 200 })
        }
        return Response.json({ message: "Updated" }, { status: 200 })
    } catch (error) {
        if (error instanceof ApiError)
            return Response.json({ message: error.message }, { status: error.status });
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            switch (error.code) {
                case "P2025":
                    return Response.json({ message: "Required record not found" }, { status: 404 });

                case "P2002":
                    return Response.json({ message: "Resource name conflicts with another resource" }, { status: 409 });

                case "P2034":
                    return Response.json({ message: "Concurrent operation conflict. Please retry." }, { status: 409 });
            }
        }
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}



export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    try {
        const { id } = await params
        await prisma.$transaction(async (tx) => {
            await tx.resource.update({
                where: {
                    id, deletedAt: null, userId: session.userId,
                    project: { userId: session.userId, deletedAt: null }
                },
                data: { deletedAt: new Date() }
            })

            await tx.activityLog.create({
                data: {
                    actionType: "RESOURCE_DELETED",
                    user: { connect: { id: session.userId } },
                    resource: { connect: { id: id } },
                    metadata: { message: "Resource moved to trash" }
                }
            })
        })
        return Response.json({ message: "Resource moved to trash" }, { status: 200 })
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            switch (error.code) {
                case "P2025":
                    return Response.json({ message: "Required record not found" }, { status: 404 });

                case "P2003":
                    return Response.json({ message: "Project is deleted or not found" }, { status: 404 });

                case "P2034":
                    return Response.json({ message: "Concurrent operation conflict. Please retry." }, { status: 409 });
            }
        }
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}