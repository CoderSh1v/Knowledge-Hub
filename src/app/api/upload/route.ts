import { deleteCloudinaryFile, uploadCloudinaryFile } from "@/lib/cloudinary"
import getCurrentUser from "@/lib/getUserId";
import prisma from "@/lib/db";
import z from "zod"

const mimeTypes: Record<string, string | undefined> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf"
}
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
    const userId = await getCurrentUser();
    if (!userId) return Response.json({ success: false, message: "UserId not found" }, { status: 401 })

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

    const result = await uploadCloudinaryFile(file)
    if (result.success === false) {
        return Response.json({ message: result.message }, { status: result.status })
    }
    const mimeType = mimeTypes[result.format.toLowerCase()];

    if (!mimeType) {
        return Response.json({ message: "Unsupported file format" }, { status: 415 })
    }

    const isValidType = (body.type === "PDF" && mimeType === "application/pdf") || (body.type === "IMAGE" && mimeType.startsWith("image/"));


    if (!isValidType) {
        return Response.json({
            message: "File format does not match requested type"
        }, { status: 400 })
    }

    try {
        const output = await prisma.file.create({
            data: {
                fileName: body.title,
                fileSize: result.bytes,
                mimeType,
                fileURL: result.secure_url,
                publicId: result.public_id,
                user: { connect: { id: userId } },
            }
        })

        return Response.json({ message: "File uploaded", fileId: output.id }, { status: 201 })
    } catch (error: unknown) {
        console.error(error)
        await deleteCloudinaryFile(result.public_id)
        return Response.json({ message: "Unexpected error occured" }, { status: 500 })
    }
}