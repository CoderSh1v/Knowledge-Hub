export const mimeTypes: Record<string, string | undefined> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf"
}

export function verifyMimeType(resourceType: "PDF" | "IMAGE", mimeType: string | undefined) {
    if (!mimeType || !Object.values(mimeTypes).includes(mimeType)) {
        return {
            success: false,
            message: "Unsupported file format",
            status: 415
        } as const
    }

    const isValidType =
        (resourceType === "PDF" && mimeType === "application/pdf") ||
        (resourceType === "IMAGE" && mimeType.startsWith("image/"));

    if (!isValidType) {
        return {
            success: false,
            message: "File format does not match requested type",
            status: 400
        } as const
    }

    return {
        success: true,
        message: "Valid file type",
        status: 200,
        mimeType
    } as const
}