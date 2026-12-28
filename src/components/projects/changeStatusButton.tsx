import { toast } from "sonner"
import { Button } from "../ui/button"
import { apiRequest } from "@/lib/apiRequest"
import { useMutation } from "@/hooks/useMutation"

type Props = {
    id: string
    status: "ACTIVE" | "ARCHIVED"
    onSuccess: () => Promise<void>
}

const ChangeStatusButton = ({ id, status, onSuccess }: Props) => {
    const { mutate, isPending } = useMutation()

    async function changeStatus() {
        const nextStatus = status === "ACTIVE" ? "ARCHIVED" : "ACTIVE"

        const result = await mutate(() =>
            apiRequest<{ message: string }>
                (`/api/projects/${id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status: nextStatus })
                }
                )
        )

        if (!result?.success) return
        toast.success("Project status updated")
        await onSuccess()
    }

    return (
        <Button variant="outline" size="lg" disabled={isPending} onClick={changeStatus}>
            {isPending ? "Updating..." : "Change Status"}
        </Button>
    )
}

export default ChangeStatusButton
