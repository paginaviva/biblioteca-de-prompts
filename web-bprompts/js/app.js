/* ============================================================
   Biblioteca de Prompts — Página de presentación
   Página sin dependencias: idioma, menú, enlaces y sección activa
   ============================================================ */

;(function () {
  "use strict"

  var STORAGE_KEY = "idioma-bprompts"
  var DEFAULT_LANGUAGE = "es"
  var LANGUAGE_TAGS = { es: "es", en: "en-GB" }

  var currentLanguage = DEFAULT_LANGUAGE
  var translations = {}
  var galleryEntries = []
  var galleryIndex = 0
  var galleryTrigger = null
  var galleryZoomed = false

  function readStoredLanguage() {
    try {
      return window.localStorage.getItem(STORAGE_KEY)
    } catch (error) {
      return null
    }
  }

  function storeLanguage(language) {
    try {
      window.localStorage.setItem(STORAGE_KEY, language)
    } catch (error) {
      // Almacenamiento local no disponible; el idioma se aplica solo en esta visita.
    }
  }

  function loadTranslations(language) {
    var path = "i18n/" + language + ".json"
    return fetch(path).then(function (response) {
      if (!response.ok) {
        throw new Error("Could not load language: " + language)
      }
      return response.json()
    })
  }

  function getValue(key) {
    var parts = key.split(".")
    var value = translations
    for (var i = 0; i < parts.length; i += 1) {
      if (value === undefined || value === null) {
        return null
      }
      value = value[parts[i]]
    }
    return value
  }

  function formatTemplate(template, values) {
    if (typeof template !== "string") {
      return ""
    }
    return template.replace(/\{(\w+)\}/g, function (match, name) {
      return values[name] !== undefined ? values[name] : match
    })
  }

  function applyAttributeTranslations(selector, dataAttribute, targetAttribute) {
    var elements = document.querySelectorAll(selector)
    for (var i = 0; i < elements.length; i += 1) {
      var key = elements[i].getAttribute(dataAttribute)
      var text = getValue(key)
      if (text !== null && text !== undefined) {
        elements[i].setAttribute(targetAttribute, text)
      }
    }
  }

  function applyLinks() {
    var links = document.querySelectorAll("[data-link]")
    for (var i = 0; i < links.length; i += 1) {
      var key = links[i].getAttribute("data-link")
      var url = getValue("links." + key)
      if (typeof url === "string" && url) {
        links[i].setAttribute("href", url)
      }
    }
  }

  function updateLanguageSwitcher() {
    var buttons = document.querySelectorAll(".idioma-opcion")
    for (var i = 0; i < buttons.length; i += 1) {
      var language = buttons[i].getAttribute("data-lang")
      if (language === currentLanguage) {
        buttons[i].setAttribute("aria-current", "true")
        var activeLabel = getValue(language === "es" ? "language.spanish" : "language.english")
        if (typeof activeLabel === "string" && activeLabel) {
          buttons[i].setAttribute("aria-label", activeLabel)
        }
      } else {
        buttons[i].removeAttribute("aria-current")
        var label = getValue("language.switchTarget")
        if (typeof label === "string" && label) {
          buttons[i].setAttribute("aria-label", label)
        }
      }
    }
  }

  function updateMenuLabel() {
    var toggle = document.getElementById("menu-toggle")
    if (!toggle) {
      return
    }
    var expanded = toggle.getAttribute("aria-expanded") === "true"
    var label = getValue(expanded ? "header.menuClose" : "header.menuOpen")
    if (typeof label === "string" && label) {
      toggle.setAttribute("aria-label", label)
    }
  }

  function collectGalleryEntries() {
    var buttons = document.querySelectorAll(".galeria-disparador")
    var entries = []
    for (var i = 0; i < buttons.length; i += 1) {
      var button = buttons[i]
      var img = button.querySelector("img")
      var figure = button.closest("figure")
      var caption = figure ? figure.querySelector(".galeria-pie") : null
      var altKey = img ? img.getAttribute("data-i18n-alt") : null
      entries.push({
        button: button,
        img: img,
        caption: caption,
        src: img ? img.getAttribute("src") : null,
        descriptionKey: altKey ? altKey.replace(/\.alt$/, ".description") : null,
      })
    }
    return entries
  }

  function refreshGalleryLabels() {
    var template = getValue("gallery.enlarge")
    for (var i = 0; i < galleryEntries.length; i += 1) {
      var entry = galleryEntries[i]
      var caption = entry.caption ? entry.caption.textContent : ""
      if (typeof template === "string" && template) {
        entry.button.setAttribute("aria-label", formatTemplate(template, { caption: caption }))
      }
    }
  }

  function updateViewer() {
    var visorTitulo = document.getElementById("visor-titulo")
    var visorDescripcion = document.getElementById("visor-descripcion")
    var visorImagen = document.getElementById("visor-imagen")
    var visorPosicion = document.getElementById("visor-posicion")
    var visorZoom = document.getElementById("visor-zoom")
    var entry = galleryEntries[galleryIndex]
    if (!entry || !visorTitulo || !visorDescripcion || !visorImagen || !visorPosicion || !visorZoom) {
      return
    }

    var caption = entry.caption ? entry.caption.textContent : ""
    var headingTemplate = getValue("gallery.viewerHeading") || "{caption}"
    visorTitulo.textContent = formatTemplate(headingTemplate, { caption: caption })
    visorImagen.src = entry.src
    visorImagen.alt = entry.img && entry.img.alt ? entry.img.alt : ""
    var description = entry.descriptionKey ? getValue(entry.descriptionKey) : null
    visorDescripcion.textContent = typeof description === "string" ? description : ""
    visorImagen.classList.toggle("ampliada", galleryZoomed)

    var positionTemplate = getValue("gallery.position") || "{current} / {total}"
    visorPosicion.textContent = formatTemplate(positionTemplate, {
      current: galleryIndex + 1,
      total: galleryEntries.length,
    })

    var zoomLabel = getValue(galleryZoomed ? "gallery.zoomOut" : "gallery.zoomIn")
    if (typeof zoomLabel === "string" && zoomLabel) {
      visorZoom.textContent = zoomLabel
      visorZoom.setAttribute("aria-label", zoomLabel)
    }
    visorZoom.setAttribute("aria-pressed", String(galleryZoomed))
  }

  function openViewer(index, trigger) {
    var visor = document.getElementById("visor-capturas")
    if (!visor || !galleryEntries.length) {
      return
    }
    galleryIndex = index
    galleryTrigger = trigger || null
    galleryZoomed = false
    updateViewer()
    if (typeof visor.showModal === "function") {
      if (!visor.open) {
        visor.showModal()
      }
    } else {
      visor.setAttribute("open", "")
    }
    document.body.style.overflow = "hidden"
    var closeButton = document.getElementById("visor-cerrar")
    if (closeButton) {
      closeButton.focus()
    }
  }

  function handleViewerClosed() {
    galleryZoomed = false
    document.body.style.overflow = ""
    if (galleryTrigger && typeof galleryTrigger.focus === "function") {
      galleryTrigger.focus()
    }
    galleryTrigger = null
  }

  function closeViewer() {
    var visor = document.getElementById("visor-capturas")
    if (!visor) {
      return
    }
    if (typeof visor.close === "function" && visor.open) {
      visor.close()
    } else {
      visor.removeAttribute("open")
      handleViewerClosed()
    }
  }

  function moveGallery(delta) {
    if (!galleryEntries.length) {
      return
    }
    galleryIndex = (galleryIndex + delta + galleryEntries.length) % galleryEntries.length
    galleryZoomed = false
    updateViewer()
    var marco = document.getElementById("visor-marco")
    if (marco) {
      marco.scrollTop = 0
      marco.scrollLeft = 0
    }
  }

  function toggleGalleryZoom() {
    galleryZoomed = !galleryZoomed
    updateViewer()
    var marco = document.getElementById("visor-marco")
    if (marco) {
      marco.scrollTop = 0
      marco.scrollLeft = 0
    }
  }

  function setupGallery() {
    galleryEntries = collectGalleryEntries()
    var visor = document.getElementById("visor-capturas")
    if (!galleryEntries.length || !visor) {
      return
    }

    for (var i = 0; i < galleryEntries.length; i += 1) {
      (function (index, button) {
        button.addEventListener("click", function () {
          openViewer(index, button)
        })
      })(i, galleryEntries[i].button)
    }

    var closeButton = document.getElementById("visor-cerrar")
    if (closeButton) {
      closeButton.addEventListener("click", closeViewer)
    }
    var previousButton = document.getElementById("visor-anterior")
    if (previousButton) {
      previousButton.addEventListener("click", function () {
        moveGallery(-1)
      })
    }
    var nextButton = document.getElementById("visor-siguiente")
    if (nextButton) {
      nextButton.addEventListener("click", function () {
        moveGallery(1)
      })
    }
    var zoomButton = document.getElementById("visor-zoom")
    if (zoomButton) {
      zoomButton.addEventListener("click", toggleGalleryZoom)
    }
    var visorImagen = document.getElementById("visor-imagen")
    if (visorImagen) {
      visorImagen.addEventListener("click", toggleGalleryZoom)
    }

    visor.addEventListener("close", handleViewerClosed)
    visor.addEventListener("click", function (event) {
      if (event.target === visor) {
        closeViewer()
      }
    })
    visor.addEventListener("keydown", function (event) {
      if (!visor.open) {
        return
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault()
        moveGallery(-1)
      } else if (event.key === "ArrowRight") {
        event.preventDefault()
        moveGallery(1)
      } else if (event.key === "Escape") {
        event.preventDefault()
        closeViewer()
      } else if (event.key === "Tab") {
        var candidates = visor.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")
        var focusables = []
        for (var f = 0; f < candidates.length; f += 1) {
          if (!candidates[f].disabled && candidates[f].offsetParent !== null) {
            focusables.push(candidates[f])
          }
        }
        if (!focusables.length) {
          return
        }
        var firstFocusable = focusables[0]
        var lastFocusable = focusables[focusables.length - 1]
        var activeElement = document.activeElement
        if (event.shiftKey) {
          if (activeElement === firstFocusable || !visor.contains(activeElement)) {
            event.preventDefault()
            lastFocusable.focus()
          }
        } else if (activeElement === lastFocusable || !visor.contains(activeElement)) {
          event.preventDefault()
          firstFocusable.focus()
        }
      }
    })

    refreshGalleryLabels()
  }

  function applyTranslations() {
    var elements = document.querySelectorAll("[data-i18n]")
    for (var i = 0; i < elements.length; i += 1) {
      var element = elements[i]
      var key = element.getAttribute("data-i18n")
      var text = getValue(key)
      if (text !== null && text !== undefined) {
        if (element.tagName === "META") {
          element.setAttribute("content", text)
        } else {
          element.textContent = text
        }
      }
    }

    applyAttributeTranslations("[data-i18n-alt]", "data-i18n-alt", "alt")
    applyAttributeTranslations("[data-i18n-aria-label]", "data-i18n-aria-label", "aria-label")
    applyAttributeTranslations("[data-i18n-title]", "data-i18n-title", "title")

    if (translations.meta && translations.meta.title) {
      document.title = translations.meta.title
    }

    document.documentElement.lang = LANGUAGE_TAGS[currentLanguage] || currentLanguage

    applyLinks()
    updateLanguageSwitcher()
    updateMenuLabel()
    refreshGalleryLabels()

    var visor = document.getElementById("visor-capturas")
    if (visor && visor.open) {
      updateViewer()
    }
  }

  function setupLanguageSwitcher() {
    var buttons = document.querySelectorAll(".idioma-opcion")
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function () {
        var language = this.getAttribute("data-lang")
        if (language && language !== currentLanguage) {
          applyLanguage(language)
        }
      })
    }
  }

  function setupMenu() {
    var toggle = document.getElementById("menu-toggle")
    var nav = document.getElementById("menu-principal")
    if (!toggle || !nav) {
      return
    }

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open))
      nav.classList.toggle("abierta", open)
      updateMenuLabel()
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true")
    })

    nav.addEventListener("click", function (event) {
      if (event.target && event.target.closest && event.target.closest("a")) {
        setOpen(false)
      }
    })

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("abierta")) {
        setOpen(false)
        toggle.focus()
      }
    })

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1120 && nav.classList.contains("abierta")) {
        setOpen(false)
      }
    })
  }

  function setupActiveSection() {
    var nav = document.getElementById("menu-principal")
    if (!nav) {
      return
    }
    var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'))
    var items = []
    for (var i = 0; i < links.length; i += 1) {
      var id = links[i].getAttribute("href").slice(1)
      var section = document.getElementById(id)
      if (section) {
        items.push({ link: links[i], section: section })
      }
    }
    if (!items.length) {
      return
    }

    var ticking = false

    function update() {
      var header = document.querySelector(".cabecera")
      var offset = (header ? header.offsetHeight : 0) + 24
      var scrollPosition = window.scrollY + offset
      var active = null
      for (var j = 0; j < items.length; j += 1) {
        if (items[j].section.offsetTop <= scrollPosition) {
          active = items[j]
        }
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        active = items[items.length - 1]
      }
      if (!active) {
        active = items[0]
      }
      for (var k = 0; k < items.length; k += 1) {
        if (items[k] === active) {
          items[k].link.setAttribute("aria-current", "location")
        } else {
          items[k].link.removeAttribute("aria-current")
        }
      }
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true
        window.requestAnimationFrame(function () {
          ticking = false
          update()
        })
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true })
    window.addEventListener("resize", requestUpdate)
    update()
  }

  function applyLanguage(language) {
    return loadTranslations(language)
      .then(function (data) {
        currentLanguage = language
        translations = data
        applyTranslations()
        storeLanguage(language)
      })
      .catch(function (error) {
        console.error(error)
      })
  }

  var storedLanguage = readStoredLanguage()
  var initialLanguage =
    storedLanguage === "en" || storedLanguage === "es" ? storedLanguage : DEFAULT_LANGUAGE

  setupLanguageSwitcher()
  setupMenu()
  setupActiveSection()
  setupGallery()
  applyLanguage(initialLanguage)
})()
