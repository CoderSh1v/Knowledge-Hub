"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, CalendarDays, Mail, Monitor, User } from "lucide-react"
import Navbar from "@/components/navbar"
import { Button } from "@/components/ui/button"
import { apiRequest } from "@/lib/apiRequest"
import { ApiError } from "@/app/utils/ApiError"
import ChangePasswordForm from "@/components/profile/ChangePasswordForm"

type UserDetails = {
    name: string
    email: string
    createdAt: string
    _count: { sessions: number }
}

export default function Profile() {
    const router = useRouter()

    const [user, setUser] = useState<UserDetails | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [retry, setRetry] = useState(0)

    useEffect(() => {
        const controller = new AbortController()

        async function getProfile() {
            try {
                const data = await apiRequest<{ userDetails: UserDetails }>
                    ("/api/auth/me", {
                        signal: controller.signal,
                        cache: "no-store"
                    })

                if (!controller.signal.aborted) {
                    setUser(data.userDetails)
                }
            } catch (error) {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) {
                    router.replace("/signin?reason=session_expired")
                    return
                }
                setError("Unable to load your profile. Please try again.")
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            }
        }
        getProfile()
        return () => controller.abort()
    }, [router, retry])

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="flex justify-center py-20 text-gray-500">Loading profile...</div>
            </>
        )
    }

    if (error || !user) {
        return (
            <>
                <Navbar />
                <div className="flex flex-col items-center gap-4 py-20">
                    <p className="text-sm text-red-500">
                        {error ?? "Profile unavailable"}
                    </p>

                    <Button variant="outline" onClick={() => {
                        setError(null)
                        setLoading(true)
                        setRetry(prev => prev + 1)
                    }}>Retry</Button>
                </div >
            </>
        )
    }

    const initials = user.name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join("").toUpperCase()

    const joinedDate = new Date(user.createdAt).toLocaleDateString("en-IN", {
        day: "numeric", month: "long", year: "numeric"
    })

    const details = [
        { label: "Full name", value: user.name, icon: User },
        { label: "Email address", value: user.email, icon: Mail },
        { label: "Member since", value: joinedDate, icon: CalendarDays },
        { label: "Active sessions", value: user._count.sessions, icon: Monitor }
    ]

    return (
        <>
            <Navbar />

            <main className="min-h-screen bg-gray-50 px-5 py-10">
                <div className="mx-auto max-w-2xl">

                    <Link href="/dashboard"
                        className="mb-8 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900">
                        <ArrowLeft className="size-4" />Back to dashboard
                    </Link>

                    <h1 className="text-3xl font-bold tracking-tight text-gray-900"> My Profile</h1>
                    <p className="mt-2 text-sm text-gray-500">Your account information and session details</p>

                    <div className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="flex items-center gap-5 border-b border-gray-100 p-6 sm:p-8">

                            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gray-900 text-xl font-semibold text-white">
                                {initials}
                            </div>

                            <div className="min-w-0">
                                <h2 className="truncate text-xl font-semibold text-gray-900">{user.name}</h2>
                                <p className="mt-1 truncate text-sm text-gray-500">{user.email}</p>
                            </div>
                        </div>

                        <div className="px-6 py-2 sm:px-8">
                            {details.map(({ label, value, icon: Icon }) => (
                                <div key={label} className="flex items-center gap-4 border-b border-gray-100 py-5 last:border-0">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gray-100" >
                                        <Icon className="size-4 text-gray-600" aria-hidden="true" />
                                    </div>

                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-gray-500">{label}</p>
                                        <p className="mt-1 break-all text-sm font-medium text-gray-900">{value}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <ChangePasswordForm />
                </div >
            </main >
        </>
    )
}