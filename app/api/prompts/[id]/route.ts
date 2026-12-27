import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { z } from "zod"
import { getTranslations } from "next-intl/server"
import { getLocaleFromRequest } from "@/lib/locale"
import { restUpdatePromptSchema } from "@/lib/prompts/schemas"
import {
  deletePromptForUser,
  findPromptForUser,
  updatePromptForUser,
} from "@/lib/prompts/service"
import { isPromptDomainError } from "@/lib/prompts/errors"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const locale = getLocaleFromRequest(request)
  const t = await getTranslations({ locale, namespace: "Api" })

  try {
    // Auth check as FIRST operation (Fase D isolation)
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: t("unauthorized") },
        { status: 401 }
      )
    }

    const prompt = await findPromptForUser(session.user.id, params.id)
    return NextResponse.json({ data: prompt, success: true })
  } catch (error) {
    if (isPromptDomainError(error)) {
      return NextResponse.json(
        { error: t(error.code), details: error.details },
        { status: error.status }
      )
    }
    console.error("Error fetching prompt:", error)
    return NextResponse.json(
      { error: t("failedToFetchPrompt") },
      { status: 500 }
    )
  }
}

export async function PUT(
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

    const body = await request.json()
    const data = restUpdatePromptSchema.parse(body)
    const prompt = await updatePromptForUser(session.user.id, params.id, data)

    return NextResponse.json({ data: prompt, success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: t("invalidInput"), details: error.issues },
        { status: 400 }
      )
    }
    if (isPromptDomainError(error)) {
      return NextResponse.json(
        { error: t(error.code), details: error.details },
        { status: error.status }
      )
    }
    console.error("Error updating prompt:", error)
    return NextResponse.json(
      { error: t("failedToUpdatePrompt") },
      { status: 500 }
    )
  }
}

export async function DELETE(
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

    await deletePromptForUser(session.user.id, params.id)
    return NextResponse.json({ data: { message: t("promptDeleted") }, success: true })
  } catch (error) {
    if (isPromptDomainError(error)) {
      return NextResponse.json(
        { error: t(error.code), details: error.details },
        { status: error.status }
      )
    }
    console.error("Error deleting prompt:", error)
    return NextResponse.json(
      { error: t("failedToDeletePrompt") },
      { status: 500 }
    )
  }
}
