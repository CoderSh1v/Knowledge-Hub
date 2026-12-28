import prisma from "@/lib/db"
import bcrypt from "bcryptjs"
import verifySession from "@/lib/verifySession"
import { cookies } from "next/headers"
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/client"
import { changePasswordSchema } from "@/lib/schema"


export async function PATCH(req: Request) {
    try {
        const session = await verifySession();
        if (!session.success)
            return Response.json({ message: session.message }, { status: session.status })
        let request: unknown
        try {
            request = await req.json();
        } catch (error) {
            if (error instanceof SyntaxError)
                return Response.json({ message: "Invalid JSON body" }, { status: 400 });
            throw error
        }
        const result = changePasswordSchema.safeParse(request)
        if (!result.success)
            return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

        const { oldPassword, newPassword } = result.data

        const isOldPswdTooLong = bcrypt.truncates(oldPassword)
        if (isOldPswdTooLong)
            return Response.json({ message: "Invalid password" }, { status: 400 })

        const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { passwordHash: true, id: true } })
        if (!user)
            return Response.json({ message: "Invalid password" }, { status: 400 })
        const comparePswd = await bcrypt.compare(oldPassword, user.passwordHash)
        if (!comparePswd)
            return Response.json({ message: "Invalid password" }, { status: 400 })

        if (oldPassword === newPassword)
            return Response.json({ message: "Same password cannot be used" }, { status: 400 })
        const isNewPswdTooLong = bcrypt.truncates(newPassword)
        if (isNewPswdTooLong)
            return Response.json({ message: "Validation failed- choose a shorter password" }, { status: 400 })

        const passwordHash = await bcrypt.hash(newPassword, 10)

        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: user.id },
                data: { passwordHash }
            })
            await tx.session.deleteMany({
                where: { userId: session.userId }
            })
        })
        const cookie = await cookies()
        cookie.delete("SessionId")
        return Response.json({ message: "Password changed" }, { status: 200 })
    } catch (error) {
        if (error instanceof PrismaClientKnownRequestError) {
            if (error.code === "P2025")
                return Response.json({ message: "Required record no longer exists" }, { status: 404 })
            if (error.code === "P2034")
                return Response.json({ message: "Password update failed" }, { status: 409 })
        }
        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}
