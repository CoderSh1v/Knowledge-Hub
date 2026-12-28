import { useMutation } from "@/hooks/useMutation"
import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, } from "@/components/ui/dialog"
import { useRouter } from "next/navigation"
import { ReactNode, useState } from "react"
import { toast } from "sonner"
import { apiRequest } from "@/lib/apiRequest"
const DeleteResourceButton = ({ id, children, projectId, onDelete }: { id: string, projectId: string, children?: ReactNode, onDelete?: () => Promise<void> }) => {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const { mutate, isPending } = useMutation()

    const deleteResource = async () => {
        const result = await mutate(() =>
            apiRequest<{ message: string }>(`/api/resources/${id}`, {
                method: "DELETE"
            })
        )

        if (!result?.success) return

        setOpen(false)
        toast.success("Resource moved to trash")

        if (onDelete) {
            await onDelete()
        } else {
            router.replace(`/projects/${projectId}`)
        }
    }
    return (
        <Dialog open={open} onOpenChange={(value) => { if (!isPending) setOpen(value) }}>
            <DialogTrigger asChild>
                {children ?? <Button variant="destructive" size="lg" className="flex items-center gap-2 ml-auto">  Delete</Button>}
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader className="space-y-3">
                    <DialogTitle className="text-xl">Move resource to trash?</DialogTitle>
                    <DialogDescription className="text-base leading-relaxed">
                        This resource will be moved to the trash and will be deleted automatically after 30 days
                    </DialogDescription>
                </DialogHeader>

                <DialogFooter className="mt-6 gap-2 sm:justify-end">
                    <DialogClose asChild>
                        <Button variant="outline" disabled={isPending}>Close</Button>
                    </DialogClose>

                    <Button variant="destructive" disabled={isPending} onClick={deleteResource}>
                        {isPending ? "Deleting..." : "Move to Trash"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
export default DeleteResourceButton