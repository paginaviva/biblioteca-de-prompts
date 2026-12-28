/**
 * @jest-environment jsdom
 */

import fs from "fs"
import path from "path"
import messagesEs from "../../web-bprompts/i18n/es.json"
import messagesEn from "../../web-bprompts/i18n/en.json"

const repoRoot = process.cwd()
const webRoot = path.join(repoRoot, "web-bprompts")
const html = fs.readFileSync(path.join(webRoot, "index.html"), "utf8")
const inventory = fs.readFileSync(
  path.join(repoRoot, "screenshots", "lista-de-capturas.md"),
  "utf8"
)

interface ScreenshotDefinition {
  file: string
  key: string
  esCaption: string
  enCaption: string
  esAlt: string
  enAlt: string
}

const screenshots: ScreenshotDefinition[] = [
  {
    file: "pantalla-principal.webp",
    key: "principal",
    esCaption: "Encuentra un prompt",
    enCaption: "Find a prompt",
    esAlt: "Lista de prompts con barra de búsqueda y panel de filtros.",
    enAlt: "A list of prompts with a search bar and a panel of filters",
  },
  {
    file: "pantalla-formulario.webp",
    key: "formulario",
    esCaption: "Edita el contenido",
    enCaption: "Edit a prompt",
    esAlt: "Formulario de edición con campos de título, descripción y texto del prompt.",
    enAlt: "The editing form with fields for the title, description and prompt text",
  },
  {
    file: "pantalla-detalle.webp",
    key: "detalle",
    esCaption: "Consulta y copia",
    enCaption: "View and copy a prompt",
    esAlt: "Vista de detalle de un prompt con la acción de copiar.",
    enAlt: "The full prompt with a button to copy its text",
  },
  {
    file: "pantalla-categorias.webp",
    key: "categorias",
    esCaption: "Organiza por categorías",
    enCaption: "Organise prompts by category",
    esAlt: "Vista de categorías principales y subcategorías.",
    enAlt: "Main categories and their subcategories",
  },
  {
    file: "pantalla-etiquetas.webp",
    key: "etiquetas",
    esCaption: "Gestiona las etiquetas",
    enCaption: "Manage tags",
    esAlt: "Pantalla de gestión de etiquetas de la biblioteca.",
    enAlt: "The library’s tag management screen",
  },
  {
    file: "pantalla-perfil.webp",
    key: "perfil",
    esCaption: "Personaliza tu perfil",
    enCaption: "Personalise your profile",
    esAlt: "Perfil de usuario con pestañas de configuración.",
    enAlt: "A user profile with separate tabs for account settings and preferences",
  },
  {
    file: "pantalla-administracion.webp",
    key: "administracion",
    esCaption: "Administra usuarios",
    enCaption: "Manage users",
    esAlt: "Panel de gestión de usuarios reservado a administradores.",
    enAlt: "The user management panel available to administrators",
  },
  {
    file: "pantalla-idiomas.webp",
    key: "idiomas",
    esCaption: "Cambia el idioma",
    enCaption: "Change the language",
    esAlt: "Selector del idioma de la interfaz.",
    enAlt: "The language selector for the app’s interface",
  },
]

type ScreenshotKey = keyof typeof messagesEs.screenshots.items

function getGalleryImages(): HTMLImageElement[] {
  const document = new DOMParser().parseFromString(html, "text/html")
  return Array.from(document.querySelectorAll("#galeria-capturas img.galeria-captura"))
}

function readInventoryDescriptions(): Record<string, string> {
  const descriptions: Record<string, string> = {}
  for (const line of inventory.split("\n")) {
    const match = line.match(/^\|\s*\d+\s*\|\s*`([^`]+)`\s*\|\s*(.+?)\s*\|/)
    if (match) {
      descriptions[match[1]] = match[2].trim()
    }
  }
  return descriptions
}

function readWebpSize(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") {
    return null
  }

  const chunk = buffer.toString("ascii", 12, 16)
  if (chunk === "VP8 ") {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    }
  }

  if (chunk === "VP8X") {
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    }
  }

  return null
}

describe("website screenshots gallery", () => {
  it("renders the eight screenshots with local WebP sources, captions and Spanish alt text", () => {
    const document = new DOMParser().parseFromString(html, "text/html")
    const images = getGalleryImages()
    const triggers = Array.from(document.querySelectorAll(".galeria-disparador"))
    const captions = Array.from(document.querySelectorAll(".galeria-pie")).map(
      (caption) => caption.textContent
    )

    expect(images).toHaveLength(8)
    expect(triggers).toHaveLength(8)
    expect(
      images.map((image) => ({
        src: image.getAttribute("src"),
        alt: image.getAttribute("alt"),
        key: image.getAttribute("data-i18n-alt"),
      }))
    ).toEqual(
      screenshots.map((screenshot) => ({
        src: `screenshots/${screenshot.file}`,
        alt: screenshot.esAlt,
        key: `screenshots.items.${screenshot.key}.alt`,
      }))
    )
    expect(captions).toEqual(screenshots.map((screenshot) => screenshot.esCaption))
    expect(triggers.map((trigger) => trigger.getAttribute("aria-label"))).toEqual(
      screenshots.map((screenshot) => `Ampliar captura: ${screenshot.esCaption}`)
    )
  })

  it("keeps the approved captions, alt texts and descriptions in both catalogs", () => {
    const inventoryDescriptions = readInventoryDescriptions()
    for (const screenshot of screenshots) {
      const key = screenshot.key as ScreenshotKey
      expect(messagesEs.screenshots.items[key].caption).toBe(screenshot.esCaption)
      expect(messagesEs.screenshots.items[key].alt).toBe(screenshot.esAlt)
      expect(messagesEn.screenshots.items[key].caption).toBe(screenshot.enCaption)
      expect(messagesEn.screenshots.items[key].alt).toBe(screenshot.enAlt)
      expect(messagesEs.screenshots.items[key].description).toBe(
        inventoryDescriptions[screenshot.file]
      )
      expect(messagesEn.screenshots.items[key].description.length).toBeGreaterThan(50)
      expect(messagesEn.screenshots.items[key].description).not.toBe(
        messagesEs.screenshots.items[key].description
      )
    }
  })

  it("does not keep the previous pending state", () => {
    expect(html).not.toContain("galeria-pendiente")
    expect(messagesEs.screenshots).not.toHaveProperty("pending")
    expect(messagesEn.screenshots).not.toHaveProperty("pending")
  })

  it("has WebP copies in both locations with width of at least 1200 pixels", () => {
    for (const screenshot of screenshots) {
      const rootFile = path.join(repoRoot, "screenshots", screenshot.file)
      const webFile = path.join(webRoot, "screenshots", screenshot.file)

      expect(fs.existsSync(rootFile)).toBe(true)
      expect(fs.existsSync(webFile)).toBe(true)

      const rootBuffer = fs.readFileSync(rootFile)
      const webBuffer = fs.readFileSync(webFile)
      expect(rootBuffer.equals(webBuffer)).toBe(true)

      const size = readWebpSize(rootBuffer)
      expect(size).not.toBeNull()
      expect(size?.width).toBeGreaterThanOrEqual(1200)
      expect(size?.height).toBeGreaterThan(0)
    }
  })
})
