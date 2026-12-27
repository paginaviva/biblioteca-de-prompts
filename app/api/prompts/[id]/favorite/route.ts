import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { z } from "zod"
import { getTranslations } from "next-intl/server"
import { getLocaleFromRequest } from "@/lib/locale"

const favoriteSchema = z.object({
  isFavorite: z.boolean(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: t("unauthorized") },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json(
        { error: t("invalidInput") },
        { status: 400 }
      )
    }

    const data = favoriteSchema.parse(body)

    // Only the owner can change the favorite flag; 404 avoids revealing the
    // existence of other users' prompts.
    const prompt = await prisma.prompt.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
      select: { id: true },
    })

    if (!prompt) {
      return NextResponse.json(
        { error: t("promptNotFound") },
        { status: 404 }
      )
    }

    const updatedPrompt = await prisma.prompt.update({
      where: { id: params.id },
      data: { isFavorite: data.isFavorite },
      select: {
        id: true,
        isFavorite: true,
      },
    })

    return NextResponse.json({ data: updatedPrompt, success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: t("invalidInput"), details: error.issues },
        { status: 400 }
      )
    }
    console.error("Error updating prompt favorite:", error)
    return NextResponse.json(
      { error: t("failedToUpdatePrompt") },
      { status: 500 }
    )
  }
}
