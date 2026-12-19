import 'server-only'
import prisma from "@/lib/db";
import { cookies } from "next/headers";

export default async function verifySession() {

    const unauthorized = { success: false, message: "Unauthorized", status: 401 } as const
    const cookie = (await cookies())
    const sessionId = cookie.get("SessionId")?.value

    if (!sessionId) return unauthorized

    try {
        const session = await prisma.session.findUnique({
            where: { sessionId },
            select: { userId: true, expiresIn: true }
        })

        if (!session) {
            cookie.delete("SessionId");
            return unauthorized
        }

        if (session.expiresIn <= new Date()) {
            try {
                cookie.delete("SessionId");
                await prisma.session.deleteMany({ where: { sessionId } })
            } catch (err) {
                console.error("Failed to delete expired session", err)
            }
            return unauthorized
        }
        return { success: true, userId: session.userId } as const
    } catch (err) {
        console.error({ message: "Problem in session finding or deletion", err })
        return {
            success: false, message: "Internal server error", status: 500
        } as const;
    }

}
