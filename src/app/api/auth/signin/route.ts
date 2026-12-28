import prisma from "@/lib/db";
import bcrypt from "bcryptjs";
import { generateSessionId } from "@/app/utils/generateSessionId"
import { createCookie } from "@/app/utils/cookie"
import { signInSchema } from "@/lib/schema"

const dummyHash = "$2b$10$ZiJkUdIWxVCk/lkz2/RqS./cLXrivNy3h.G4rZRexE.oXYOM9AYfu"
export async function POST(req: Request) {
    try {

        let request: unknown
        try {
            request = await req.json();
        } catch (error) {
            if (error instanceof SyntaxError)
                return Response.json({ message: "Invalid JSON body" }, { status: 400 });
            throw error
        }
        const result = signInSchema.safeParse(request)
        if (!result.success)
            return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

        const { email, password } = result.data
        const isPasswordTooLong = bcrypt.truncates(password)
        if (isPasswordTooLong)
            return Response.json({ message: "Validation failed- choose a shorter password" }, { status: 400 })

        const user = await prisma.user.findUnique({ where: { email: email } });

        const comparePswd = await bcrypt.compare(password, user?.passwordHash || dummyHash)
        if (!comparePswd || !user)
            return Response.json({ message: "Invalid credentials" }, { status: 401 })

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

        return Response.json({ message: "Sign in successfull" }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}