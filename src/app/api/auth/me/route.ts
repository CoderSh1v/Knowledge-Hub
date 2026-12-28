import prisma from "@/lib/db"
import verifySession from "@/lib/verifySession"

export async function GET() {
    try {
        const session = await verifySession()
        if (!session.success)
            return Response.json({ message: session.message }, { status: session.status })

        const userDetails = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                createdAt: true,
                email: true,
                name: true,
                _count: { select: { sessions: { where: { expiresIn: { gt: new Date() } } } } }
            }
        })
        if (!userDetails)
            return Response.json({ message: "User details not found" }, { status: 404 })

        return Response.json({ userDetails }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}