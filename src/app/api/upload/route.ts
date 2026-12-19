import { deleteCloudinaryFile, uploadCloudinaryFile } from "@/lib/cloudinary"
import verifySession from "@/lib/verifySession";
import prisma from "@/lib/db";
import z from "zod"
import { mimeTypes, verifyMimeType } from "@/app/utils/verifyMimeType";

const bodySchema = z.object({
    title: z.string().trim().min(1),
    type: z.enum(["PDF", "IMAGE"])
});

const uploadSchema = z.object({
    file: z.instanceof(File)
        .refine(file => file.size > 0, "File is empty")
        .refine(file => file.size <= 5 * 1024 * 1024, "File size cannot exceed 5MB"),

    body: z.string().transform((value, ctx) => {
        try {
            return JSON.parse(value);
        } catch {
            ctx.addIssue({
                code: "custom",
                message: "Invalid JSON"
            });

            return z.NEVER;
        }
    }).pipe(bodySchema)
});


export async function POST(req: Request) {
    const session = await verifySession();
    if (!session.success)
        return Response.json({ message: session.message }, { status: session.status })

    const requestData = await req.formData();

    const validatedBody = uploadSchema.safeParse({
        file: requestData.get("file"),
        body: requestData.get("body")
    });

    if (!validatedBody.success) {
        return Response.json(
            { message: "Validation failed", errors: validatedBody.error.issues }, { status: 400 }
        );
    }

    const { file, body } = validatedBody.data;

    const result = await uploadCloudinaryFile(file, session.userId)
    if (result.success === false) {
        return Response.json({ message: result.message }, { status: result.status })
    }
    const validation = verifyMimeType(body.type, mimeTypes[result.format.toLowerCase()]);

    if (!validation.success) {
        try {
            await deleteCloudinaryFile(result.public_id)
        } catch (error) {
            console.error({ message: "Cloudinary deletion failed", error })
        }

        return Response.json({ message: validation.message }, { status: validation.status })
    }

    try {
        const output = await prisma.file.create({
            data: {
                fileName: body.title,
                fileSize: result.bytes,
                mimeType: validation.mimeType,
                fileURL: result.secure_url,
                publicId: result.public_id,
                user: { connect: { id: session.userId } },
            }
        })

        return Response.json({ message: "File uploaded", fileId: output.id }, { status: 201 })
    } catch (error: unknown) {
        console.error(error)
        try {
            await deleteCloudinaryFile(result.public_id)
        } catch (error) {
            console.error({ message: "Cloudinary deletion failed", error })
        }
        return Response.json({ message: "Unexpected error occured" }, { status: 500 })
    }
}


