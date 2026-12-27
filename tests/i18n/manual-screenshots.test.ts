import fs from "fs"
import path from "path"

const repoRoot = process.cwd()
const manualEs = fs.readFileSync(path.join(repoRoot, "manuales/manual-de-usuario.md"), "utf8")
const manualEn = fs.readFileSync(path.join(repoRoot, "manuales/manual-de-usuario-en.md"), "utf8")

const screenshots = [
  {
    file: "pantalla-principal.webp",
    es: "Listado de prompts con búsqueda y filtros",
    en: "Prompt list with search and filters",
  },
  {
    file: "pantalla-formulario.webp",
    es: "Formulario de creación y edición de un prompt",
    en: "Prompt creation and editing form",
  },
  {
    file: "pantalla-detalle.webp",
    es: "Detalle de un prompt con botón de copiar",
    en: "Prompt detail with copy button",
  },
  {
    file: "pantalla-categorias.webp",
    es: "Gestión de categorías jerárquicas",
    en: "Hierarchical category management",
  },
  {
    file: "pantalla-etiquetas.webp",
    es: "Gestión de etiquetas",
    en: "Tag management",
  },
  {
    file: "pantalla-perfil.webp",
    es: "Perfil de usuario con pestañas",
    en: "User profile with tabs",
  },
  {
    file: "pantalla-administracion.webp",
    es: "Gestión de usuarios para administradores",
    en: "User management for administrators",
  },
  {
    file: "pantalla-idiomas.webp",
    es: "Selector de idioma de la interfaz",
    en: "Interface language selector",
  },
]

describe("user manuals screenshots", () => {
  it("includes the eight screenshots with alternative text in Spanish", () => {
    for (const screenshot of screenshots) {
      expect(manualEs).toContain(`![${screenshot.es}](../screenshots/${screenshot.file})`)
      expect(fs.existsSync(path.join(repoRoot, "screenshots", screenshot.file))).toBe(true)
    }
    expect(manualEs.match(/\.\.\/screenshots\/pantalla-[a-z-]+\.webp/g)).toHaveLength(8)
  })

  it("includes the eight screenshots with alternative text in English", () => {
    for (const screenshot of screenshots) {
      expect(manualEn).toContain(`![${screenshot.en}](../screenshots/${screenshot.file})`)
    }
    expect(manualEn.match(/\.\.\/screenshots\/pantalla-[a-z-]+\.webp/g)).toHaveLength(8)
  })

  it("places the interface language selector in the Account tab in both manuals", () => {
    expect(manualEs).toContain("Idioma: seleccione «Automático (navegador)», «Español» o «Inglés».")
    expect(manualEs).toContain("pestaña «Cuenta», opción «Idioma»")
    expect(manualEs).not.toContain("pestaña «Escritorio», opción «Idioma»")
    expect(manualEs).not.toContain("| Idioma | «Automático (navegador)»")

    expect(manualEn).toContain("Language: select «Automatic (browser)», «Spanish» or «English».")
    expect(manualEn).toContain("«Account» tab, «Language» option")
    expect(manualEn).not.toContain("«Dashboard» tab, «Language» option")
    expect(manualEn).not.toContain("| Language | «Automatic (browser)»")
  })

  it("keeps the screenshot inventory aligned with the final interface", () => {
    const inventory = fs.readFileSync(path.join(repoRoot, "screenshots/lista-de-capturas.md"), "utf8")

    expect(inventory).not.toContain("pantalla-principal.png")
    expect(inventory).toContain("Formato WebP")
    expect(inventory).toContain("Pestaña «Account» del perfil con el selector de idioma desplegado")
    expect(inventory).toContain("botones para copiar, duplicar, eliminar y guardar")
  })
})
