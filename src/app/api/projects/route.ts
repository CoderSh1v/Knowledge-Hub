import prisma from "@/lib/db";
import verifySession from "@/lib/verifySession";

export async function POST(req: Request) {
    try {
        const session = await verifySession();
        if (!session.success)
            return Response.json({ message: session.message }, { status: session.status })
        const { title, description } = await req.json()

        const projectID = await prisma.project.create({
            data: {
                name: title,
                description: description,
                user: { connect: { id: session.userId } }
            }
        })

        await prisma.activityLog.create({
            data: {
                actionType: "PROJECT_CREATED",
                user: { connect: { id: session.userId } },
                project: { connect: { id: projectID.id } }
            }
        })

        return Response.json({ project: { id: projectID.id, name: projectID.name } }, { status: 201 })
    } catch (error: any) {
        if (error.code === "P2002") {
            return Response.json({ message: "Project Name already exists" }, { status: 409 });
        }
        return Response.json({ message: "Internal Server Error" }, { status: 500 })
    }
}
export async function GET(req: Request) {
    try {
        const session = await verifySession();
        if (!session.success)
            return Response.json({ message: session.message }, { status: session.status })
        const projects = await prisma.project.findMany({
            where: { userId: session.userId }
        })
        if (projects.length === 0) {
            return Response.json({ message: "There are no projects" }, { status: 404 })
        }
        return Response.json({ success: true, projects }, { status: 200 })
    }
    catch (error: any) {
        return Response.json({ message: error.message }, { status: 404 })
    }

}