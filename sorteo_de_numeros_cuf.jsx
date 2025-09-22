import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * Sorteo de Números – Club Unión Florida (Básquet femenino U11)
 * --------------------------------------------------------------
 * Cambio solicitado: **al agregar un participante se le asigna un número** de inmediato.
 * El sorteo luego elige un **número ya asignado** (no un participante FIFO) y así determina el ganador.
 *
 * Detalles clave del nuevo flujo:
 * - Universo de números (por defecto 1–500).
 * - Al agregar participante => se le asigna automáticamente un número disponible del universo.
 * - El botón "¡Sortear!" elige entre los **números asignados que aún no ganaron**.
 * - El historial registra "número + participante" ganador sin modificar la cola de participantes.
 * - Exportar/Copy incluyen nombre, apellido, teléfono y su número.
 * - Barra de progreso muestra progreso de **números ganadores** respecto de los **asignados**.
 */

const CLUB_RED = "#b91c1c";  // rojo UF
const CLUB_RED_DARK = "#991b1b";
const CLUB_BLUE = "#1e3a8a"; // azul UF

// Utilidades puras (facilita testeo)
function buildUniverse(min, max) {
  const lo = Number(min);
  const hi = Number(max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  const a = Math.min(lo, hi);
  const b = Math.max(lo, hi);
  if (a === b) return [a];
  const out = [];
  for (let n = a; n <= b; n++) out.push(n);
  return out;
}

function diff(aArr, bArr) {
  // elementos en a que no están en b
  const b = new Set(bArr);
  return aArr.filter((x) => !b.has(x));
}

function randFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function SorteoUFU11() {
  // Estado principal
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(500);
  const [current, setCurrent] = useState("");
  const [history, setHistory] = useState([]); // [{numero, participante:{nombre,apellido,telefono,numero}}]
  const [participants, setParticipants] = useState([]); // [{nombre,apellido,telefono,numero}]
  const [err, setErr] = useState("");
  const [spinning, setSpinning] = useState(false);

  // Logo configurable (por defecto /cuf.png); se oculta si falla
  const [logoUrl, setLogoUrl] = useState("/cuf.png");
  const [logoOk, setLogoOk] = useState(true);

  // Refs para animación
  const timerRef = useRef(null);

  // Derivados
  const universe = useMemo(() => buildUniverse(min, max), [min, max]);
  const assignedNumbers = useMemo(() => participants.map((p) => p.numero), [participants]);
  const winnersNumbers = useMemo(() => history.map((h) => h.numero), [history]);
  const drawPool = useMemo(() => diff(assignedNumbers, winnersNumbers), [assignedNumbers, winnersNumbers]);

  // Progreso: ganadores vs asignados (no vs universo)
  const usedCount = winnersNumbers.length;
  const baseCount = Math.max(assignedNumbers.length, 1);
  const progressPct = Math.round((usedCount / baseCount) * 100);

  // Acciones
  function stopSpin() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setSpinning(false);
  }

  function handleDraw() {
    if (!assignedNumbers.length) {
      setErr("No hay participantes con número asignado.");
      return;
    }
    if (!drawPool.length) {
      setErr("Todos los números asignados ya ganaron.");
      return;
    }
    setErr("");
    setSpinning(true);

    const start = Date.now();
    const dur = 2200 + Math.random() * 600; // 2.2–2.8s

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const pool = drawPool.length ? drawPool : assignedNumbers;
      const temp = randFrom(pool);
      setCurrent(String(temp));

      if (Date.now() - start > dur) {
        stopSpin();
        const finalPool = drawPool.length ? drawPool : assignedNumbers;
        const chosen = randFrom(finalPool);
        const participante = participants.find((p) => p.numero === chosen) || {
          nombre: "N/A",
          apellido: "",
          telefono: "",
          numero: chosen,
        };
        setCurrent(String(chosen));
        setHistory((h) => [{ numero: chosen, participante }, ...h]);
      }
    }, 60);
  }

  function handleReset() {
    stopSpin();
    setCurrent("—");
    setHistory([]);
    setParticipants([]);
    setErr("");
  }

  function handleCopyWinners() {
    const text = history
      .slice()
      .reverse()
      .map(
        (h, i) => `${i + 1};${h.numero};${h.participante.nombre} ${h.participante.apellido};${h.participante.telefono}`
      )
      .join("\n");
    navigator.clipboard
      .writeText(text)
      .catch(() => setErr("No se pudo copiar al portapapeles."));
  }

  function handleCSVWinners() {
    const rows = ["#;Numero;Participante;Telefono"]; // ; separated (latam-friendly)
    history
      .slice()
      .reverse()
      .forEach((h, i) => {
        rows.push(
          `${i + 1};${h.numero};${h.participante.nombre} ${h.participante.apellido};${h.participante.telefono}`
        );
      });
    const csv = rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ganadores_uf_u11.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function handleCSVParticipants() {
    const rows = ["Numero;Nombre;Apellido;Telefono"]; // export de padrón
    participants
      .slice()
      .sort((a, b) => a.numero - b.numero)
      .forEach((p) => {
        rows.push(`${p.numero};${p.nombre};${p.apellido};${p.telefono}`);
      });
    const csv = rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "padron_participantes_uf_u11.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function firstAvailableNumber() {
    const used = new Set(assignedNumbers);
    for (const n of universe) {
      if (!used.has(n)) return n;
    }
    return null;
  }

  function addParticipant({ nombre, apellido, telefono }) {
    const numero = firstAvailableNumber();
    if (numero == null) {
      setErr("No quedan números disponibles para asignar en el rango.");
      return;
    }
    setErr("");
    setParticipants((ps) => [...ps, { nombre, apellido, telefono, numero }]);
  }

  // Tests ligeros (se ven en consola)
  useEffect(() => {
    const results = [];

    // Test 1: universo básico
    const u1 = buildUniverse(1, 3);
    results.push({ name: "universe 1..3", pass: JSON.stringify(u1) === JSON.stringify([1, 2, 3]) });

    // Test 2: min > max (se invierte internamente)
    const u2 = buildUniverse(5, 3);
    results.push({ name: "universe 5..3 => 3..5", pass: JSON.stringify(u2) === JSON.stringify([3, 4, 5]) });

    // Test 3: asignación primer disponible
    const u3 = [1, 2, 3, 4];
    const used = [1, 2];
    const expected = 3;
    const fa = (() => {
      const st = new Set(used);
      for (const n of u3) { if (!st.has(n)) return n; }
      return null;
    })();
    results.push({ name: "firstAvailableNumber", pass: fa === expected });

    // Test 4: pool de sorteo = asignados - ganadores
    const assigned = [10, 11, 12];
    const winners = [11];
    const pool = diff(assigned, winners);
    results.push({ name: "drawPool", pass: JSON.stringify(pool) === JSON.stringify([10, 12]) });

    // Reporte
    const allPass = results.every((r) => r.pass);
    // eslint-disable-next-line no-console
    console.table(results);
    if (!allPass) {
      // eslint-disable-next-line no-console
      console.warn("Algunos tests fallaron; revisá las utilidades.");
    }
  }, []);

  return (
    <div className="min-h-[100vh] w-full bg-slate-50">
      {/* Header con colores del club */}
      <header
        className="w-full shadow"
        style={{ background: CLUB_RED, color: "white" }}
      >
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-4">
          {logoOk && (
            <img
              src={logoUrl}
              alt="Logo Unión Florida"
              className="h-16 w-auto rounded bg-white/90 p-1"
              onError={() => setLogoOk(false)}
            />
          )}
          <div className="flex-1">
            <h1 className="text-2xl font-bold tracking-tight">Sorteo de Números</h1>
            <p className="opacity-90">Básquet femenino U11 • Club Unión Florida</p>
          </div>
          {/* Campo editable para la ruta del logo */}
          <div className="hidden md:flex items-center gap-2">
            <input
              className="rounded-xl px-3 py-2 text-sm text-slate-800"
              placeholder="URL del logo (opcional)"
              value={logoUrl}
              onChange={(e) => {
                setLogoUrl(e.target.value);
                setLogoOk(true);
              }}
            />
            <button
              className="px-3 py-2 rounded-xl font-semibold"
              style={{ background: CLUB_BLUE, color: "white" }}
              onClick={() => setLogoOk(true)}
            >
              Cargar
            </button>
          </div>
        </div>
      </header>

      {/* Contenido */}
      <main className="max-w-6xl mx-auto px-4 py-6 grid gap-4 md:grid-cols-3">
        {/* Controles */}
        <section className="bg-white rounded-2xl shadow p-4">
          <h2 className="font-semibold mb-3">Controles</h2>
          <label className="block text-sm text-slate-600 mb-1">Mínimo</label>
          <input
            data-testid="min-input"
            type="number"
            className="w-full rounded-xl border p-2 mb-3"
            value={min}
            onChange={(e) => setMin(Number(e.target.value))}
          />
          <label className="block text-sm text-slate-600 mb-1">Máximo</label>
          <input
            data-testid="max-input"
            type="number"
            className="w-full rounded-xl border p-2 mb-3"
            value={max}
            onChange={(e) => setMax(Number(e.target.value))}
          />
          <div className="text-sm text-slate-600 mb-2">
            Números asignados: {assignedNumbers.length} • Ganadores: {winnersNumbers.length}
          </div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden" title="Ganadores/Asignados">
            <div
              className="h-2"
              style={{ width: `${progressPct}%`, background: CLUB_RED_DARK }}
            />
          </div>
          {err && (
            <div className="mt-3 p-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">
              {err}
            </div>
          )}
        </section>

        {/* Panel principal */}
        <section className="md:col-span-2 bg-white rounded-2xl shadow p-4 flex flex-col items-center justify-center gap-4">
          <div
            className={`text-7xl md:text-8xl font-black tracking-tight select-none ${
              spinning ? "animate-pulse" : ""
            }`}
            style={{ color: CLUB_BLUE }}
            data-testid="current-number"
          >
            {current || "—"}
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleDraw}
              disabled={spinning}
              className="px-5 py-3 rounded-2xl shadow font-semibold disabled:opacity-50"
              style={{ background: CLUB_RED, color: "white" }}
              data-testid="draw-btn"
            >
              {spinning ? "Girando..." : "¡Sortear!"}
            </button>
            <button
              onClick={handleReset}
              disabled={spinning}
              className="px-5 py-3 rounded-2xl shadow font-semibold"
              style={{ background: CLUB_BLUE, color: "white" }}
              data-testid="reset-btn"
            >
              Resetear
            </button>
          </div>
        </section>

        {/* Participantes */}
        <section className="bg-white rounded-2xl shadow p-4">
          <h2 className="font-semibold mb-3">Participantes</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
            <input
              className="rounded-xl border p-2"
              placeholder="Nombre"
              id="nombre"
            />
            <input
              className="rounded-xl border p-2"
              placeholder="Apellido"
              id="apellido"
            />
            <input
              className="rounded-xl border p-2"
              placeholder="Teléfono / WhatsApp"
              id="telefono"
            />
          </div>
          <button
            className="px-4 py-2 rounded-xl font-semibold mb-3"
            style={{ background: CLUB_BLUE, color: "white" }}
            onClick={() => {
              const nombre = document.getElementById("nombre").value.trim();
              const apellido = document.getElementById("apellido").value.trim();
              const telefono = document.getElementById("telefono").value.trim();
              if (!nombre || !apellido || !telefono) {
                setErr("Ingresá nombre, apellido y teléfono.");
                return;
              }
              addParticipant({ nombre, apellido, telefono });
              document.getElementById("nombre").value = "";
              document.getElementById("apellido").value = "";
              document.getElementById("telefono").value = "";
            }}
          >
            Agregar participante (asigna número)
          </button>
          <div className="h-56 overflow-auto border rounded-xl p-2">
            {participants.length === 0 ? (
              <p className="text-sm text-slate-500 p-2">Sin participantes cargados.</p>
            ) : (
              <ol className="text-sm space-y-1">
                {participants
                  .slice()
                  .sort((a, b) => a.numero - b.numero)
                  .map((p, i) => (
                    <li
                      key={`${p.telefono}-${i}`}
                      className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-slate-50"
                    >
                      <span className="text-slate-700">
                        <b>#{p.numero}</b> — {p.nombre} {p.apellido} · {p.telefono}
                      </span>
                    </li>
                  ))}
              </ol>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <button onClick={handleCSVParticipants} className="text-sm px-3 py-1.5 rounded-xl" style={{ background: "#f1f5f9" }}>Exportar padrón</button>
          </div>
        </section>

        {/* Historial (ganadores) */}
        <section className="bg-white rounded-2xl shadow p-4 md:col-span-2">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Ganadores</h2>
            <div className="flex gap-2">
              <button
                onClick={handleCSVWinners}
                className="text-sm px-3 py-1.5 rounded-xl"
                style={{ background: "#f1f5f9" }}
              >
                Exportar CSV
              </button>
              <button
                onClick={handleCopyWinners}
                className="text-sm px-3 py-1.5 rounded-xl"
                style={{ background: "#f1f5f9" }}
              >
                Copiar
              </button>
            </div>
          </div>
          <div className="h-72 overflow-auto border rounded-xl p-2">
            {history.length === 0 ? (
              <p className="text-sm text-slate-500 p-2">Sin sorteos aún.</p>
            ) : (
              <ol className="text-sm space-y-1">
                {history.map((h, i) => (
                  <li
                    key={`${h.numero}-${i}`}
                    className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-slate-50"
                  >
                    <span className="text-slate-700"><b>#{h.numero}</b></span>
                    <span className="text-xs text-slate-600">
                      {h.participante?.nombre} {h.participante?.apellido} · {h.participante?.telefono}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </main>

      <footer className="max-w-6xl mx-auto px-4 pb-6 text-xs text-slate-500">
        Consejo: cargá participantes para asignarles un número; el sorteo elige entre números ya asignados y no repetirá ganadores.
      </footer>
    </div>
  );
}
