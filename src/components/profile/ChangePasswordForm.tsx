"use client"

import type { FormEvent } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useMutation } from "@/hooks/useMutation"
import { apiRequest } from "@/lib/apiRequest"

export default function ChangePasswordForm() {
    const router = useRouter()
    const { mutate, isPending } = useMutation()

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        const form = event.currentTarget
        const data = new FormData(form)

        const oldPassword = String(data.get("oldPassword") ?? "")
        const newPassword = String(data.get("newPassword") ?? "")

        if (newPassword !== data.get("confirmPassword")) {
            toast.error("The new passwords don't match.")
            return
        }

        if (oldPassword === newPassword) {
            toast.error("Choose a different password.")
            return
        }

        if (new TextEncoder().encode(newPassword).length > 72) {
            toast.error("Your new password exceeds 72 bytes. Try a shorter one.")
            return
        }

        const result = await mutate(() =>
            apiRequest<{ message: string }>(
                "/api/auth/change-password",
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        oldPassword,
                        newPassword
                    })
                }
            )
        )

        if (!result?.success) return

        form.reset()
        toast.success("Password changed. Sign in again.")
        router.replace("/signin")
    }

    return (
        <form
            method="post"
            onSubmit={handleSubmit}
            className="mt-6 rounded-xl border bg-white p-6 shadow-sm"
        >
            <h2 className="text-lg font-semibold">
                Change password
            </h2>

            <p className="mt-1 text-sm text-gray-600">
                Use 15–64 characters. Saving signs you out on all devices.
            </p>

            <fieldset
                disabled={isPending}
                className="mt-5 grid gap-3"
            >
                <label htmlFor="oldPassword">
                    Current password
                </label>

                <Input
                    id="oldPassword"
                    name="oldPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    minLength={15}
                    maxLength={64}
                />

                <label htmlFor="newPassword">
                    New password
                </label>

                <Input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={15}
                    maxLength={64}
                />

                <label htmlFor="confirmPassword">
                    Confirm new password
                </label>

                <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={15}
                    maxLength={64}
                />

                <Button type="submit" disabled={isPending}>
                    {isPending
                        ? "Changing password..."
                        : "Change password"}
                </Button>
            </fieldset>
        </form>
    )
}