import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })
    const { id } = await params;

    const { tagName } = await req.json()
    let tag = await prisma.tag.findUnique({ where: { userId_name: { userId: session.userId, name: tagName.trim().toLowerCase() } } })

    if (tag) {
        const resourceTag = await prisma.resourceTag.upsert({
            where: { resourceId_tagId: { resourceId: id, tagId: tag.id } },
            update: {},
            create: {
                resource: { connect: { id } },
                tag: { connect: { id: tag.id } }
            }
        })
        if (!resourceTag) return Response.json({ message: "Problem in creating resourcetag " }, { status: 400 })
    }
    else {
        tag = await prisma.tag.create({
            data: {
                user: { connect: { id: session.userId } },
                name: tagName.trim().toLowerCase(),
                resourceTags: {
                    create: { resourceId: id }
                }
            }
        })
    }
    return Response.json({ message: "Tag Created", tag }, { status: 201 })
}

