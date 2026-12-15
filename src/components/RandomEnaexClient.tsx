"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  Sparkles,
  Trophy,
  Users,
  Trash2,
  Plus,
  Copy,
  Check,
  Download,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Shuffle,
  ClipboardPaste,
  Droplets,
  ListOrdered,
  LayoutGrid,
  X,
  Gift,
  UserCheck,
} from "lucide-react";

interface ParticipantEntry {
  id: string;
  name: string;
  excluded: boolean; // true cuando ya salió ganador y se descontó de la tómbola
}

interface WinnerRecord {
  id: string;
  order: number;
  name: string;
  prize: string;
  timestamp: string;
  alAgua?: boolean;
}

const STORAGE_KEY = "random_enaex_state_v1";

/**
 * Entero aleatorio criptográficamente uniforme en [0, max) sin sesgo de módulo.
 */
function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const array = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let value = 0;
  do {
    window.crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % max;
}

/**
 * Mezcla Fisher-Yates criptográfica usando Web Crypto API.
 */
function secureShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function RandomEnaexClient() {
  // Configuración general
  const [eventTitle, setEventTitle] = useState("Sorteo Enaex");
  const [activeTab, setActiveTab] = useState<"tombola" | "groups">("tombola");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Participantes
  const [participants, setParticipants] = useState<ParticipantEntry[]>([]);
  const [singleName, setSingleName] = useState("");
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");

  // Configuración Tómbola
  const [prizeLabel, setPrizeLabel] = useState("");
  const [winnersPerDraw, setWinnersPerDraw] = useState<number>(1);
  const [removeWinnerFromPool, setRemoveWinnerFromPool] = useState(true);

  // Estado del giro / animación
  const [isSpinning, setIsSpinning] = useState(false);
  const [rollingName, setRollingName] = useState<string>("");
  const [currentWinners, setCurrentWinners] = useState<ParticipantEntry[]>([]);
  const [currentDrawPrize, setCurrentDrawPrize] = useState<string>("");
  const [history, setHistory] = useState<WinnerRecord[]>([]);
  const [copiedHistory, setCopiedHistory] = useState(false);

  // Estado Modo Orden / Equipos
  const [groupsMode, setGroupsMode] = useState<"order" | "teams">("order");
  const [teamCount, setTeamCount] = useState<number>(2);
  const [shuffledOrder, setShuffledOrder] = useState<string[]>([]);
  const [generatedTeams, setGeneratedTeams] = useState<string[][]>([]);
  const [copiedTeams, setCopiedTeams] = useState(false);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const hydratedRef = useRef(false);

  // Cargar estado guardado en localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.eventTitle === "string") {
          setEventTitle(parsed.eventTitle);
        }
        if (Array.isArray(parsed.participants)) {
          setParticipants(parsed.participants);
        }
        if (Array.isArray(parsed.history)) {
          setHistory(parsed.history);
        }
        if (typeof parsed.removeWinnerFromPool === "boolean") {
          setRemoveWinnerFromPool(parsed.removeWinnerFromPool);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  // Guardar cambios en localStorage
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          eventTitle,
          participants,
          history,
          removeWinnerFromPool,
        })
      );
    } catch {
      // ignore
    }
  }, [eventTitle, participants, history, removeWinnerFromPool]);

  // Escuchar cambios de pantalla completa
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Sonidos Web Audio API (sin archivos externos)
  const getAudioContext = (): AudioContext | null => {
    if (!soundEnabled || typeof window === "undefined") return null;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          audioCtxRef.current = new AudioCtx();
        }
      }
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playTickSound = (freq = 520) => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // ignore
    }
  };

  const playWinnerFanfare = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.09;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      });
    } catch {
      // ignore
    }
  };

  const triggerEnaexConfetti = () => {
    try {
      const colors = ["#E30613", "#FFFFFF", "#F59E0B", "#FF3B47", "#CBD5E1"];
      confetti({
        particleCount: 95,
        spread: 80,
        origin: { y: 0.58 },
        colors,
      });
      setTimeout(() => {
        confetti({
          particleCount: 60,
          angle: 60,
          spread: 65,
          origin: { x: 0.08, y: 0.65 },
          colors,
        });
        confetti({
          particleCount: 60,
          angle: 120,
          spread: 65,
          origin: { x: 0.92, y: 0.65 },
          colors,
        });
      }, 250);
    } catch {
      // ignore
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  // Gestión de participantes
  const activePool = participants.filter((p) => !p.excluded);

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = singleName.trim();
    if (!clean) return;

    // Permitir también si pegan varios separados por coma en el input rápido
    const parts = clean
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    const newEntries: ParticipantEntry[] = parts.map((name, idx) => ({
      id: `p-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      excluded: false,
    }));

    setParticipants((prev) => [...prev, ...newEntries]);
    setSingleName("");
  };

  const handleBulkImport = () => {
    const lines = bulkText
      .split(/[\r\n,;|\t]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (lines.length === 0) {
      setShowBulkModal(false);
      return;
    }

    const newEntries: ParticipantEntry[] = lines.map((name, idx) => ({
      id: `p-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      excluded: false,
    }));

    setParticipants((prev) => [...prev, ...newEntries]);
    setBulkText("");
    setShowBulkModal(false);
  };

  const handleRemoveDuplicates = () => {
    const seen = new Set<string>();
    const unique: ParticipantEntry[] = [];
    for (const p of participants) {
      const key = p.name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(p);
      }
    }
    setParticipants(unique);
  };

  const handleRestoreAllToPool = () => {
    setParticipants((prev) => prev.map((p) => ({ ...p, excluded: false })));
    setCurrentWinners([]);
  };

  const handleClearParticipants = () => {
    if (participants.length === 0) return;
    if (!window.confirm("¿Vaciar toda la lista de participantes?")) return;
    setParticipants([]);
    setCurrentWinners([]);
    setShuffledOrder([]);
    setGeneratedTeams([]);
  };

  const handleToggleParticipantExcluded = (id: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, excluded: !p.excluded } : p))
    );
  };

  const handleDeleteParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  // Ejecutar giro de la Tómbola
  const runTombolaSpin = (overridePool?: ParticipantEntry[]) => {
    const pool = overridePool ?? activePool;
    if (pool.length === 0 || isSpinning) return;

    const count = Math.min(Math.max(1, winnersPerDraw), pool.length);
    const shuffled = secureShuffle(pool);
    const selectedWinners = shuffled.slice(0, count);
    const drawPrize = prizeLabel.trim();

    setIsSpinning(true);
    setCurrentWinners([]);
    setCurrentDrawPrize(drawPrize);

    // Secuencia de desaceleración (28 pasos ~ 2.6 segundos)
    const totalSteps = 28;
    let step = 0;

    const nextTick = () => {
      step++;
      if (step < totalSteps) {
        const randomPreview = pool[secureRandomInt(pool.length)];
        setRollingName(randomPreview.name);
        playTickSound(440 + (step % 5) * 35);

        // Desaceleración progresiva tipo ruleta real
        const progress = step / totalSteps;
        const delay = Math.round(45 + Math.pow(progress, 2.4) * 240);
        setTimeout(nextTick, delay);
      } else {
        // ¡Revelar ganador(es)!
        setRollingName(selectedWinners[0].name);
        setIsSpinning(false);
        setCurrentWinners(selectedWinners);
        playWinnerFanfare();
        triggerEnaexConfetti();

        const nowStr = new Date().toLocaleTimeString("es-CL", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        setHistory((prev) => {
          const validCount = prev.filter((h) => !h.alAgua).length;
          const newRecords: WinnerRecord[] = selectedWinners.map((w, idx) => ({
            id: `win-${Date.now()}-${idx}`,
            order: validCount + idx + 1,
            name: w.name,
            prize: drawPrize,
            timestamp: nowStr,
          }));
          return [...newRecords, ...prev];
        });

        if (removeWinnerFromPool) {
          const winnerIds = new Set(selectedWinners.map((w) => w.id));
          setParticipants((prev) =>
            prev.map((p) =>
              winnerIds.has(p.id) ? { ...p, excluded: true } : p
            )
          );
        }
      }
    };

    nextTick();
  };

  // Marcar el último ganador "¡Al agua!" y volver a girar
  const handleAlAgua = () => {
    if (currentWinners.length === 0 || isSpinning) return;
    const lastWinnerNames = new Set(currentWinners.map((w) => w.name));

    // Marcar el registro reciente como "Al agua" en el historial y reajustar numeración
    setHistory((prev) => {
      let marked = 0;
      const updated = prev.map((item) => {
        if (
          marked < currentWinners.length &&
          !item.alAgua &&
          lastWinnerNames.has(item.name)
        ) {
          marked++;
          return { ...item, alAgua: true, order: 0 };
        }
        return item;
      });
      // Recalcular numeración de ganadores válidos (de abajo hacia arriba)
      let validCounter = 0;
      const reversed = [...updated].reverse().map((item) => {
        if (item.alAgua) return item;
        validCounter++;
        return { ...item, order: validCounter };
      });
      return reversed.reverse();
    });

    setCurrentWinners([]);

    // Si aún quedan participantes activos, lanzar nuevo giro de inmediato
    const remainingPool = participants.filter((p) => !p.excluded);
    if (remainingPool.length > 0) {
      runTombolaSpin(remainingPool);
    }
  };

  const handleCopyHistory = async () => {
    if (history.length === 0) return;
    const lines = [
      `🏆 RESULTADOS - ${eventTitle.toUpperCase()}`,
      "----------------------------------------",
      ...[...history].reverse().map((h) => {
        if (h.alAgua) {
          return `💧 [Al agua] ${h.name}${h.prize ? ` (${h.prize})` : ""} - ${h.timestamp}`;
        }
        return `#${h.order} ${h.name}${h.prize ? ` — ${h.prize}` : ""} (${h.timestamp})`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedHistory(true);
      setTimeout(() => setCopiedHistory(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleDownloadCsv = () => {
    if (history.length === 0) return;
    const rows = [
      ["Puesto", "Nombre", "Premio / Motivo", "Estado", "Hora"],
      ...[...history]
        .reverse()
        .map((h) => [
          h.alAgua ? "-" : String(h.order),
          `"${h.name.replace(/"/g, '""')}"`,
          `"${(h.prize || "").replace(/"/g, '""')}"`,
          h.alAgua ? "Al agua" : "Ganador",
          h.timestamp,
        ]),
    ];
    const csvContent =
      "\uFEFF" + rows.map((r) => r.join(";")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resultados-${eventTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Modo 2: Generar orden aleatorio o equipos aleatorios
  const handleGenerateOrderOrTeams = () => {
    const names = activePool.map((p) => p.name);
    if (names.length < 2) return;

    const mixed = secureShuffle(names);
    playWinnerFanfare();

    if (groupsMode === "order") {
      setShuffledOrder(mixed);
      setGeneratedTeams([]);
    } else {
      const k = Math.min(Math.max(2, teamCount), mixed.length);
      const buckets: string[][] = Array.from({ length: k }, () => []);
      mixed.forEach((person, idx) => {
        buckets[idx % k].push(person);
      });
      setGeneratedTeams(buckets);
      setShuffledOrder([]);
    }
  };

  const handleCopyOrderOrTeams = async () => {
    let text = "";
    if (groupsMode === "order" && shuffledOrder.length > 0) {
      text = [
        `📋 ORDEN ALEATORIO - ${eventTitle.toUpperCase()}`,
        ...shuffledOrder.map((name, i) => `${i + 1}. ${name}`),
      ].join("\n");
    } else if (groupsMode === "teams" && generatedTeams.length > 0) {
      text = [
        `👥 EQUIPOS ALEATORIOS - ${eventTitle.toUpperCase()}`,
        ...generatedTeams.map(
          (members, i) =>
            `\nEquipo ${i + 1}:\n` + members.map((m) => `  • ${m}`).join("\n")
        ),
      ].join("\n");
    }
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTeams(true);
      setTimeout(() => setCopiedTeams(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div ref={stageContainerRef} className="space-y-6 pb-8">
      {/* Cabecera Corporativa Enaex */}
      <header className="rounded-3xl border border-white/10 bg-gradient-to-r from-[#141923]/95 via-[#181d29]/95 to-[#1f1216]/95 p-5 shadow-2xl backdrop-blur-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Emblema Corporativo ENAEX */}
            <div className="flex h-12 items-center justify-center rounded-2xl bg-[#E30613] px-4 shadow-lg shadow-[#E30613]/30">
              <span className="font-display text-lg font-black tracking-wider text-white">
                ENAEX
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#E30613]/40 bg-[#E30613]/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#ff6b74]">
                  Randomizador Oficial
                </span>
              </div>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                aria-label="Título del sorteo"
                placeholder="Título del sorteo o actividad..."
                className="mt-0.5 w-full max-w-md bg-transparent font-display text-xl font-extrabold text-white placeholder:text-slate-500 focus:border-b focus:border-[#E30613] focus:outline-none sm:text-2xl"
              />
            </div>
          </div>

          {/* Controles rápidos: Sonido y Pantalla Completa */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? "Silenciar efectos" : "Activar sonido"}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                soundEnabled
                  ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
                  : "border-white/10 bg-white/5 text-slate-400 hover:bg-white/10"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#ff4d57]" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? "Sonido" : "Silencio"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Modo presentación / Pantalla completa"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/15"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-[#ff4d57]" />
              ) : (
                <Maximize2 className="h-4 w-4 text-[#ff4d57]" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? "Salir" : "Proyectar"}
              </span>
            </button>
          </div>
        </div>

        {/* Pestañas de Modo */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("tombola")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "tombola"
                ? "bg-[#E30613] text-white shadow-lg shadow-[#E30613]/25"
                : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <Trophy className="h-4 w-4" />
            Tómbola de Ganadores
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("groups")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "groups"
                ? "bg-[#E30613] text-white shadow-lg shadow-[#E30613]/25"
                : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <Shuffle className="h-4 w-4" />
            Orden / Equipos al Azar
          </button>
        </div>
      </header>

      {/* Grilla Principal: Izquierda Participantes | Derecha Escenario */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* COLUMNA IZQUIERDA: Carga y gestión de participantes (5 cols) */}
        <section className="flex flex-col rounded-3xl border border-white/10 bg-[#131822]/95 p-5 shadow-xl lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#E30613]" />
              <h2 className="font-display text-lg font-bold text-white">
                Participantes
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[#E30613]/20 px-2.5 py-1 text-xs font-extrabold text-[#ff6b74]">
                {activePool.length} en tómbola
              </span>
              {participants.length !== activePool.length && (
                <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-300">
                  {participants.length} total
                </span>
              )}
            </div>
          </div>

          {/* Agregar participante rápido */}
          <form onSubmit={handleAddSingle} className="mt-4 flex gap-2">
            <input
              type="text"
              placeholder="Escribe un nombre y presiona Enter..."
              value={singleName}
              onChange={(e) => setSingleName(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#E30613] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl bg-[#E30613] px-3.5 py-2.5 text-xs font-extrabold text-white shadow transition hover:bg-[#c50510]"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </button>
          </form>

          {/* Botones de carga masiva y herramientas de lista */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-[#ff4d57]" />
              Pegar lista (Excel / Teams)
            </button>

            {participants.length > 1 && (
              <button
                type="button"
                onClick={handleRemoveDuplicates}
                title="Eliminar nombres repetidos"
                className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
              >
                Sin duplicados
              </button>
            )}
          </div>

          {/* Listado scrollable de participantes */}
          <div className="mt-4 max-h-[360px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {participants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-black/20 p-6 text-center">
                <p className="text-sm font-bold text-slate-300">
                  La lista está vacía
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Agrega nombres arriba o pega una columna completa desde Excel
                  o Teams.
                </p>
              </div>
            ) : (
              participants.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    p.excluded
                      ? "border-white/5 bg-black/20 text-slate-500"
                      : "border-white/10 bg-black/35 text-white hover:border-white/20"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 font-mono text-[11px] text-slate-400">
                      {idx + 1}.
                    </span>
                    <span
                      className={`truncate font-bold ${
                        p.excluded ? "line-through" : ""
                      }`}
                    >
                      {p.name}
                    </span>
                    {p.excluded && (
                      <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Ya salió
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {p.excluded && (
                      <button
                        type="button"
                        onClick={() => handleToggleParticipantExcluded(p.id)}
                        title="Devolver a la tómbola"
                        className="rounded-lg px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/15"
                      >
                        Reingresar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteParticipant(p.id)}
                      title="Quitar de la lista"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-red-500/20 hover:text-red-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pie de lista */}
          {participants.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              {participants.some((p) => p.excluded) ? (
                <button
                  type="button"
                  onClick={handleRestoreAllToPool}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                  Reingresar todos a tómbola
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Guardado automático activo
                </span>
              )}

              <button
                type="button"
                onClick={handleClearParticipants}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vaciar lista
              </button>
            </div>
          )}
        </section>

        {/* COLUMNA DERECHA: Escenario Tómbola o Equipos (7 cols) */}
        <section className="space-y-6 lg:col-span-7">
          {activeTab === "tombola" ? (
            <>
              {/* Panel de Configuración del Giro + Escenario */}
              <div className="rounded-3xl border-2 border-[#E30613]/45 bg-gradient-to-b from-[#191f2d] via-[#131722] to-[#1a0f13] p-5 shadow-2xl sm:p-7">
                {/* Opciones del tiro */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                      <Gift className="h-3.5 w-3.5 text-[#ff4d57]" />
                      Premio o motivo de este sorteo (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Premio #1, Gift Card, Turno..."
                      value={prizeLabel}
                      onChange={(e) => setPrizeLabel(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#E30613] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                      <UserCheck className="h-3.5 w-3.5 text-[#ff4d57]" />
                      Ganadores por giro
                    </label>
                    <select
                      value={winnersPerDraw}
                      onChange={(e) =>
                        setWinnersPerDraw(Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2.5 text-sm font-bold text-white focus:border-[#E30613] focus:outline-none"
                    >
                      <option value={1} className="bg-slate-900">
                        1 ganador
                      </option>
                      <option value={2} className="bg-slate-900">
                        2 ganadores
                      </option>
                      <option value={3} className="bg-slate-900">
                        3 ganadores
                      </option>
                      <option value={5} className="bg-slate-900">
                        5 ganadores
                      </option>
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Descontar ganador para que no vuelva a salir
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={removeWinnerFromPool}
                    onClick={() =>
                      setRemoveWinnerFromPool(!removeWinnerFromPool)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                      removeWinnerFromPool ? "bg-[#E30613]" : "bg-white/20"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        removeWinnerFromPool ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* ESCENARIO CENTRAL DE LA TÓMBOLA */}
                <div className="my-6 flex min-h-[240px] flex-col items-center justify-center rounded-3xl border border-white/15 bg-gradient-to-b from-black/60 to-black/40 px-5 py-8 text-center shadow-inner">
                  {isSpinning ? (
                    <div className="space-y-3">
                      <span className="inline-block animate-pulse rounded-full bg-[#E30613]/25 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-[#ff6b74]">
                        Girando Tómbola Enaex...
                      </span>
                      <div className="my-2 font-display text-3xl font-black tracking-tight text-white sm:text-5xl">
                        {rollingName}
                      </div>
                    </div>
                  ) : currentWinners.length > 0 ? (
                    <div className="animate-popIn w-full space-y-4">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25">
                        <Trophy className="h-8 w-8" />
                      </div>
                      <div>
                        <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
                          {currentWinners.length > 1
                            ? `¡${currentWinners.length} Ganadores Seleccionados!`
                            : "¡Ganador/a del Sorteo!"}
                        </span>
                        {currentDrawPrize && (
                          <p className="mt-1.5 text-sm font-bold text-slate-300">
                            🎁 {currentDrawPrize}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        {currentWinners.map((w) => (
                          <div
                            key={w.id}
                            className="mx-auto max-w-lg rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-[#E30613]/25 via-amber-400/15 to-[#E30613]/25 px-5 py-4 shadow-lg"
                          >
                            <p className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
                              {w.name}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-2xl">
                        🎲
                      </div>
                      <p className="font-display text-xl font-bold text-white sm:text-2xl">
                        {activePool.length === 0
                          ? "Agrega participantes para comenzar"
                          : `${activePool.length} participante${
                              activePool.length === 1 ? "" : "s"
                            } listo${
                              activePool.length === 1 ? "" : "s"
                            } en la tómbola`}
                      </p>
                      <p className="text-xs text-slate-400">
                        Selección aleatoria criptográfica imparcial
                      </p>
                    </div>
                  )}
                </div>

                {/* Botones de Acción Principal */}
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    disabled={activePool.length === 0 || isSpinning}
                    onClick={() => runTombolaSpin()}
                    className="flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#E30613] via-[#ff1e2d] to-[#c50510] px-6 py-4 text-lg font-black text-white shadow-xl shadow-[#E30613]/30 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Sparkles className="h-6 w-6" />
                    {isSpinning
                      ? "Sorteando..."
                      : currentWinners.length > 0
                      ? "¡Girar nuevo sorteo!"
                      : "¡GIRAR TÓMBOLA!"}
                  </button>

                  {currentWinners.length > 0 && !isSpinning && (
                    <button
                      type="button"
                      onClick={handleAlAgua}
                      title="Marcar al agua y repetir el giro"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-4 py-4 text-xs font-extrabold text-sky-200 transition hover:bg-sky-500/25"
                    >
                      <Droplets className="h-4 w-4 text-sky-300" />
                      ¡Al agua!
                    </button>
                  )}
                </div>
              </div>

              {/* Historial de Ganadores */}
              {history.length > 0 && (
                <div className="rounded-3xl border border-white/10 bg-[#131822]/95 p-5 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-amber-400" />
                      <h3 className="font-display text-base font-bold text-white">
                        Historial de Resultados (
                        {history.filter((h) => !h.alAgua).length})
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyHistory}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/15"
                      >
                        {copiedHistory ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copiar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadCsv}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/15"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm("¿Limpiar historial de ganadores?")
                          ) {
                            setHistory([]);
                          }
                        }}
                        className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                          item.alAgua
                            ? "border-sky-400/20 bg-sky-950/20 text-sky-200/70"
                            : "border-white/10 bg-black/35 text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {item.alAgua ? (
                            <span className="rounded-lg bg-sky-500/20 px-2 py-0.5 text-[10px] font-extrabold text-sky-300">
                              💧 Al agua
                            </span>
                          ) : (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-extrabold text-amber-300">
                              #{item.order}
                            </span>
                          )}
                          <div>
                            <span
                              className={`font-extrabold ${
                                item.alAgua ? "line-through" : "text-white"
                              }`}
                            >
                              {item.name}
                            </span>
                            {item.prize && (
                              <span className="ml-2 rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                                {item.prize}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {item.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* MODO 2: ORDEN ALEATORIO / FORMAR EQUIPOS */
            <div className="rounded-3xl border border-white/15 bg-[#131822]/95 p-5 shadow-2xl sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setGroupsMode("order")}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                      groupsMode === "order"
                        ? "bg-white text-slate-950"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <ListOrdered className="h-4 w-4" />
                    Orden de turnos
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupsMode("teams")}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                      groupsMode === "teams"
                        ? "bg-white text-slate-950"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                    Armar equipos
                  </button>
                </div>

                {groupsMode === "teams" && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-300">
                      Cantidad de equipos:
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={teamCount}
                      onChange={(e) =>
                        setTeamCount(
                          Math.max(2, Math.min(20, Number(e.target.value) || 2))
                        )
                      }
                      className="w-16 rounded-xl border border-white/20 bg-black/40 px-2.5 py-1.5 text-center text-sm font-extrabold text-white focus:border-[#E30613] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={activePool.length < 2}
                onClick={handleGenerateOrderOrTeams}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E30613] px-6 py-4 text-base font-black text-white shadow-lg shadow-[#E30613]/25 transition hover:bg-[#c50510] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Shuffle className="h-5 w-5" />
                {groupsMode === "order"
                  ? `Mezclar orden de ${activePool.length} participantes`
                  : `Dividir en ${teamCount} equipos al azar`}
              </button>

              {/* Resultado Orden */}
              {groupsMode === "order" && shuffledOrder.length > 0 && (
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      Orden generado ({shuffledOrder.length}):
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderOrTeams}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
                    >
                      {copiedTeams ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar lista
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {shuffledOrder.map((person, i) => (
                      <div
                        key={`${person}-${i}`}
                        className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-xs"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E30613]/25 font-extrabold text-[#ff6b74]">
                          {i + 1}
                        </span>
                        <span className="truncate font-bold text-white">
                          {person}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resultado Equipos */}
              {groupsMode === "teams" && generatedTeams.length > 0 && (
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      Equipos formados ({generatedTeams.length}):
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderOrTeams}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
                    >
                      {copiedTeams ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar equipos
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {generatedTeams.map((members, idx) => (
                      <div
                        key={`team-${idx}`}
                        className="rounded-2xl border border-white/15 bg-black/35 p-3.5"
                      >
                        <p className="mb-2 border-b border-white/10 pb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#ff6b74]">
                          Equipo {idx + 1} ({members.length})
                        </p>
                        <ul className="space-y-1 text-xs text-white">
                          {members.map((m, j) => (
                            <li key={`${m}-${j}`} className="font-semibold">
                              • {m}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modal para pegar lista masiva desde Excel / Teams / WhatsApp */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="animate-popIn w-full max-w-lg rounded-3xl border border-white/15 bg-[#141923] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Pegar lista de participantes
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-300">
              Pega los nombres (uno por línea o separados por coma). Puedes
              copiar directamente una columna de Excel o una lista de Teams.
            </p>

            <textarea
              rows={8}
              autoFocus
              placeholder={"Juan Pérez\nCamila Soto\nMatías Rojas\nFrancisca Díaz..."}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              className="mt-3 w-full rounded-2xl border border-white/20 bg-black/45 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#E30613] focus:outline-none"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleBulkImport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E30613] px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-[#c50510]"
              >
                <Plus className="h-4 w-4" />
                Cargar nombres
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
