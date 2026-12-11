import { v2 as cloudinary } from "cloudinary"


cloudinary.config({
    secure: true,
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
})

interface CloudinaryUploadResult {
    public_id: string,
    created_at: string,
    bytes: number,
    secure_url: string,
}

export async function uploadCloudinaryFile(file: File) {
    // if (!file || !(file instanceof File) || file.size >= (5 * 1024 * 1024))
    //     return Response.json({ message: "Invalid file upload" }, { status: 400 })

    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
        cloudinary.uploader.upload_stream(
            { folder: "Documents" },
            (err, result) => {
                if (err) reject(err)
                else resolve(result as CloudinaryUploadResult)
            }
        ).end(buffer)
    })
    return result
}

export async function deleteCloudinaryFile(publicId: string) {
    const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: "image",
        invalidate: true,
    });

    if (result.result !== "ok" && result.result !== "not found") {
        throw new Error("Cloudinary deletion failed");
    }

    return result;
}

