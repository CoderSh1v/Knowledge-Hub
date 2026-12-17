import { uploadCloudinaryFile } from "@/lib/cloudinary"
import getCurrentUser from "@/lib/getUserId";

export async function POST(req: Request) {
    const userId = await getCurrentUser();
    if (!userId) return Response.json({ success: false, message: "UserId not found" }, { status: 401 })

    const file = (await req.formData()).get("file");

    if (!file || !(file instanceof File) || file.size > (5 * 1024 * 1024))
        return Response.json({ message: "Invalid file upload" }, { status: 400 })

    const result = await uploadCloudinaryFile(file)
    if (result.success === false) {
        return Response.json({ message: result.message }, { status: result.status })
    }

    const fileDetails = {
        fileName: file.name,
        fileURL: result.secure_url,
        mimeType: file.type,
        fileSize: result.bytes,
        publicId: result.public_id
    }

    return Response.json({ fileDetails }, { status: 201 })

}