// ---------------------------------------------------------------------------
// Pestaña "Personalizados" del admin: las páginas hechas a medida (cuentos y lo
// que venga después), cada una con su QR, su link y su botón para verla.
//
// La lista se arma sola con scripts/personalizados.mjs a partir de las carpetas
// public/cuentos/ y public/personalizados/.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { PERSONALIZADOS } from '../../personalizados';
import { SITIO } from '../../recuerdos';

const EMOJIS = { Cuento: '📖', Invitación: '💌', Video: '🎬' };
const emojiDe = (tipo) => EMOJIS[tipo] || '🎁';

const TIPOS = [...new Set(PERSONALIZADOS.map((p) => p.tipo))];

/** Para buscar sin importar tildes ni mayúsculas: "alvaro" encuentra "Álvaro". */
const simple = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const urlDe = (p) => `${SITIO}${p.ruta}`;

export default function AdminPersonalizados() {
  const [filtro, setFiltro] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState('');
  const [qrs, setQrs] = useState({});               // { id: dataURL }

  useEffect(() => {
    let vivo = true;
    Promise.all(PERSONALIZADOS.map(async (p) => [
      p.id,
      await QRCode.toDataURL(urlDe(p), { margin: 1, width: 560, errorCorrectionLevel: 'Q' }),
    ])).then((pares) => { if (vivo) setQrs(Object.fromEntries(pares)); });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!aviso) return undefined;
    const reloj = setTimeout(() => setAviso(''), 2500);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const visibles = useMemo(() => {
    const q = simple(busqueda.trim());
    return PERSONALIZADOS.filter((p) =>
      (filtro === 'todos' || p.tipo === filtro)
      && (!q || [p.titulo, p.para, p.tipo, p.ruta].some((v) => simple(v).includes(q))));
  }, [filtro, busqueda]);

  const copiarLink = async (p) => {
    try { await navigator.clipboard.writeText(urlDe(p)); setAviso('Link copiado ✓'); }
    catch { setAviso(urlDe(p)); }
  };

  return (
    <div className="space-y-6">

      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        <p className="font-bold text-gray-900">Personalizados</p>
        <p className="text-sm text-gray-500">
          {PERSONALIZADOS.length} {PERSONALIZADOS.length === 1 ? 'página hecha' : 'páginas hechas'} a medida
        </p>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {['todos', ...TIPOS].map((id) => (
          <button key={id} onClick={() => setFiltro(id)}
                  className={`px-4 py-2 font-bold rounded-xl text-sm transition ${filtro === id ? 'bg-rose-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
            {id === 'todos' ? 'Todos' : `${emojiDe(id)} ${id}`}
          </button>
        ))}
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
               placeholder="Buscar por nombre o título"
               aria-label="Buscar por nombre o título"
               className="sm:ml-auto px-4 py-2 border border-gray-200 rounded-xl w-full sm:w-72" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((p) => (
          <div key={p.id} className="bg-white border border-gray-200 rounded-2xl p-4 flex gap-4">
            <div className="flex-none">
              {qrs[p.id]
                ? <img src={qrs[p.id]} alt={`QR de ${p.titulo}`} className="w-24 h-24 rounded-lg border border-gray-100" />
                : <div className="w-24 h-24 rounded-lg bg-gray-100 animate-pulse" />}
            </div>

            <div className="min-w-0 flex-1">
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                {emojiDe(p.tipo)} {p.tipo}
              </span>
              <p className="font-bold text-gray-900 leading-snug mt-1">{p.para || p.titulo}</p>
              {p.para && <p className="text-sm text-gray-500 leading-snug">{p.titulo}</p>}

              <div className="flex flex-wrap gap-1.5 mt-3 text-xs">
                <a href={p.ruta} target="_blank" rel="noopener noreferrer"
                   className="px-3 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-700 font-medium">Ver</a>
                <button onClick={() => copiarLink(p)}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium">Copiar link</button>
                {qrs[p.id] && (
                  <a href={qrs[p.id]} download={`qr-${p.id.replace('/', '-')}.png`}
                     className="px-3 py-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-medium">QR</a>
                )}
              </div>
            </div>
          </div>
        ))}

        {!visibles.length && (
          <p className="text-gray-500 col-span-full py-12 text-center">
            {PERSONALIZADOS.length ? 'No hay nada con esa búsqueda.' : 'Todavía no hay páginas personalizadas.'}
          </p>
        )}
      </div>

      {aviso && (
        <div role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] rounded-xl px-4 py-2.5 text-sm font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-lg break-all">
          {aviso}
        </div>
      )}
    </div>
  );
}
