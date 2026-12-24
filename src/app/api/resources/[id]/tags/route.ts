import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";
import z from "zod"

const tagPostSchema = z.object({
    tagName: z.string().trim().toLowerCase().min(1).max(20)
})
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const { id } = await params;
    let request: unknown
    try {
        request = await req.json();
    } catch (error) {
        return Response.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    const result = tagPostSchema.safeParse(request)
    if (!result.success)
        return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

    const tagName = result.data.tagName
    try {
        const tag = await prisma.resourceTag.create({
            data: {
                resource: { connect: { id, userId: session.userId, deletedAt: null, project: { deletedAt: null, userId: session.userId } } },
                tag: {
                    connectOrCreate: {
                        where: {
                            userId_name: { userId: session.userId, name: tagName },
                        },
                        create: {
                            name: tagName,
                            user: { connect: { id: session.userId } }
                        }
                    }
                }

            },
            select: {
                tag: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }
        })

        return Response.json({ message: "Tag added", tag: tag.tag }, { status: 201 })
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            switch (error.code) {
                case "P2002":
                    return Response.json({ message: "Tag association or uniqueness conflict" }, { status: 409 });
                case "P2025":
                    return Response.json({ message: "Resource or required record not found" }, { status: 404 });

                case "P2003":
                    return Response.json({ message: "Related record unavailable" }, { status: 409 });

                case "P2034":
                    return Response.json({ message: "Concurrent operation conflict. Please retry." }, { status: 409 });
            }
        }

        console.error("Tag creation failed", error);

        return Response.json({ message: "An unexpected error occurred" }, { status: 500 });
    }
}
