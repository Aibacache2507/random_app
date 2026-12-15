"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  Sparkles,
  Award,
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
  Tag,
  UserCheck,
} from "lucide-react";

interface ParticipantEntry {
  id: string;
  name: string;
  excluded: boolean; // true cuando ya salió seleccionado y se descontó de la tómbola
}

interface SelectedRecord {
  id: string;
  order: number;
  name: string;
  reason: string;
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
  const [eventTitle, setEventTitle] = useState("Random Enaex");
  const [activeTab, setActiveTab] = useState<"tombola" | "groups">("tombola");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Participantes
  const [participants, setParticipants] = useState<ParticipantEntry[]>([]);
  const [singleName, setSingleName] = useState("");
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");

  // Configuración Tómbola
  const [reasonLabel, setReasonLabel] = useState("");
  const [selectedPerDraw, setSelectedPerDraw] = useState<number>(1);
  const [removeSelectedFromPool, setRemoveSelectedFromPool] = useState(true);

  // Estado del giro / animación
  const [isSpinning, setIsSpinning] = useState(false);
  const [rollingName, setRollingName] = useState<string>("");
  const [currentSelected, setCurrentSelected] = useState<ParticipantEntry[]>(
    []
  );
  const [currentDrawReason, setCurrentDrawReason] = useState<string>("");
  const [history, setHistory] = useState<SelectedRecord[]>([]);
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
          // Compatibilidad si había registros previos con campo prize
          setHistory(
            parsed.history.map((item: SelectedRecord & { prize?: string }) => ({
              ...item,
              reason: item.reason ?? item.prize ?? "",
            }))
          );
        }
        if (typeof parsed.removeSelectedFromPool === "boolean") {
          setRemoveSelectedFromPool(parsed.removeSelectedFromPool);
        } else if (typeof parsed.removeWinnerFromPool === "boolean") {
          setRemoveSelectedFromPool(parsed.removeWinnerFromPool);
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
          removeSelectedFromPool,
        })
      );
    } catch {
      // ignore
    }
  }, [eventTitle, participants, history, removeSelectedFromPool]);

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

  const playRevealFanfare = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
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
      const colors = ["#E30613", "#B8000B", "#F59E0B", "#1E293B", "#FF4D57"];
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
    setCurrentSelected([]);
  };

  const handleClearParticipants = () => {
    if (participants.length === 0) return;
    if (!window.confirm("¿Vaciar toda la lista de participantes?")) return;
    setParticipants([]);
    setCurrentSelected([]);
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

    const count = Math.min(Math.max(1, selectedPerDraw), pool.length);
    const shuffled = secureShuffle(pool);
    const chosenList = shuffled.slice(0, count);
    const drawReason = reasonLabel.trim();

    setIsSpinning(true);
    setCurrentSelected([]);
    setCurrentDrawReason(drawReason);

    // Secuencia de desaceleración (28 pasos ~ 2.6 segundos)
    const totalSteps = 28;
    let step = 0;

    const nextTick = () => {
      step++;
      if (step < totalSteps) {
        const randomPreview = pool[secureRandomInt(pool.length)];
        setRollingName(randomPreview.name);
        playTickSound(440 + (step % 5) * 35);

        const progress = step / totalSteps;
        const delay = Math.round(45 + Math.pow(progress, 2.4) * 240);
        setTimeout(nextTick, delay);
      } else {
        // ¡Revelar seleccionado(s)!
        setRollingName(chosenList[0].name);
        setIsSpinning(false);
        setCurrentSelected(chosenList);
        playRevealFanfare();
        triggerEnaexConfetti();

        const nowStr = new Date().toLocaleTimeString("es-CL", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        setHistory((prev) => {
          const validCount = prev.filter((h) => !h.alAgua).length;
          const newRecords: SelectedRecord[] = chosenList.map((w, idx) => ({
            id: `sel-${Date.now()}-${idx}`,
            order: validCount + idx + 1,
            name: w.name,
            reason: drawReason,
            timestamp: nowStr,
          }));
          return [...newRecords, ...prev];
        });

        if (removeSelectedFromPool) {
          const chosenIds = new Set(chosenList.map((w) => w.id));
          setParticipants((prev) =>
            prev.map((p) =>
              chosenIds.has(p.id) ? { ...p, excluded: true } : p
            )
          );
        }
      }
    };

    nextTick();
  };

  // Marcar el último seleccionado "¡Al agua!" y volver a girar
  const handleAlAgua = () => {
    if (currentSelected.length === 0 || isSpinning) return;
    const lastNames = new Set(currentSelected.map((w) => w.name));

    setHistory((prev) => {
      let marked = 0;
      const updated = prev.map((item) => {
        if (
          marked < currentSelected.length &&
          !item.alAgua &&
          lastNames.has(item.name)
        ) {
          marked++;
          return { ...item, alAgua: true, order: 0 };
        }
        return item;
      });
      let validCounter = 0;
      const reversed = [...updated].reverse().map((item) => {
        if (item.alAgua) return item;
        validCounter++;
        return { ...item, order: validCounter };
      });
      return reversed.reverse();
    });

    setCurrentSelected([]);

    const remainingPool = participants.filter((p) => !p.excluded);
    if (remainingPool.length > 0) {
      runTombolaSpin(remainingPool);
    }
  };

  const handleCopyHistory = async () => {
    if (history.length === 0) return;
    const lines = [
      `🎯 SELECCIONADOS - ${eventTitle.toUpperCase()}`,
      "----------------------------------------",
      ...[...history].reverse().map((h) => {
        if (h.alAgua) {
          return `💧 [Al agua] ${h.name}${h.reason ? ` (${h.reason})` : ""} - ${h.timestamp}`;
        }
        return `#${h.order} ${h.name}${h.reason ? ` — ${h.reason}` : ""} (${h.timestamp})`;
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
      ["N°", "Nombre", "Motivo / Detalle", "Estado", "Hora"],
      ...[...history]
        .reverse()
        .map((h) => [
          h.alAgua ? "-" : String(h.order),
          `"${h.name.replace(/"/g, '""')}"`,
          `"${(h.reason || "").replace(/"/g, '""')}"`,
          h.alAgua ? "Al agua" : "Seleccionado",
          h.timestamp,
        ]),
    ];
    const csvContent =
      "\uFEFF" + rows.map((r) => r.join(";")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `seleccionados-${eventTitle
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
    playRevealFanfare();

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
      {/* Cabecera Corporativa Enaex - Tema Claro */}
      <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Emblema Corporativo ENAEX */}
            <div className="flex h-12 items-center justify-center rounded-2xl bg-[#E30613] px-4 shadow-md shadow-[#E30613]/25">
              <span className="font-display text-lg font-black tracking-wider text-white">
                ENAEX
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#E30613]/25 bg-[#E30613]/10 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#E30613]">
                  Selección Aleatoria Oficial
                </span>
              </div>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                aria-label="Título de la actividad"
                placeholder="Título de la selección o actividad..."
                className="mt-0.5 w-full max-w-md bg-transparent font-display text-xl font-extrabold text-slate-900 placeholder:text-slate-400 focus:border-b-2 focus:border-[#E30613] focus:outline-none sm:text-2xl"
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
                  ? "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/80"
                  : "border-slate-200 bg-white text-slate-400 hover:bg-slate-100"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#E30613]" />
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-200/80"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-[#E30613]" />
              ) : (
                <Maximize2 className="h-4 w-4 text-[#E30613]" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? "Salir" : "Proyectar"}
              </span>
            </button>
          </div>
        </div>

        {/* Pestañas de Modo */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("tombola")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "tombola"
                ? "bg-[#E30613] text-white shadow-md shadow-[#E30613]/25"
                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Award className="h-4 w-4" />
            Tómbola de Seleccionados
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("groups")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "groups"
                ? "bg-[#E30613] text-white shadow-md shadow-[#E30613]/25"
                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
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
        <section className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/50 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#E30613]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Participantes
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[#E30613]/10 px-2.5 py-1 text-xs font-extrabold text-[#E30613]">
                {activePool.length} disponibles
              </span>
              {participants.length !== activePool.length && (
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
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
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E30613] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl bg-[#E30613] px-3.5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#c50510]"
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
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-[#E30613]" />
              Pegar lista (Excel / Teams)
            </button>

            {participants.length > 1 && (
              <button
                type="button"
                onClick={handleRemoveDuplicates}
                title="Eliminar nombres repetidos"
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                Sin duplicados
              </button>
            )}
          </div>

          {/* Listado scrollable de participantes */}
          <div className="mt-4 max-h-[360px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {participants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-bold text-slate-700">
                  La lista está vacía
                </p>
                <p className="mt-1 text-xs text-slate-500">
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
                      ? "border-slate-200/70 bg-slate-100/70 text-slate-400"
                      : "border-slate-200 bg-white text-slate-800 shadow-sm hover:border-slate-300"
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
                      <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Seleccionado
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {p.excluded && (
                      <button
                        type="button"
                        onClick={() => handleToggleParticipantExcluded(p.id)}
                        title="Devolver a la tómbola"
                        className="rounded-lg px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50"
                      >
                        Reingresar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteParticipant(p.id)}
                      title="Quitar de la lista"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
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
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              {participants.some((p) => p.excluded) ? (
                <button
                  type="button"
                  onClick={handleRestoreAllToPool}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                  Reingresar todos
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Guardado automático activo
                </span>
              )}

              <button
                type="button"
                onClick={handleClearParticipants}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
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
              <div className="rounded-3xl border-2 border-[#E30613]/25 bg-white p-5 shadow-xl shadow-slate-200/70 sm:p-7">
                {/* Opciones del tiro */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Tag className="h-3.5 w-3.5 text-[#E30613]" />
                      Motivo o detalle de esta selección (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Turno #1, Actividad, Presentación..."
                      value={reasonLabel}
                      onChange={(e) => setReasonLabel(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E30613] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <UserCheck className="h-3.5 w-3.5 text-[#E30613]" />
                      Seleccionados por giro
                    </label>
                    <select
                      value={selectedPerDraw}
                      onChange={(e) =>
                        setSelectedPerDraw(Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-900 focus:border-[#E30613] focus:bg-white focus:outline-none"
                    >
                      <option value={1}>1 seleccionado</option>
                      <option value={2}>2 seleccionados</option>
                      <option value={3}>3 seleccionados</option>
                      <option value={5}>5 seleccionados</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-700">
                    Descontar seleccionado para que no vuelva a salir
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={removeSelectedFromPool}
                    onClick={() =>
                      setRemoveSelectedFromPool(!removeSelectedFromPool)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                      removeSelectedFromPool ? "bg-[#E30613]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        removeSelectedFromPool
                          ? "translate-x-5"
                          : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* ESCENARIO CENTRAL DE LA TÓMBOLA */}
                <div className="my-6 flex min-h-[240px] flex-col items-center justify-center rounded-3xl border-2 border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100/80 px-5 py-8 text-center shadow-inner">
                  {isSpinning ? (
                    <div className="space-y-3">
                      <span className="inline-block animate-pulse rounded-full bg-[#E30613]/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-[#E30613]">
                        Seleccionando al azar...
                      </span>
                      <div className="my-2 font-display text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">
                        {rollingName}
                      </div>
                    </div>
                  ) : currentSelected.length > 0 ? (
                    <div className="animate-popIn w-full space-y-4">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E30613] text-white shadow-lg shadow-[#E30613]/25">
                        <Award className="h-8 w-8" />
                      </div>
                      <div>
                        <span className="rounded-full border border-[#E30613]/25 bg-[#E30613]/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest text-[#E30613]">
                          {currentSelected.length > 1
                            ? `¡${currentSelected.length} Seleccionados!`
                            : "¡Seleccionado/a!"}
                        </span>
                        {currentDrawReason && (
                          <p className="mt-1.5 text-sm font-bold text-slate-600">
                            📌 {currentDrawReason}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        {currentSelected.map((w) => (
                          <div
                            key={w.id}
                            className="mx-auto max-w-lg rounded-2xl border-2 border-[#E30613] bg-white px-5 py-4 shadow-md"
                          >
                            <p className="font-display text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                              {w.name}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl shadow-sm">
                        🎲
                      </div>
                      <p className="font-display text-xl font-bold text-slate-800 sm:text-2xl">
                        {activePool.length === 0
                          ? "Agrega participantes para comenzar"
                          : `${activePool.length} participante${
                              activePool.length === 1 ? "" : "s"
                            } disponible${
                              activePool.length === 1 ? "" : "s"
                            } en la tómbola`}
                      </p>
                      <p className="text-xs text-slate-500">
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
                    className="flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#E30613] via-[#f01421] to-[#c50510] px-6 py-4 text-lg font-black text-white shadow-lg shadow-[#E30613]/25 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Sparkles className="h-6 w-6" />
                    {isSpinning
                      ? "Seleccionando..."
                      : currentSelected.length > 0
                      ? "¡Seleccionar siguiente!"
                      : "¡GIRAR TÓMBOLA!"}
                  </button>

                  {currentSelected.length > 0 && !isSpinning && (
                    <button
                      type="button"
                      onClick={handleAlAgua}
                      title="Marcar al agua y repetir el giro"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-sky-300 bg-sky-50 px-4 py-4 text-xs font-extrabold text-sky-700 transition hover:bg-sky-100"
                    >
                      <Droplets className="h-4 w-4 text-sky-600" />
                      ¡Al agua!
                    </button>
                  )}
                </div>
              </div>

              {/* Historial de Seleccionados */}
              {history.length > 0 && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[#E30613]" />
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Historial de Seleccionados (
                        {history.filter((h) => !h.alAgua).length})
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyHistory}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                      >
                        {copiedHistory ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              "¿Limpiar historial de seleccionados?"
                            )
                          ) {
                            setHistory([]);
                          }
                        }}
                        className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-red-50 hover:text-red-600"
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
                            ? "border-sky-200 bg-sky-50/70 text-sky-700"
                            : "border-slate-200 bg-slate-50/70 text-slate-900"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {item.alAgua ? (
                            <span className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-700">
                              💧 Al agua
                            </span>
                          ) : (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E30613]/15 text-[11px] font-extrabold text-[#E30613]">
                              #{item.order}
                            </span>
                          )}
                          <div>
                            <span
                              className={`font-extrabold ${
                                item.alAgua ? "line-through" : "text-slate-900"
                              }`}
                            >
                              {item.name}
                            </span>
                            {item.reason && (
                              <span className="ml-2 rounded bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                {item.reason}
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
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setGroupsMode("order")}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                      groupsMode === "order"
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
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
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                    Armar equipos
                  </button>
                </div>

                {groupsMode === "teams" && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700">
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
                      className="w-16 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-center text-sm font-extrabold text-slate-900 focus:border-[#E30613] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={activePool.length < 2}
                onClick={handleGenerateOrderOrTeams}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E30613] px-6 py-4 text-base font-black text-white shadow-md shadow-[#E30613]/25 transition hover:bg-[#c50510] disabled:cursor-not-allowed disabled:opacity-40"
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
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Orden generado ({shuffledOrder.length}):
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderOrTeams}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedTeams ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                        className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E30613]/15 font-extrabold text-[#E30613]">
                          {i + 1}
                        </span>
                        <span className="truncate font-bold text-slate-900">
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
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Equipos formados ({generatedTeams.length}):
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrderOrTeams}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedTeams ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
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
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
                      >
                        <p className="mb-2 border-b border-slate-200 pb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#E30613]">
                          Equipo {idx + 1} ({members.length})
                        </p>
                        <ul className="space-y-1 text-xs text-slate-800">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="animate-popIn w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Pegar lista de participantes
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-600">
              Pega los nombres (uno por línea o separados por coma). Puedes
              copiar directamente una columna de Excel o una lista de Teams.
            </p>

            <textarea
              rows={8}
              autoFocus
              placeholder={
                "Juan Pérez\nCamila Soto\nMatías Rojas\nFrancisca Díaz..."
              }
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              className="mt-3 w-full rounded-2xl border border-slate-300 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E30613] focus:bg-white focus:outline-none"
            />

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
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
