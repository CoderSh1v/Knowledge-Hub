import { cookies } from "next/headers"
import prisma from "@/lib/db"

export async function POST(req: Request) {
    try {
        const cookie = await cookies()
        const sessionId = cookie.get("SessionId")?.value

        if (!sessionId)
            return Response.json({ message: "Logout successfull" }, { status: 200 })

        await prisma.session.deleteMany({
            where: { sessionId }
        })
        cookie.delete("SessionId")
        return Response.json({ message: "Logout successful" }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}