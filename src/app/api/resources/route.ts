import getCurrentUser from "@/lib/getUserId";
import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/db";
import { z } from "zod"

const createResourceSchema = z.object({
   formData: z.object({
      title: z.string().trim().min(1).max(20),
      resourceType: z.enum(['NOTE', 'PDF', 'IMAGE', 'LINK']),
      description: z.string().trim().max(200).optional(),
      url: z.url().trim().optional(),
      tags: z.array(z.string().trim().toLowerCase().min(1).max(10)).default([]).transform(tags => [...new Set(tags)]),
   }),
   projectId: z.string().trim().min(1),
   fileId: z.string().trim().min(1).optional()
}).superRefine((data, ctx) => {
   if (data.formData.resourceType === "LINK") {
      if (!data.formData.url) {
         ctx.addIssue({
            code: "custom",
            path: ["formData", "url"],
            message: "URL is required"
         })
      }
   }
   if (data.formData.resourceType === "PDF" || data.formData.resourceType === "IMAGE") {
      if (!data.fileId) {
         ctx.addIssue({
            code: "custom",
            path: ["file"],
            message: "File is required"
         })
         return
      }

   }
}).transform((data) => {
   if (data.formData.resourceType === "NOTE") {
      data.formData.url = undefined
      data.fileId = undefined
      data.formData.description = undefined
   }
   if (data.formData.resourceType === "LINK") {
      data.fileId = undefined
   }
   if (data.formData.resourceType === "PDF" || data.formData.resourceType === "IMAGE") {
      data.formData.url = undefined

   }
   return data
})



export async function POST(req: Request) {
   const userId = await getCurrentUser();
   if (!userId) return Response.json({ success: false, message: "UserId not found" }, { status: 401 })

   const request = await req.json()
   try {
      const result = createResourceSchema.safeParse(request)
      if (!result.success) {
         return Response.json({ message: result.error.issues }, { status: 400 })
      }

      const validatedData = result.data
      const authorized = await prisma.project.findUnique({
         where: { id: validatedData.projectId, userId: userId }
      })
      if (!authorized) {
         return Response.json({ message: "Unauthorized" }, { status: 403 })
      }
      if (authorized.deletedAt) {
         return Response.json({ message: "Project is in trash" }, { status: 410 })
      }

      const formData = validatedData.formData;
      let resourceData: Prisma.ResourceCreateInput = {
         title: formData.title.toLowerCase(),
         displayName: formData.title,
         type: formData.resourceType,
         description: formData.description,
         externalLink: formData.url,
         resourceTags: {
            create: formData.tags.map((tag: string) => {
               return {
                  tag: {
                     connectOrCreate: {
                        where: { userId_name: { userId, name: tag } },
                        create: { name: tag, user: { connect: { id: userId } } }
                     }
                  }
               }
            })
         },
         user: { connect: { id: userId } },
         project: { connect: { id: validatedData.projectId } }
      }




      try {
         const resource = await prisma.$transaction(async (tx) => {
            const resource = await tx.resource.create({
               data: resourceData
            })

            if (validatedData.fileId) {
               await tx.file.update({
                  where: {
                     id: validatedData.fileId,
                     userId: userId,
                     status: "PENDING",
                     AND: [
                        { resourceId: null },
                        { deletedAt: null }
                     ]
                  },
                  data: {
                     status: "ATTACHED",
                     resource: {
                        connect: {
                           id: resource.id
                        }
                     }
                  }
               })
            }

            return resource
         })

         return Response.json(
            { message: 'resource created', resourceId: resource.id }, { status: 201 }
         )

      } catch (error) {

         console.error("Resource creation failed", error)
         if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return Response.json({
               message: "Title already exists on the resource type"
            }, { status: 409 })
         }
         return Response.json(
            { message: "An unexpected error occured" }, { status: 500 }
         );
      }

   } catch (err: unknown) {
      console.error(err)
      return Response.json(
         { message: "An unexpected error occured" }, { status: 500 }
      );

   }
}
