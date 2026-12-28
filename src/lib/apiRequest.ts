import { ApiError } from "@/app/utils/ApiError"

export async function apiRequest<T>(
    url: string,
    options?: RequestInit
): Promise<T> {

    const response = await fetch(url, options)
    if (response.status === 204)
        return undefined as T

    const data = await response.json().catch(() => null)

    if (!response.ok) {
        throw new ApiError(
            data?.message || "Something went wrong",
            response.status
        )
    }

    if (data === null)
        throw new ApiError("Invalid server response", 502)


    return data
}