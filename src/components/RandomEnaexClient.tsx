"use client";

import React, { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Users,
  Trash2,
  Plus,
  Copy,
  Check,
  Download,
  RotateCcw,
  Shuffle,
  FileSpreadsheet,
  UserCheck,
  ShieldCheck,
  X,
  AlertCircle,
} from "lucide-react";

const SELECTION_REASON = "Control Alcohol y Drogas";
const STORAGE_KEY = "random_enaex_cad_v2";

interface ParticipantEntry {
  id: string;
  name: string;
  selected: boolean;
}

interface SelectedRecord {
  id: string;
  order: number;
  name: string;
  reason: string;
  timestamp: string;
}

/**
 * Entero aleatorio criptográficamente uniforme en [0, max) usando Web Crypto API.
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
 * Extrae nombres limpios desde una matriz de filas de Excel / CSV.
 */
function extractNamesFromRows(rows: unknown[][]): string[] {
  if (!rows || rows.length === 0) return [];

  const cleanRows = rows
    .map((r) =>
      (Array.isArray(r) ? r : []).map((cell) =>
        cell === null || cell === undefined ? "" : String(cell).trim()
      )
    )
    .filter((r) => r.some((cell) => cell.length > 0));

  if (cleanRows.length === 0) return [];

  // Detectar si la primera fila es un encabezado
  const firstRowLower = cleanRows[0].map((c) => c.toLowerCase());
  const headerKeywords = [
    "nombre",
    "nombres",
    "participante",
    "participantes",
    "trabajador",
    "colaborador",
    "funcionario",
    "persona",
    "personal",
    "apellido",
    "apellidos",
    "rut",
    "dni",
    "id",
    "n°",
    "nro",
  ];

  const hasHeader = firstRowLower.some((cell) =>
    headerKeywords.some(
      (kw) => cell === kw || cell.startsWith(`${kw} `) || cell.endsWith(` ${kw}`)
    )
  );

  let nameColIdx = -1;
  let lastNameColIdx = -1;

  if (hasHeader) {
    nameColIdx = firstRowLower.findIndex((c) =>
      ["nombre", "nombres", "colaborador", "trabajador", "participante"].some(
        (kw) => c.includes(kw)
      )
    );
    lastNameColIdx = firstRowLower.findIndex(
      (c, idx) => idx !== nameColIdx && c.includes("apellido")
    );
  }

  const dataRows = hasHeader ? cleanRows.slice(1) : cleanRows;
  const extracted: string[] = [];

  for (const row of dataRows) {
    let fullName = "";

    if (nameColIdx >= 0) {
      const first = row[nameColIdx] || "";
      const last = lastNameColIdx >= 0 ? row[lastNameColIdx] || "" : "";
      fullName = `${first} ${last}`.trim();
    } else {
      // Si no hay columna "nombre" explícita, tomar la primera celda con letras (evitando columnas de solo números/índice)
      const firstTextCell = row.find((cell) => /[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(cell));
      fullName = (firstTextCell || row.find((c) => c.length > 0) || "").trim();
    }

    if (fullName.length > 0) {
      extracted.push(fullName);
    }
  }

  return extracted;
}

export function RandomEnaexClient() {
  const [participants, setParticipants] = useState<ParticipantEntry[]>([]);
  const [singleName, setSingleName] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Estado del sorteo (siempre 1 seleccionado, sin repetir)
  const [isSpinning, setIsSpinning] = useState(false);
  const [rollingName, setRollingName] = useState<string>("");
  const [lastSelected, setLastSelected] = useState<SelectedRecord | null>(null);
  const [history, setHistory] = useState<SelectedRecord[]>([]);
  const [copiedHistory, setCopiedHistory] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedRef = useRef(false);

  // Cargar sesión local
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.participants)) {
          setParticipants(parsed.participants);
        }
        if (Array.isArray(parsed.history)) {
          setHistory(parsed.history);
          if (parsed.history.length > 0) {
            setLastSelected(parsed.history[0]);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  // Persistir sesión local
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ participants, history })
      );
    } catch {
      // ignore
    }
  }, [participants, history]);

  const availablePool = participants.filter((p) => !p.selected);

  // Agregar nombres evitando duplicados exactos
  const appendUniqueParticipants = (rawNames: string[], sourceLabel?: string) => {
    const cleaned = rawNames
      .map((n) => n.replace(/\s+/g, " ").trim())
      .filter((n) => n.length > 0);

    if (cleaned.length === 0) return;

    let addedCount = 0;
    setParticipants((prev) => {
      const existingLower = new Set(
        prev.map((item) => item.name.toLowerCase())
      );
      const next = [...prev];

      cleaned.forEach((name, idx) => {
        const key = name.toLowerCase();
        if (!existingLower.has(key)) {
          existingLower.add(key);
          addedCount++;
          next.push({
            id: `p-${Date.now()}-${idx}-${Math.random()
              .toString(36)
              .slice(2, 7)}`,
            name,
            selected: false,
          });
        }
      });

      return next;
    });

    if (sourceLabel) {
      setTimeout(() => {
        setStatusMessage(
          addedCount > 0
            ? `Se cargaron ${addedCount} participante(s) desde ${sourceLabel}.`
            : `Todos los nombres de ${sourceLabel} ya estaban en la lista.`
        );
      }, 30);
    }
  };

  // Agregar manual (soporta 1 nombre o pegar varios separados por línea/coma)
  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const parts = singleName
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length === 0) return;
    appendUniqueParticipants(parts);
    setSingleName("");
  };

  // Cargar archivo Excel (.xlsx, .xls, .csv)
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setStatusMessage("El archivo Excel no contiene hojas con datos.");
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
      });

      const names = extractNamesFromRows(rows);
      if (names.length === 0) {
        setStatusMessage(
          "No se encontraron nombres válidos en el archivo seleccionado."
        );
        return;
      }

      appendUniqueParticipants(names, file.name);
    } catch {
      setStatusMessage(
        "No se pudo leer el archivo. Asegúrate de subir un Excel (.xlsx, .xls) o .csv válido."
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const handleResetSelectionStatus = () => {
    if (
      !window.confirm(
        "¿Habilitar nuevamente a todos los participantes y limpiar los seleccionados actuales?"
      )
    ) {
      return;
    }
    setParticipants((prev) => prev.map((p) => ({ ...p, selected: false })));
    setHistory([]);
    setLastSelected(null);
    setStatusMessage(null);
  };

  const handleClearAll = () => {
    if (
      !window.confirm(
        "¿Eliminar toda la lista de participantes y el registro de seleccionados?"
      )
    ) {
      return;
    }
    setParticipants([]);
    setHistory([]);
    setLastSelected(null);
    setStatusMessage(null);
  };

  // Realizar selección aleatoria: SIEMPRE 1 seleccionado, SIN repetir
  const handleSelectOne = () => {
    if (availablePool.length === 0 || isSpinning) return;
    setStatusMessage(null);

    const chosenIndex = secureRandomInt(availablePool.length);
    const chosenParticipant = availablePool[chosenIndex];

    setIsSpinning(true);

    const totalSteps = 22;
    let step = 0;

    const tick = () => {
      step++;
      if (step < totalSteps) {
        const preview = availablePool[secureRandomInt(availablePool.length)];
        setRollingName(preview.name);
        const progress = step / totalSteps;
        const delay = Math.round(45 + Math.pow(progress, 2.2) * 180);
        setTimeout(tick, delay);
      } else {
        const nowStr = new Date().toLocaleString("es-CL", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        const record: SelectedRecord = {
          id: `sel-${Date.now()}`,
          order: history.length + 1,
          name: chosenParticipant.name,
          reason: SELECTION_REASON,
          timestamp: nowStr,
        };

        setRollingName(chosenParticipant.name);
        setIsSpinning(false);
        setLastSelected(record);
        setHistory((prev) => [record, ...prev]);

        // Descontar automáticamente para no repetir seleccionados
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === chosenParticipant.id ? { ...p, selected: true } : p
          )
        );
      }
    };

    tick();
  };

  // Exportar historial a Excel (.xlsx)
  const handleExportExcel = () => {
    if (history.length === 0) return;
    const ordered = [...history].reverse();
    const data = ordered.map((item) => ({
      "N°": item.order,
      Seleccionado: item.name,
      Motivo: item.reason,
      "Fecha y Hora": item.timestamp,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Seleccionados");
    XLSX.writeFile(workbook, "seleccion-control-alcohol-y-drogas-enaex.xlsx");
  };

  const handleCopyResults = async () => {
    if (history.length === 0) return;
    const lines = [
      `ENAEX - ${SELECTION_REASON.toUpperCase()}`,
      "----------------------------------------",
      ...[...history]
        .reverse()
        .map(
          (h) => `${h.order}. ${h.name} | ${h.reason} (${h.timestamp})`
        ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedHistory(true);
      setTimeout(() => setCopiedHistory(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Encabezado Institucional Enaex */}
      <header className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm sm:flex-row">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/enaex-logo.png"
            alt="Enaex"
            className="h-10 w-auto object-contain sm:h-12"
          />
          <div className="hidden h-9 w-px bg-slate-200 sm:block" />
          <div className="text-center sm:text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#E30613]">
              Sistema de Selección Aleatoria
            </p>
            <h1 className="text-lg font-extrabold text-[#38414A] sm:text-xl">
              {SELECTION_REASON}
            </h1>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#38414A]">
          <ShieldCheck className="h-4 w-4 text-[#E30613]" />
          Sin repetición • 1 por sorteo
        </span>
      </header>

      {/* Bloque Principal Sencillo en 2 Columnas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Columna 1: Participantes (Cargar Excel y/o Agregar) */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#E30613]" />
              <h2 className="text-base font-extrabold text-[#38414A]">
                Participantes
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#38414A]">
              {availablePool.length} disponibles / {participants.length} total
            </span>
          </div>

          {/* Botón Cargar Excel */}
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-extrabold text-[#38414A] transition hover:border-[#E30613] hover:bg-[#E30613]/5 hover:text-[#E30613]"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Cargar archivo Excel (.xlsx, .xls, .csv)
            </button>
          </div>

          {/* Input Agregar Participante Manual */}
          <form onSubmit={handleAddManual} className="mt-3 flex gap-2">
            <input
              type="text"
              placeholder="Agregar nombre manualmente..."
              value={singleName}
              onChange={(e) => setSingleName(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#38414A] placeholder:text-slate-400 focus:border-[#E30613] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl bg-[#38414A] px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </button>
          </form>

          {statusMessage && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E30613]" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Lista de participantes */}
          <div className="mt-4 max-h-[340px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {participants.length === 0 ? (
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Carga una nómina en Excel o agrega participantes manualmente
                para iniciar la selección.
              </div>
            ) : (
              participants.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    p.selected
                      ? "border-slate-200/70 bg-slate-100 text-slate-400"
                      : "border-slate-200 bg-white text-[#38414A]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 font-mono text-[11px] text-slate-400">
                      {idx + 1}.
                    </span>
                    <span
                      className={`truncate font-semibold ${
                        p.selected ? "line-through" : ""
                      }`}
                    >
                      {p.name}
                    </span>
                    {p.selected && (
                      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        Ya seleccionado
                      </span>
                    )}
                  </div>

                  {!p.selected && (
                    <button
                      type="button"
                      onClick={() => handleDeleteParticipant(p.id)}
                      title="Quitar participante"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-[#E30613]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {participants.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              {participants.some((p) => p.selected) ? (
                <button
                  type="button"
                  onClick={handleResetSelectionStatus}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reiniciar sorteo
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vaciar nómina
              </button>
            </div>
          )}
        </section>

        {/* Columna 2: Selección Aleatoria + Registro */}
        <section className="space-y-6 lg:col-span-7">
          {/* Tarjeta de Selección Individual */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Motivo de Selección
                </p>
                <p className="text-sm font-extrabold text-[#38414A]">
                  {SELECTION_REASON}
                </p>
              </div>
              <span className="rounded-lg bg-[#E30613]/10 px-2.5 py-1 text-xs font-extrabold text-[#E30613]">
                1 Seleccionado
              </span>
            </div>

            {/* Visor Central del Resultado */}
            <div className="my-6 flex min-h-[210px] flex-col items-center justify-center rounded-2xl border-2 border-slate-200 bg-slate-50 px-6 py-8 text-center">
              {isSpinning ? (
                <div className="space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-[#E30613]">
                    Seleccionando aleatoriamente...
                  </p>
                  <p className="text-2xl font-black text-[#38414A] sm:text-4xl">
                    {rollingName}
                  </p>
                </div>
              ) : lastSelected ? (
                <div className="animate-popIn w-full space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E30613] text-white shadow-sm">
                    <UserCheck className="h-6 w-6" />
                  </div>
                  <p className="text-xs font-extrabold uppercase tracking-widest text-[#E30613]">
                    Persona Seleccionada (#{lastSelected.order})
                  </p>
                  <div className="mx-auto max-w-md rounded-xl border-2 border-[#E30613] bg-white px-5 py-4 shadow-sm">
                    <p className="text-2xl font-black text-[#38414A] sm:text-3xl">
                      {lastSelected.name}
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-slate-500">
                    {lastSelected.reason} • {lastSelected.timestamp}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-lg font-extrabold text-[#38414A]">
                    {availablePool.length === 0
                      ? participants.length > 0
                        ? "Todos los participantes ya fueron seleccionados"
                        : "Sin participantes cargados"
                      : `${availablePool.length} participante${
                          availablePool.length === 1 ? "" : "s"
                        } disponible${
                          availablePool.length === 1 ? "" : "s"
                        } para sorteo`}
                  </p>
                  <p className="text-xs text-slate-500">
                    Presiona el botón inferior para seleccionar 1 persona al
                    azar
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={availablePool.length === 0 || isSpinning}
              onClick={handleSelectOne}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#E30613] px-6 py-4 text-base font-extrabold text-white shadow-md shadow-[#E30613]/20 transition hover:bg-[#c50510] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Shuffle className="h-5 w-5" />
              {isSpinning
                ? "Seleccionando..."
                : "Seleccionar 1 Participante al Azar"}
            </button>
          </div>

          {/* Registro de Seleccionados */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-extrabold text-[#38414A]">
                  Registro de Seleccionados ({history.length})
                </h3>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyResults}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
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
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    Exportar Excel
                  </button>
                </div>
              </div>

              <div className="mt-3 max-h-60 divide-y divide-slate-100 overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E30613]/10 font-extrabold text-[#E30613]">
                        {item.order}
                      </span>
                      <div>
                        <p className="font-extrabold text-[#38414A]">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.reason}
                        </p>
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
        </section>
      </div>
    </div>
  );
}
