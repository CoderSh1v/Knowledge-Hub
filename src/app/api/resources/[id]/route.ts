import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";
import { uploadCloudinaryFile } from "@/lib/cloudinary"
import { Prisma } from "@/generated/prisma/client";
import z from "zod"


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
        content: z.string().optional()
    }),
    resourceType: z.enum(["PDF", "LINK", "NOTE", "IMAGE"])
}).transform((data) => {
    if (data.resourceType === "LINK") {
        data.body.content = undefined
    }
    if (data.resourceType === "NOTE") {
        data.body.externalLink = undefined
        data.body.description = undefined
    }
    if (data.resourceType === "PDF" || data.resourceType === "IMAGE") {
        data.body.externalLink = undefined
        data.body.content = undefined

    }
    return data
}).superRefine((data, ctx) => {
    if (!Object.values(data.body).some(value => value !== undefined))
        ctx.addIssue({ code: "custom", message: "At least one field is required", path: ["body"] })


    if (data.resourceType === "PDF" || data.resourceType === "IMAGE") {
        // will update when PUT will be updated
    }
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

        const { name, ...rest } = result.data.body;

        const body = { ...rest, title: name?.toLowerCase(), displayName: name }

        await prisma.$transaction(async (tx) => {
            const resource = await tx.resource.update({
                where: {
                    id, deletedAt: null, userId: session.userId,
                    project: { userId: session.userId, deletedAt: null }
                },
                data: body
            })

            const data = Object.entries(body).filter(([_, value]) => value != null).map(([key]) => key);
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


        })

        return Response.json({ message: "Updated" }, { status: 200 })
    } catch (error) {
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

// Using PUT cause patch has been written already for link and note data (will do this later if found issues)
// This PUT is for File (PDF,IMAGE) Data 
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })
    const { id } = await params

    const body = await req.formData()
    const title = body.get('title')?.slice() as string
    const description = body.get('description') as string
    const file = body.get('file')

    const existingResource = await prisma.resource.findFirst({
        where: { id, userId: session.userId, deletedAt: null },
        include: { file: true }
    })

    if (!existingResource) {
        return Response.json(
            { message: "Resource not found" },
            { status: 404 }
        )
    }
    let resourceData: Prisma.ResourceUpdateInput = {
        title: title.toLowerCase(),
        displayName: title,
        description: description,
    }

    if (file) {
        if (!(file instanceof File) || file.size >= (5 * 1024 * 1024))
            return Response.json({ message: "Invalid file upload" }, { status: 400 })

        const result = await uploadCloudinaryFile(file, session.userId)
        if (result.success == false) return Response.json({ message: result.message }, { status: result.status })
        resourceData.file = {
            update: {
                fileName: file.name,
                fileSize: file.size,
                mimeType: file.type,
                fileURL: result.secure_url,
                publicId: result.public_id
            }
        }
    }

    await prisma.resource.update({
        where: { userId: session.userId, id },
        data: resourceData
    })

    await prisma.file.update({
        where: {
            id: existingResource.file?.id,
            resourceId: id,
            userId: session.userId
        },
        data: { deletedAt: new Date() }
    })
    return new Response(null, { status: 204 })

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