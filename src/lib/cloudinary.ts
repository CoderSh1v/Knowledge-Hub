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
    format: string
}

export async function uploadCloudinaryFile(file: File, userId: string) {

    const buffer = Buffer.from(await file.arrayBuffer())
    try {
        const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
            cloudinary.uploader.upload_stream(
                {
                    folder: "Documents",
                    context: { userId }
                },
                (err, result) => {
                    if (err) reject(err)
                    else resolve(result as CloudinaryUploadResult)
                }
            ).end(buffer)
        })

        return {
            ...result,
            success: true as const
        }
    } catch (error: unknown) {
        console.error("Cloudinary upload failed:", error)

        return {
            message: "File upload failed",
            status: 500,
            success: false as const
        }
    }
}

export async function deleteCloudinaryFile(publicId: string) {
    try {
        const result = await cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
            invalidate: true,
        });

        if (result.result !== "ok" && result.result !== "not found")
            throw new Error()


        return { ...result, success: true as const }
    }
    catch (error) {
        console.error("Cloudinary deletion failed:", error)

        return {
            message: "File deletion failed",
            success: false as const
        }
    }
}