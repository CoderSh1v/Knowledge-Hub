import verifySession from "@/lib/verifySession";
import prisma from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string, tagId: string }> }) {
    const { id, tagId } = await params;
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })


    try {
        await prisma.resourceTag.delete({
            where: {
                resourceId_tagId: { resourceId: id, tagId },
                resource: {
                    userId: session.userId, deletedAt: null,
                    project: { userId: session.userId, deletedAt: null }
                },
                tag: {
                    userId: session.userId
                }
            }
        })

        return Response.json({ message: "Tag deleted from resource" }, { status: 200 })

    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === "P2025")
                return Response.json({ message: "Tag not Found" }, { status: 404 })
            if (error.code === "P2034")
                return Response.json({ message: "Concurrent operation conflict. Please retry." }, { status: 409 });

        }
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })

    }
}