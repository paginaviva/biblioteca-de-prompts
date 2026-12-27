"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface McpTokenInfo {
  id: string
  ownerEmail: string
  isEnabled: boolean
  revokedAt: string | null
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

interface TokenResponse {
  data?: {
    configured?: boolean
    token?: McpTokenInfo | null
    record?: McpTokenInfo
    tokenValue?: string
  }
  error?: string
}

interface StatsRow {
  id: string
  userId: string
  tool: string
  count: number
  lastUsedAt: string | null
  user?: { id: string; name: string | null; email: string }
}

interface StatsResponse {
  data?: StatsRow[]
  error?: string
}

function apiUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${path}`
}

export function ProfileMcpTab() {
  const t = useTranslations("Mcp")
  const tApi = useTranslations("Api")
  const tCommon = useTranslations("Common")
  const format = useFormatter()

  const [loading, setLoading] = useState(true)
  const [tokenInfo, setTokenInfo] = useState<McpTokenInfo | null>(null)
  const [tokenValue, setTokenValue] = useState<string | null>(null)
  const [email, setEmail] = useState("")
  const [saving, setSaving] = useState(false)
  const [stats, setStats] = useState<StatsRow[]>([])
  const [statsError, setStatsError] = useState<string | null>(null)

  const fetchToken = async () => {
    try {
      const response = await fetch(apiUrl("/api/mcp/admin/token"))
      const data = (await response.json().catch(() => null)) as
        | TokenResponse
        | null
      if (!response.ok) {
        toast.error(data?.error ?? tApi("internalServerError"))
        return
      }
      const token = data?.data?.token ?? null
      setTokenInfo(token)
      if (token?.ownerEmail) setEmail(token.ownerEmail)
    } catch {
      toast.error(tApi("internalServerError"))
    }
  }

  const fetchStats = async () => {
    try {
      const response = await fetch(apiUrl("/api/mcp/admin/stats"))
      const data = (await response.json().catch(() => null)) as
        | StatsResponse
        | null
      if (!response.ok || !Array.isArray(data?.data)) {
        setStatsError(data?.error ?? tApi("internalServerError"))
        return
      }
      setStats(data.data)
      setStatsError(null)
    } catch {
      setStatsError(tApi("internalServerError"))
    }
  }

  useEffect(() => {
    void (async () => {
      setLoading(true)
      await Promise.all([fetchToken(), fetchStats()])
      setLoading(false)
    })()
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (tokenInfo && !confirm(t("rotateConfirm"))) return
    setSaving(true)
    try {
      const response = await fetch(apiUrl("/api/mcp/admin/token"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = (await response.json().catch(() => null)) as
        | TokenResponse
        | null
      if (!response.ok || !data?.data) {
        toast.error(data?.error ?? tApi("internalServerError"))
        return
      }
      setTokenInfo(data.data.record ?? null)
      setTokenValue(data.data.tokenValue ?? null)
      toast.success(t("tokenGenerated"))
    } catch {
      toast.error(tApi("internalServerError"))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleEnabled = async () => {
    if (!tokenInfo) return
    setSaving(true)
    try {
      const response = await fetch(apiUrl("/api/mcp/admin/token"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: !tokenInfo.isEnabled }),
      })
      const data = (await response.json().catch(() => null)) as
        | TokenResponse
        | null
      if (!response.ok || !data?.data?.token) {
        toast.error(data?.error ?? tApi("internalServerError"))
        return
      }
      setTokenInfo(data.data.token)
    } catch {
      toast.error(tApi("internalServerError"))
    } finally {
      setSaving(false)
    }
  }

  const handleRevoke = async () => {
    if (!confirm(t("revokeConfirm"))) return
    setSaving(true)
    try {
      const response = await fetch(apiUrl("/api/mcp/admin/token"), {
        method: "DELETE",
      })
      const data = (await response.json().catch(() => null)) as
        | TokenResponse
        | null
      if (!response.ok) {
        toast.error(data?.error ?? tApi("internalServerError"))
        return
      }
      await fetchToken()
      toast.success(t("tokenRevoked"))
    } catch {
      toast.error(tApi("internalServerError"))
    } finally {
      setSaving(false)
    }
  }

  const handleCopyToken = async () => {
    if (!tokenValue) return
    try {
      await navigator.clipboard.writeText(tokenValue)
      toast.success(t("copied"))
    } catch {
      toast.error(tCommon("errorToast", { message: t("copyFailed") }))
    }
  }

  if (loading) {
    return <div>{t("loading")}</div>
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">{t("title")}</h3>
        <p className="text-xs text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="space-y-3 rounded-md border p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={tokenInfo?.isEnabled ? "default" : "secondary"}>
            {tokenInfo?.isEnabled ? t("enabled") : t("disabled")}
          </Badge>
          {tokenInfo && (
            <span className="text-xs text-muted-foreground">
              {t("lastUsed")}:{" "}
              {tokenInfo.lastUsedAt
                ? format.dateTime(new Date(tokenInfo.lastUsedAt), {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : t("never")}
            </span>
          )}
        </div>

        <form onSubmit={handleGenerate} className="space-y-2">
          <Label htmlFor="mcp-owner-email">{t("emailLabel")}</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="mcp-owner-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("emailHint")}
              required
            />
            <Button type="submit" disabled={saving}>
              {tokenInfo ? t("rotate") : t("generate")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("emailHelp")}</p>
        </form>

        {tokenInfo && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleToggleEnabled()}
              disabled={saving}
            >
              {tokenInfo.isEnabled ? t("disable") : t("enable")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleRevoke()}
              disabled={saving}
            >
              {t("revoke")}
            </Button>
          </div>
        )}

        {tokenValue && (
          <div className="space-y-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
            <p className="text-sm font-medium">{t("tokenOnceTitle")}</p>
            <p className="text-xs text-muted-foreground">
              {t("tokenOnceWarning")}
            </p>
            <code className="block break-all rounded bg-background p-2 text-xs">
              {tokenValue}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => void handleCopyToken()}>
                {t("copyToken")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setTokenValue(null)}
              >
                {t("hideToken")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold">{t("statsTitle")}</h4>
        {statsError ? (
          <p className="text-sm text-destructive">{statsError}</p>
        ) : stats.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("statsEmpty")}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("tool")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("user")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("calls")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("lastUsage")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-3 py-2 font-mono text-xs">{row.tool}</td>
                    <td className="px-3 py-2">
                      {row.user?.email ?? row.userId}
                    </td>
                    <td className="px-3 py-2">{row.count}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {row.lastUsedAt
                        ? format.dateTime(new Date(row.lastUsedAt), {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : t("never")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
