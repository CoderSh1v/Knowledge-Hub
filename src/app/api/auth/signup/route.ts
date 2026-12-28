import prisma from "@/lib/db"
import bcrypt from "bcryptjs"
import { signUpSchema } from "@/lib/schema"
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/client";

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
        const result = signUpSchema.safeParse(request)
        if (!result.success)
            return Response.json({ message: "Validation failed", errors: result.error.issues }, { status: 400 })

        const { name, email, password } = result.data

        const isPasswordTooLong = bcrypt.truncates(password)
        if (isPasswordTooLong)
            return Response.json({ message: "Validation failed- choose a shorter password" }, { status: 400 })


        const hashedPassword = await bcrypt.hash(password, 10)
        await prisma.user.create({
            data: {
                name: name,
                email: email,
                passwordHash: hashedPassword
            }
        })
        return Response.json({ message: "User Created" }, { status: 201 })
    } catch (error) {
        if (error instanceof PrismaClientKnownRequestError) {
            switch (error.code) {
                case "P2002":
                    return Response.json({ message: "User already exists" }, { status: 409 })
            }
        }

        console.error(error)
        return Response.json({ message: "Internal server error" }, { status: 500 })
    }
}