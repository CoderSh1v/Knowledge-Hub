import prisma from "@/lib/db";
import bcrypt from "bcryptjs";
import { generateSessionId } from "@/app/utils/generateSessionId"
import { createCookie } from "@/app/utils/cookie"

export async function POST(req: Request) {
    const { email, password } = await req.json()
    const user = await prisma.user.findUnique({ where: { email: email } });
    if (!user)
        return Response.json({ message: "Invalid Email" }, { status: 401 })

    const comparePswd = await bcrypt.compare(password, user.passwordHash)
    if (!comparePswd)
        return Response.json({ message: "Incorrect Password" }, { status: 401 })

    const sessionId = generateSessionId()

    const expiresAt = new Date(Date.now() + 60 * 60 * 24 * 7 * 1000)

    await prisma.session.create({
        data: {
            sessionId,
            expiresIn: expiresAt,
            userId: user.id
        }
    })
    await createCookie(sessionId, expiresAt)

    return Response.json({ message: "Sign In Successfull" }, { status: 200 })
}