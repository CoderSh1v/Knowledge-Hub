"use client"

import Link from "next/link"
import { ChevronDown, LogOut, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useMutation } from "@/hooks/useMutation"
import { apiRequest } from "@/lib/apiRequest"

export default function Navbar() {
    const { mutate, isPending } = useMutation()

    async function handleLogout() {
        const result = await mutate(() =>
            apiRequest<{ message: string }>("/api/auth/logout", {
                method: "POST"
            })
        )
        if (result?.success)
            window.location.replace("/signin")
    }

    return (
        <nav className="flex items-center justify-between border-b px-6 py-4">
            <Link href="/dashboard" className="text-lg font-bold">
                Knowledge Hub
            </Link>

            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" disabled={isPending}>
                        {isPending ? "Signing out..." : "Account"}
                        <ChevronDown aria-hidden="true" />
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="min-w-32">
                    <DropdownMenuItem asChild>
                        <Link href="/profile" className="flex items-center gap-2">
                            <User className="size-3" aria-hidden="true" /> Profile
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" disabled={isPending}
                        onSelect={() => void handleLogout()}>
                        <LogOut aria-hidden="true" />Sign out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </nav >
    )
}