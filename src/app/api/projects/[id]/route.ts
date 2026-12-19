import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })


    const project = await prisma.project.findUnique({
        where: { id: id, userId: session.userId }
    })
    const fullResource = await prisma.resource.findMany({
        where: { userId: session.userId, projectId: id },
        include: { resourceTags: { include: { tag: true } }, file: true }
    })
    const resources = fullResource.map((resource) => ({
        ...resource,
        resourceTags: resource.resourceTags?.map((rt) => rt.tag)
    }))

    return Response.json({ project, resources }, { status: 200 })

}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const project = await prisma.project.update({
        where: { id: id },
        data: { deletedAt: new Date() }
    })

    await prisma.activityLog.create({
        data: {
            actionType: "PROJECT_UPDATED",
            user: { connect: { id: session.userId } },
            project: { connect: { id: project.id } },
            metadata: { message: "Project moved to trash" }
        }
    })
    return Response.json({ message: "Project moved to trash" }, { status: 202 })

}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {

    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const { id } = await params;
    const body = await req.json()

    const project = await prisma.project.update({
        where: { id: id },
        data: body
    })
    if (body.status) {
        await prisma.activityLog.create({
            data: {
                actionType: "PROJECT_UPDATED",
                user: { connect: { id: session.userId } },
                project: { connect: { id: project.id } },
                metadata: { message: `Changed status to ${body.status}` }
            }
        })
    }
    if (body.name) {
        await prisma.activityLog.create({
            data: {
                actionType: "PROJECT_UPDATED",
                user: { connect: { id: session.userId } },
                project: { connect: { id: project.id } },
                metadata: { message: `Changed name and description to ${body}` }
            }
        })
    }
    return Response.json({ message: "Project Updated" }, { status: 200 })

}