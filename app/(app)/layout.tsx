import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Topbar } from "@/components/layout/Topbar"
import { Sidebar } from "@/components/layout/Sidebar"
import { UIContextProvider } from "@/contexts/UIContext"
import { ViewModeProvider } from "@/contexts/ViewModeContext"
import { parseUIPreferences, UI_PREFERENCES_DEFAULTS } from "@/lib/ui-preferences"
import { DEFAULT_VIEW_MODE, parseViewMode, type ViewMode } from "@/lib/view-mode"
import { APP_VERSION } from "@/lib/version"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  let uiPreferences = UI_PREFERENCES_DEFAULTS
  let viewMode: ViewMode = DEFAULT_VIEW_MODE
  if (session?.user?.id) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { uiPreferences: true, promptListViewPreference: true },
      })
      uiPreferences = parseUIPreferences(user?.uiPreferences)
      viewMode = parseViewMode(user?.promptListViewPreference)
    } catch {
      // Fail-open: si la BD falla, usar defaults (el UIContext no se rompe)
    }
  }
  return (
    <div className="flex h-screen overflow-hidden">
      <UIContextProvider
        initialSidebarCollapsed={uiPreferences.sidebarCollapsed}
        initialFiltersVisible={uiPreferences.filtersVisible}
        initialTheme={uiPreferences.theme}
        initialAccentColor={uiPreferences.accentColor}
        initialFilterOrder={uiPreferences.filterOrder}
        initialPageSize={uiPreferences.pageSize}
        initialColumns={uiPreferences.columns}
      >
        <ViewModeProvider initialViewMode={viewMode}>
          <Sidebar appVersion={APP_VERSION} />
          <div className="flex flex-1 flex-col overflow-hidden">
            <Topbar />
            <main className="flex-1 overflow-y-auto p-6">{children}</main>
          </div>
        </ViewModeProvider>
      </UIContextProvider>
    </div>
  )
}
