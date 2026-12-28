"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ApiError } from "@/app/utils/ApiError"

export function useMutation() {
    const [isPending, setIsPending] = useState(false)
    const pendingRef = useRef(false)
    const router = useRouter()

    async function mutate<T>(operation: () => Promise<T>) {
        if (pendingRef.current) return

        pendingRef.current = true
        setIsPending(true)

        try {
            const data = await operation()
            return { success: true, data } as const

        } catch (error: unknown) {

            if (error instanceof ApiError) {
                if (error.status === 401) {
                    router.replace("/signin?reason=session_expired")
                    return
                }
                toast.error(error.message)
            } else {
                toast.error("Request failed. Please try again.")
            }

            return { success: false } as const

        } finally {
            pendingRef.current = false
            setIsPending(false)
        }
    }
    return { mutate, isPending }
}