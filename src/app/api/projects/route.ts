import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";
import { newProjectSchema } from "@/lib/schema";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/client";

export async function POST(req: Request) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })
    try {
        let request: unknown
        try {
            request = await req.json();
        } catch (error) {
            if (error instanceof SyntaxError)
                return Response.json({ message: "Invalid JSON body" }, { status: 400 });
            throw error;
        }
        const result = newProjectSchema.safeParse(request)
        if (!result.success)
            return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

        const { title, description } = result.data

        const project = await prisma.$transaction(async (tx) => {
            const project = await tx.project.create({
                data: {
                    name: title,
                    description: description,
                    user: { connect: { id: session.userId } }
                }
            })

            await tx.activityLog.create({
                data: {
                    actionType: "PROJECT_CREATED",
                    user: { connect: { id: session.userId } },
                    project: { connect: { id: project.id } }
                }
            })
            return project
        })
        return Response.json({ project: { id: project.id, name: project.name } }, { status: 201 })
    } catch (error: unknown) {
        if (error instanceof PrismaClientKnownRequestError && error.code === "P2002") {
            return Response.json({ message: "Project Name already exists" }, { status: 409 });
        }
        console.error(error)
        return Response.json({ message: "Internal Server Error" }, { status: 500 })
    }
}

export async function GET(req: Request) {
    try {
        const session = await verifySession();
        if (!session.success)
            return Response.json({ message: session.message }, { status: session.status })

        const projects = await prisma.project.findMany({
            where: { userId: session.userId, deletedAt: null },
            select: {
                id: true,
                name: true,
                description: true,
                status: true
            },
            orderBy: {
                createdAt: "desc"
            }
        })

        return Response.json({ projects }, { status: 200 })
    }
    catch (error: unknown) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }

}