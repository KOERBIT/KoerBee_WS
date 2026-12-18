import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Nicht autorisiert' },
      { status: 401 }
    )
  }

  try {
    const { id } = await params

    const store = await prisma.commissionStore.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!store) {
      return NextResponse.json(
        { error: 'Laden nicht gefunden' },
        { status: 404 }
      )
    }

    await prisma.commissionStore.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting commission store:', error)
    return NextResponse.json(
      { error: 'Fehler beim Löschen des Ladens' },
      { status: 500 }
    )
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// PATCH: E-Mail-Adresse (und/oder Name) eines Kommissionsladens ändern.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Nicht autorisiert' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => ({}))

  const data: { email?: string | null; name?: string } = {}
  if ('email' in body) {
    const e = typeof body.email === 'string' ? body.email.trim() : ''
    if (e && !EMAIL_RE.test(e)) return NextResponse.json({ error: 'invalid_email' }, { status: 400 })
    data.email = e || null
  }
  if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim()

  const result = await prisma.commissionStore.updateMany({
    where: { id, userId: session.user.id },
    data,
  })
  if (result.count === 0) return NextResponse.json({ error: 'Laden nicht gefunden' }, { status: 404 })
  return NextResponse.json(await prisma.commissionStore.findUnique({ where: { id } }))
}
