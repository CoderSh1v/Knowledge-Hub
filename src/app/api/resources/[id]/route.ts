import prisma from "@/lib/db";
import getCurrentUser from "@/lib/getUserId";
import { uploadCloudinaryFile } from "@/lib/cloudinary"
import { Prisma } from "@/generated/prisma/client";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const userId = await getCurrentUser();
    if (!userId) {
        return Response.json({
            success: false,
            message: "User Id not Found"
        }, { status: 404 })
    }
    const fullResource = await prisma.resource.findFirst({
        where: {
            id: id,
            userId: userId
        },
        include: {
            resourceTags: {
                include: {
                    tag: true
                }
            },
            file: true
        }
    })
    const resource = {
        ...fullResource,
        resourceTags: fullResource?.resourceTags?.map(rt => rt.tag) ?? []
    }
    return Response.json({ resource }, { status: 200 })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const userId = await getCurrentUser();
    if (!userId) return Response.json({ message: "User Id not Found" }, { status: 404 })

    const { body } = await req.json()

    await prisma.resource.update({
        where: { id },
        data: body
    })

    return Response.json({ message: "Updated" }, { status: 200 })
}

// Using PUT cause patch has been written already for link and note data (will do this later if found issues)
// This PUT is for File (PDF,IMAGE) Data 
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const userId = await getCurrentUser()
    if (!userId) return Response.json({ message: "User Id not Found" }, { status: 404 })

    const body = await req.formData()
    const title = body.get('title')?.slice() as string
    const description = body.get('description') as string
    const file = body.get('file')
    const fileType = body.get('type')

    const existingResource = await prisma.resource.findFirst({
        where: { id, userId, deletedAt: null },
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

        const result = await uploadCloudinaryFile(file, userId)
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
        where: { userId, id },
        data: resourceData
    })

    await prisma.file.update({
        where: {
            id: existingResource.file?.id,
            resourceId: id
        },
        data: { deletedAt: new Date() }
    })
    return new Response(null, { status: 204 })

}
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const userId = await getCurrentUser();
    if (!userId) {
        return Response.json({
            success: false,
            message: "User Id not Found"
        }, { status: 404 })
    }
    await prisma.resource.update({
        where: { id: id },
        data: { deletedAt: new Date() }
    })
    await prisma.activityLog.create({
        data: {
            actionType: "RESOURCE_DELETED",
            user: { connect: { id: userId } },
            resource: { connect: { id: id } },
            metadata: { message: "Resource moved to trash" }
        }
    })
    return Response.json({ message: "Resource Soft Deleted" }, { status: 200 })
}