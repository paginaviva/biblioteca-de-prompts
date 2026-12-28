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
        buttons[i].removeAttribute("aria-label")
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
  applyLanguage(initialLanguage)
})()
