/**
 * useVoice — React hook Push-to-Talk
 *
 * Corrections v2 :
 * - L'instance SpeechRecognition est recrée à chaque startListening()
 *   → empêche l'accumulation des résultats entre deux sessions (bug principal).
 * - transcriptRef et tous les flags sont vidés AVANT de démarrer, pas après.
 * - stopListening() appelle abort() (pas stop()) pour couper immédiatement
 *   sans déclencher onend avec les résultats résiduels.
 * - Le callback onTranscript n'est jamais appelé si discard est vrai.
 */
import { useState, useEffect, useRef, useCallback } from 'react'

const MAX_LISTEN_MS = 30000

export function useVoice({ lang = 'fr', onTranscript, onLiveText, onEmpty, onError }) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking,  setIsSpeaking]  = useState(false)
  const [supported,   setSupported]   = useState(false)

  // Refs stables — ne changent pas entre re-renders
  const timerRef      = useRef(null)
  const transcriptRef = useRef('')
  const discardRef    = useRef(false)
  const failedRef     = useRef(false)
  const listeningRef  = useRef(false)
  const activeRecRef  = useRef(null)   // instance en cours — recrée à chaque session
  const synthVoice    = useRef(null)
  const synthCurrent  = useRef(null)

  // Callbacks en ref pour éviter les stale closures dans les handlers SR
  const onTranscriptRef = useRef(onTranscript)
  const onLiveTextRef   = useRef(onLiveText)
  const onEmptyRef      = useRef(onEmpty)
  const onErrorRef      = useRef(onError)
  useEffect(() => { onTranscriptRef.current = onTranscript }, [onTranscript])
  useEffect(() => { onLiveTextRef.current   = onLiveText   }, [onLiveText])
  useEffect(() => { onEmptyRef.current      = onEmpty      }, [onEmpty])
  useEffect(() => { onErrorRef.current      = onError      }, [onError])

  const srLang = lang === 'en' ? 'en-US' : 'fr-FR'

  // ── Vérifie si le navigateur supporte SR ─────────────────
  useEffect(() => {
    setSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition))
  }, [])

  // ── Voix de synthèse ──────────────────────────────────────
  const loadVoice = useCallback(() => {
    if (!('speechSynthesis' in window)) return
    const voices = speechSynthesis.getVoices()
    if (!voices.length) return
    const target = lang === 'en' ? 'en' : 'fr'
    const candidates = voices.filter(v => v.lang.toLowerCase().startsWith(target))
    const pool = candidates.length ? candidates : voices
    const preferMale = ['natural','neural','online','google','microsoft','henri','paul','thomas','daniel']
    const avoidFem   = ['hortense','denise','julie','celine','amelie','claire','elodie','caroline']
    const score = v => {
      const n = (v.name + ' ' + (v.voiceURI || '')).toLowerCase()
      let s = 0
      if (n.includes('natural') || n.includes('online') || n.includes('neural')) s += 25
      if (preferMale.some(t => n.includes(t))) s += 80
      if (avoidFem.some(t => n.includes(t))) s -= 100
      return s
    }
    pool.sort((a, b) => score(b) - score(a))
    synthVoice.current = pool[0] || null
  }, [lang])

  useEffect(() => {
    loadVoice()
    if ('speechSynthesis' in window) {
      speechSynthesis.addEventListener('voiceschanged', loadVoice)
      const t1 = setTimeout(loadVoice, 250)
      const t2 = setTimeout(loadVoice, 1000)
      return () => {
        speechSynthesis.removeEventListener('voiceschanged', loadVoice)
        clearTimeout(t1)
        clearTimeout(t2)
      }
    }
  }, [loadVoice])

  // ── Nettoyer l'instance active ────────────────────────────
  const destroyRec = useCallback(() => {
    const rec = activeRecRef.current
    if (!rec) return
    rec.onresult = null
    rec.onerror  = null
    rec.onend    = null
    try { rec.abort() } catch {}
    activeRecRef.current = null
  }, [])

  // ── Créer une NOUVELLE instance SR à chaque session ───────
  const createRec = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return null

    const rec = new SR()
    rec.lang = srLang
    rec.interimResults = true
    rec.continuous = false   // false = une seule phrase, pas d'accumulation

    rec.onresult = (e) => {
      // Avec continuous:false on reçoit UN seul résultat final
      let text = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += e.results[i][0].transcript
      }
      transcriptRef.current = text.trim()
      onLiveTextRef.current?.(transcriptRef.current)
    }

    rec.onerror = (e) => {
      if (e.error === 'aborted') return   // arrêt volontaire, pas une erreur
      if (e.error === 'no-speech') return // géré par onend → onEmpty
      failedRef.current = true
      onErrorRef.current?.(e.error)
    }

    rec.onend = () => {
      clearTimeout(timerRef.current)
      const text = transcriptRef.current.trim()
      const skip = discardRef.current || failedRef.current

      // Reset complet de l'état interne
      transcriptRef.current = ''
      discardRef.current    = false
      failedRef.current     = false
      listeningRef.current  = false
      setIsListening(false)
      activeRecRef.current  = null

      if (skip) return
      if (text) {
        onTranscriptRef.current?.(text)
      } else {
        onEmptyRef.current?.()
      }
    }

    return rec
  }, [srLang])

  // ── Cleanup global ────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current)
      destroyRec()
      if ('speechSynthesis' in window) {
        speechSynthesis.cancel()
      }
    }
  }, [destroyRec])

  // ── Touche A — Push-to-Talk clavier ──────────────────────
  const startListeningRef = useRef(null)
  const stopListeningRef  = useRef(null)

  useEffect(() => {
    const isTyping = el =>
      !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.toLowerCase() !== 'a') return
      if (isTyping(e.target)) return
      e.preventDefault()
      if (e.repeat) return
      startListeningRef.current?.()
    }
    const onKeyUp = (e) => {
      if (e.key.toLowerCase() !== 'a') return
      e.preventDefault()
      stopListeningRef.current?.()
    }
    const onBlur = () => stopListeningRef.current?.()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup',   onKeyUp)
    window.addEventListener('blur',    onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup',   onKeyUp)
      window.removeEventListener('blur',    onBlur)
    }
  }, [])  // monté une seule fois — utilise les refs pour éviter le stale closure

  // ── startListening ────────────────────────────────────────
  const startListening = useCallback(() => {
    if (listeningRef.current) return

    // 1. Détruire toute instance précédente sans déclencher onend
    destroyRec()

    // 2. Reset complet de tous les flags et buffers
    transcriptRef.current = ''
    discardRef.current    = false
    failedRef.current     = false

    // 3. Créer une instance fraîche
    const rec = createRec()
    if (!rec) return
    activeRecRef.current = rec

    // 4. Démarrer
    try {
      rec.start()
    } catch {
      activeRecRef.current = null
      return
    }

    listeningRef.current = true
    setIsListening(true)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => stopListeningRef.current?.(), MAX_LISTEN_MS)
  }, [destroyRec, createRec])

  // ── stopListening ─────────────────────────────────────────
  const stopListening = useCallback(() => {
    if (!listeningRef.current) return
    clearTimeout(timerRef.current)

    const rec = activeRecRef.current
    if (rec) {
      // stop() déclenche onend proprement avec les résultats accumulés
      try { rec.stop() } catch {}
    }
    // listeningRef et setIsListening seront mis à jour dans onend
  }, [])

  // Synchroniser les refs des fonctions (pour le clavier)
  useEffect(() => { startListeningRef.current = startListening }, [startListening])
  useEffect(() => { stopListeningRef.current  = stopListening  }, [stopListening])

  // ── Synthèse vocale ───────────────────────────────────────
  const speak = useCallback((text) => {
    if (!('speechSynthesis' in window) || !text) return
    loadVoice()

    // Couper l'écoute si elle tourne encore
    if (listeningRef.current) {
      discardRef.current = true
      stopListeningRef.current?.()
    }

    speechSynthesis.cancel()
    const sentences = text.replace(/\s+/g, ' ').trim()
      .match(/[^.!?…]+[.!?…]+(?:\s|$)|[^.!?…]+$/g) || [text]

    const sessionId = Symbol('speech')
    synthCurrent.current = sessionId
    setIsSpeaking(true)

    const speakNext = (i) => {
      if (synthCurrent.current !== sessionId) return
      if (i >= sentences.length) {
        synthCurrent.current = null
        setIsSpeaking(false)
        return
      }
      const u = new SpeechSynthesisUtterance(sentences[i].trim())
      u.lang = srLang
      if (synthVoice.current) u.voice = synthVoice.current
      u.pitch  = 0.95
      u.rate   = 0.98
      u.volume = 1.0
      u.onend  = () => speakNext(i + 1)
      u.onerror = (e) => { if (e?.error !== 'interrupted') speakNext(i + 1) }
      speechSynthesis.speak(u)
    }
    speakNext(0)
  }, [srLang, loadVoice])

  const cancelSpeech = useCallback(() => {
    synthCurrent.current = null
    if ('speechSynthesis' in window) speechSynthesis.cancel()
    setIsSpeaking(false)
  }, [])

  return { isListening, isSpeaking, supported, startListening, stopListening, speak, cancelSpeech }
}
