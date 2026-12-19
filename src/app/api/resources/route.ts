import verifySession from "@/lib/verifySession"
import { Prisma } from "@/generated/prisma/client"
import prisma from "@/lib/db"
import { z } from "zod"
import { verifyMimeType } from "@/app/utils/verifyMimeType"
import { ApiError } from "@/app/utils/ApiError"

const createResourceSchema = z.object({
   formData: z.object({
      title: z.string().trim().min(1).max(20),
      resourceType: z.enum(['NOTE', 'PDF', 'IMAGE', 'LINK']),
      description: z.string().trim().max(200).optional(),
      url: z.url().trim().optional(),
      tags: z.array(z.string().trim().toLowerCase().min(1).max(20)).default([]).transform(tags => [...new Set(tags)]),
   }),
   projectId: z.string().trim().min(1),
   fileId: z.string().trim().optional()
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
   try {
      const session = await verifySession();
      if (!session.success)
         return Response.json({ message: session.message }, { status: session.status })

      let request: unknown;

      try {
         request = await req.json();
      } catch {
         throw new ApiError("Invalid JSON body", 400);
      }

      const result = createResourceSchema.safeParse(request);

      if (!result.success) {
         return Response.json({
            success: false,
            message: "Validation failed",
            errors: result.error.issues
         }, { status: 400 });
      }

      const validatedData = result.data;
      const formData = validatedData.formData;

      const resourceData: Prisma.ResourceCreateInput = {
         title: formData.title.toLowerCase(),
         displayName: formData.title,
         type: formData.resourceType,
         description: formData.description,
         externalLink: formData.url,

         resourceTags: {
            create: formData.tags.map(tag => ({
               tag: {
                  connectOrCreate: {
                     where: { userId_name: { userId: session.userId, name: tag } },
                     create: {
                        name: tag,
                        user: { connect: { id: session.userId } }
                     }
                  }
               }
            }))
         },
         user: { connect: { id: session.userId } },
         project: { connect: { id: validatedData.projectId } }
      };

      const resource = await prisma.$transaction(async (tx) => {

         const project = await tx.project.findUnique({
            where: {
               id: validatedData.projectId,
               userId: session.userId
            }
         });

         if (!project) {
            throw new ApiError("Project not found", 404);
         }

         if (project.deletedAt) {
            throw new ApiError("Project is in trash", 410);
         }

         // Create resource
         const resource = await tx.resource.create({ data: resourceData });

         if (validatedData.fileId) {
            const resourceType = formData.resourceType;

            if (resourceType !== "PDF" && resourceType !== "IMAGE")
               throw new ApiError("Invalid resource type", 400)

            const file = await tx.file.update({
               where: {
                  id: validatedData.fileId,
                  userId: session.userId,
                  status: "PENDING",
                  AND: [{ resourceId: null }, { deletedAt: null }]
               },
               data: {
                  status: "ATTACHED",
                  resource: { connect: { id: resource.id } }
               }
            });

            const validation = verifyMimeType(resourceType, file.mimeType)
            if (!validation.success)
               throw new ApiError(validation.message, validation.status);
         }

         return resource;
      });

      return Response.json({ success: true, message: "Resource created", resourceId: resource.id }, { status: 201 });

   } catch (error: unknown) {

      // Expected application errors
      if (error instanceof ApiError) {
         return Response.json({
            success: false,
            message: error.message
         }, { status: error.status });
      }

      // Known Prisma errors
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
         switch (error.code) {
            case "P2002":
               return Response.json({
                  success: false,
                  message: "Resource or related record already exists"
               }, { status: 409 });

            case "P2025":
               return Response.json({
                  success: false,
                  message: "File or required related record is unavailable"
               }, { status: 409 });

            case "P2003":
               return Response.json({
                  success: false,
                  message: "A required related record is unavailable"
               }, { status: 409 });

            case "P2034":
               return Response.json({
                  success: false,
                  message: "Concurrent operation conflict. Please retry."
               }, { status: 409 });
         }
      }

      // Unexpected errors
      console.error("Resource creation failed", error);

      return Response.json({
         success: false,
         message: "An unexpected error occurred"
      }, { status: 500 });
   }
}
