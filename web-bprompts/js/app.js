/* ============================================================
   Prompt Library — landing page
   Dependency-free page: language toggle and translations
   ============================================================ */

;(function () {
  "use strict"

  var STORAGE_KEY = "idioma-bprompts"
  var DEFAULT_LANGUAGE = "es"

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
      // Local storage unavailable; the language still applies for this visit.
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

  function updateLanguageToggle() {
    var toggle = document.getElementById("language-toggle")
    var flag = document.getElementById("language-flag")
    if (!toggle || !flag) {
      return
    }

    var isSpanish = currentLanguage === "es"
    flag.setAttribute("src", isSpanish ? "img/flag-en.svg" : "img/flag-es.svg")

    var label = getValue("language.switchLabel")
    if (label !== null && label !== undefined) {
      toggle.setAttribute("aria-label", label)
      toggle.setAttribute("title", label)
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

    var featureCards = document.querySelectorAll(".tarjeta h3")
    var featureParagraphs = document.querySelectorAll(".tarjeta p")
    var features = (translations.features && translations.features.items) || []
    for (var j = 0; j < featureCards.length; j += 1) {
      if (j < features.length) {
        featureCards[j].textContent = features[j].title
        if (featureParagraphs[j]) {
          featureParagraphs[j].textContent = features[j].text
        }
      }
    }

    var requirementItems = (translations.requirements && translations.requirements.items) || []
    var requirementNodes = document.querySelectorAll(".lista-requisitos li")
    for (var k = 0; k < requirementNodes.length; k += 1) {
      if (k < requirementItems.length) {
        requirementNodes[k].textContent = requirementItems[k]
      }
    }

    if (translations.meta && translations.meta.title) {
      document.title = translations.meta.title
    }

    updateLanguageToggle()
    document.documentElement.lang = currentLanguage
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

  var toggle = document.getElementById("language-toggle")
  if (toggle) {
    toggle.addEventListener("click", function () {
      applyLanguage(currentLanguage === "es" ? "en" : "es")
    })
  }

  applyLanguage(initialLanguage)
})()
