import { uploadCloudinaryFile } from "@/lib/cloudinary"


export async function POST(req: Request) {

    const file = (await req.formData()).get("file");

    if (!file || !(file instanceof File) || file.size >= (5 * 1024 * 1024))
        return Response.json({ message: "Invalid file upload" }, { status: 400 })
    
    const result = await uploadCloudinaryFile(file)
    if(!result){
        return Response.json({ message: "Cloudinary Issue Wait" }, { status: 400 })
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