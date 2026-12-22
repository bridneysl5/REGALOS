// ---------------------------------------------------------------------------
// La página que ve el cliente al escanear el QR:  momentos365.com/momento/A7K2
//
// Mantiene presionada la maceta, brota la flor y cuando florece aparecen sus
// fotos con la canción. Abajo, discreta, la marca Momentos 365 con el botón
// para pedir el suyo.
//
// Temáticas: flores (maceta), hotwheels (carro) y graduacion (infantil: se
// pinta un arcoíris, el birrete sale volando y llueve confeti de colores).
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react';
import { obtenerMomento } from '../recuerdos';
import { cancionPorId } from '../musica';
import { urlWhatsApp, registrarPedidoWeb } from '../whatsapp';

const WHATSAPP = '51916098803';
const SITIO = 'https://momentos365.com';

// --- geometría de las flores ------------------------------------------------
const PETALO_PUNTA = 'M0,-24 C 22,-46 20,-92 0,-108 C -20,-92 -22,-46 0,-24 Z';
const RUTA_TALLO = 'M0,-10 C -16,-70 14,-150 0,-232';
const HOJA = 'M0,0 C 26,-10 56,-4 66,16 C 40,30 10,22 0,0 Z';
const ANCLAS = [[0.30, 1, 150], [0.52, -1, -16], [0.74, 1, 166]];

const corona = (n, relleno, giro, clave) =>
  Array.from({ length: n }, (_, i) => (
    <path key={`${clave}${i}`} d={PETALO_PUNTA} fill={relleno}
          transform={`rotate(${giro + i * (360 / n)})`} />
  ));

const semillas = Array.from({ length: 30 }, (_, i) => {
  const a = i * 2.399963;
  const r = 4.6 * Math.sqrt(i) * 1.5;
  return { cx: +(Math.cos(a) * r).toFixed(1), cy: +(Math.sin(a) * r).toFixed(1) };
});

const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

// --- graduación infantil: arcoíris que se pinta, birrete y diploma ----------
const ARCOIRIS = ['#FF6B9A', '#FFA94D', '#FFD43B', '#69DB7C', '#74C0FC', '#B197FC'];
const radioArco = (i) => 140 - i * 13;
const arco = (r) => `M${-r},30 A${r},${r} 0 0 1 ${r},30`;
// [x, y, avance en que aparece, color]
const ESTRELLAS_GRAD = [
  [-140, -112, 0.12, '#FFD43B'], [142, -116, 0.3, '#FF6B9A'], [-150, -42, 0.5, '#B197FC'],
  [150, -48, 0.68, '#69DB7C'], [0, -130, 0.86, '#FFA94D'],
];
const estrellaPath = (r) => Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2;
  const rr = i % 2 ? r * 0.48 : r;
  return `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`;
}).join(' ') + ' Z';
const ESTRELLA = estrellaPath(11);

// Colores de la graduación. Mismo diseño; solo cambia la paleta.
const PALETA_NINA = {
  arco: ARCOIRIS, gorro: '#FF6B9A', gorroOscuro: '#E8457A', lazo: '#FF6B9A', lazoOscuro: '#E8457A',
  sombra: 'rgba(255,107,154,.16)', estrellas: ESTRELLAS_GRAD.map((e) => e[3]),
  confeti: ['255,107,154', '255,169,77', '255,212,59', '105,219,124', '116,192,252', '177,151,252'],
  confetiEstrella: ['255,212,59', '255,107,154'],
};
const PALETA_NINO = {
  arco: ['#FF6B6B', '#FFA94D', '#FFD43B', '#69DB7C', '#4DC3FF', '#38D9A9'],
  gorro: '#3AA6FF', gorroOscuro: '#1C86E0', lazo: '#FF7A45', lazoOscuro: '#E85D2A',
  sombra: 'rgba(58,166,255,.16)', estrellas: ['#FFD43B', '#3AA6FF', '#69DB7C', '#FFA94D', '#FF6B6B'],
  confeti: ['58,166,255', '255,169,77', '255,212,59', '105,219,124', '77,195,255', '255,107,107'],
  confetiEstrella: ['255,212,59', '58,166,255'],
};
// Álbumes de graduación que van con colores de niño (además de los que
// tengan colores: 'nino' guardado en Firebase).
const GRAD_NINO = new Set(['KPMJ']);

const Nube = ({ x, y, s = 1, sombra = 'rgba(255,107,154,.16)' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <ellipse cx="0" cy="17" rx="38" ry="5" fill={sombra} />
    <circle cx="-19" cy="3" r="15" fill="#fff" />
    <circle cx="1" cy="-7" r="19" fill="#fff" />
    <circle cx="21" cy="3" r="14" fill="#fff" />
    <rect x="-34" y="2" width="68" height="14" rx="7" fill="#fff" />
  </g>
);

const ESTILOS = `
.m365-momento{
  --noche:#0E0509; --superficie:#200C12; --sol:#FFD24A; --sol-claro:#FFE9A8;
  --ambar:#E39B12; --crema:#F6EEDC; --crema-60:rgba(246,238,220,.62);
  --crema-30:rgba(246,238,220,.26);
  --display:"Bodoni Moda","Didot",Georgia,serif;
  --texto:"Karla","Helvetica Neue",Arial,sans-serif;
  position:fixed; inset:0; z-index:60; overflow-y:auto; overscroll-behavior:contain;
  background:
    radial-gradient(120% 80% at 50% -10%, #3A0D18 0%, rgba(58,13,24,0) 60%),
    radial-gradient(90% 60% at 10% 110%, #2C0910 0%, rgba(44,9,16,0) 70%),
    var(--noche);
  color:var(--crema); font-family:var(--texto); font-weight:300; line-height:1.6;
  -webkit-font-smoothing:antialiased;
}
.m365-momento *{box-sizing:border-box}
.m365-lienzo-petalos{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.m365-marco{
  position:relative; display:flex; flex-direction:column; min-height:100%;
  max-width:980px; margin:0 auto; padding-inline:18px;
  padding-block:calc(16px + env(safe-area-inset-top,0px)) 108px;
}
.m365-escena{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center}
.m365-eyebrow{font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:var(--sol);margin:0}
.m365-para{font-family:var(--display);font-style:italic;font-size:clamp(22px,5vw,34px);color:var(--crema);margin:0}
.m365-maceta{background:none;border:0;padding:0;width:min(300px,74vw);cursor:pointer;
  touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.m365-maceta svg{display:block;width:100%;height:min(44vh,380px)}
.m365-medidor{width:min(220px,58vw);height:2px;border-radius:99px;background:var(--crema-30);overflow:hidden}
.m365-medidor i{display:block;height:100%;width:0;background:var(--sol);border-radius:99px}
.m365-instruccion{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--crema-60);margin:0;min-height:1.6em}
.m365-instruccion.lista{color:var(--sol)}
.m365-album{flex:1;display:flex;flex-direction:column;gap:16px;animation:m365-florece .9s cubic-bezier(.2,.7,.3,1) both}
@keyframes m365-florece{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
.m365-titulo{font-family:var(--display);font-weight:400;font-size:clamp(26px,5vw,40px);line-height:1.05;margin:0;text-align:center}
.m365-titulo em{font-style:italic;color:var(--sol)}
.m365-visor{position:relative;width:100%;max-width:430px;margin:0 auto;aspect-ratio:4/5;
  max-height:min(54vh,520px);background:var(--superficie);border:1px solid rgba(255,210,74,.2);
  border-radius:3px;padding:10px 10px 40px;box-shadow:0 30px 70px -40px rgba(0,0,0,.95)}
.m365-lienzo{position:absolute;inset:10px;bottom:40px;overflow:hidden;background:#180810;border-radius:2px}
.m365-lienzo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s ease}
.m365-lienzo img.activa{opacity:1}
.m365-pie{position:absolute;left:14px;right:14px;bottom:11px;display:flex;justify-content:space-between;
  font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--crema-60)}
.m365-pie b{font-weight:400;color:var(--sol);font-variant-numeric:tabular-nums}
.m365-mando{display:flex;align-items:center;justify-content:center;gap:14px}
.m365-flecha{width:40px;height:40px;border-radius:99px;border:1px solid var(--crema-30);
  background:transparent;color:var(--crema);font-size:16px;line-height:1;cursor:pointer}
.m365-flecha:hover{border-color:var(--sol);color:var(--sol)}
.m365-puntos{display:flex;gap:8px}
.m365-punto{width:7px;height:7px;padding:0;border-radius:99px;border:1px solid var(--crema-30);background:transparent;cursor:pointer}
.m365-punto[aria-current="true"]{background:var(--sol);border-color:var(--sol)}
.m365-dedicatoria{font-family:var(--display);font-style:italic;font-size:clamp(18px,3.2vw,26px);
  line-height:1.45;color:var(--crema);max-width:32ch;margin:0 auto;text-align:center}
.m365-firma{font-size:11px;letter-spacing:.26em;text-transform:uppercase;color:var(--sol);text-align:center;margin:0}
.m365-btn{font-family:var(--texto);font-size:12px;letter-spacing:.14em;text-transform:uppercase;
  color:var(--crema);background:transparent;border:1px solid var(--crema-30);border-radius:99px;
  padding:9px 16px;cursor:pointer;text-decoration:none;display:inline-block;transition:border-color .2s,color .2s}
.m365-btn:hover{border-color:var(--sol);color:var(--sol)}
.m365-marca{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;
  margin-top:auto;padding-top:26px}
.m365-marca img{height:26px;width:auto;opacity:.85;filter:saturate(0) brightness(2.4)}
.m365-marca a.sitio{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--crema-60);text-decoration:none}
.m365-marca a.sitio:hover{color:var(--sol)}
.m365-reproductor{position:fixed;left:0;right:0;bottom:0;background:rgba(9,26,19,.93);
  backdrop-filter:blur(10px);border-top:1px solid rgba(255,210,74,.18);
  padding:11px 18px;padding-bottom:calc(11px + env(safe-area-inset-bottom,0px))}
.m365-reproductor-fila{max-width:980px;margin:0 auto;display:flex;align-items:center;gap:13px}
.m365-play{flex:none;width:40px;height:40px;border-radius:99px;border:0;background:var(--sol);
  color:#2A1B03;font-size:14px;cursor:pointer;display:grid;place-items:center}
.m365-pista{flex:1;min-width:0}
.m365-pista-nombre{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m365-pista-hint{font-size:10.5px;color:var(--crema-60)}
.m365-aviso{text-align:center;max-width:34ch;margin:0 auto;color:var(--crema-60)}
.m365-momento :focus-visible{outline:2px solid var(--sol);outline-offset:3px}
@media (prefers-reduced-motion:reduce){.m365-album{animation:none}}
`;

const ESTILOS_HW = `
.m365-momento{
  --noche:#120000; --superficie:#2A0000; --sol:#FFD700; --sol-claro:#FFE866;
  --ambar:#CC0000; --crema:#FFFFFF; --crema-60:rgba(255,255,255,.65);
  --crema-30:rgba(255,255,255,.28);
  background:
    radial-gradient(120% 80% at 50% -10%, #3D0000 0%, rgba(61,0,0,0) 60%),
    radial-gradient(90% 60% at 10% 110%, #2A0000 0%, rgba(42,0,0,0) 70%),
    var(--noche);
}
.m365-reproductor{background:rgba(26,0,0,.93)}
`;

const ESTILOS_GRAD = `
.m365-momento{
  --noche:#FFF8EC; --superficie:#FFFFFF; --sol:#FF5C8A; --sol-claro:#FFC93C;
  --ambar:#FFA94D; --crema:#4A3350; --crema-60:rgba(74,51,80,.66);
  --crema-30:rgba(74,51,80,.2);
  --display:"Fredoka","Baloo 2",system-ui,sans-serif;
  --texto:"Fredoka",system-ui,sans-serif;
  font-weight:400;
  background:
    radial-gradient(90% 55% at 50% -8%, #FFE1EC 0%, rgba(255,225,236,0) 70%),
    radial-gradient(70% 45% at 0% 100%, #FFF0C2 0%, rgba(255,240,194,0) 72%),
    radial-gradient(70% 45% at 100% 92%, #DBF6E4 0%, rgba(219,246,228,0) 72%),
    var(--noche);
}
.m365-eyebrow{color:#FF8A3D;font-weight:600;letter-spacing:.18em}
.m365-para{font-style:normal;font-weight:600;color:var(--sol)}
.m365-maceta{width:min(360px,90vw)}
.m365-maceta svg{height:min(40vh,330px)}
.m365-gorro{transform-box:fill-box;transform-origin:50% 50%}
.m365-lanzar .m365-gorro{animation:m365-gorro .75s cubic-bezier(.3,.6,.4,1) forwards}
@keyframes m365-gorro{
  0%{transform:translateY(0) rotate(0)}
  45%{transform:translateY(-80px) rotate(-170deg)}
  100%{transform:translateY(-170px) rotate(-340deg) scale(.6);opacity:0}
}
.m365-medidor{height:12px;width:min(240px,62vw);background:#fff;border:2px solid #FFD6E3}
.m365-medidor i{background:linear-gradient(90deg,#FF6B9A,#FFA94D,#FFD43B,#69DB7C,#74C0FC,#B197FC)}
.m365-instruccion{font-size:16px;letter-spacing:.01em;text-transform:none;font-weight:500}
.m365-instruccion.lista{color:var(--sol);font-weight:600}
.m365-btn{border:2px solid var(--sol);color:var(--sol);background:#fff;font-weight:600;letter-spacing:.06em}
.m365-btn:hover{background:var(--sol);color:#fff;border-color:var(--sol)}
.m365-titulo{font-weight:700;color:var(--crema)}
.m365-titulo em{font-style:normal;color:var(--sol)}
.m365-visor{background:#fff;border:0;border-radius:28px;padding:12px 12px 46px;
  box-shadow:0 0 0 6px #FFE1EC,0 22px 44px -22px rgba(255,92,138,.55)}
.m365-lienzo{inset:12px;bottom:46px;border-radius:20px;background:#FFF3F7}
.m365-pie{left:20px;right:20px;bottom:13px;font-size:13px;letter-spacing:.04em;text-transform:none;font-weight:500}
.m365-pie b{font-weight:600}
.m365-flecha{border:2px solid #FFD0DE;background:#fff;color:var(--sol);font-size:20px;font-weight:600}
.m365-flecha:hover{border-color:var(--sol)}
.m365-punto{width:11px;height:11px;border:0;background:#FFD0DE;transition:width .25s}
.m365-punto[aria-current="true"]{width:26px;background:var(--sol)}
.m365-dedicatoria{font-style:normal;font-weight:500;color:var(--crema)}
.m365-firma{color:#FF8A3D;font-weight:600;letter-spacing:.14em}
.m365-marca img{filter:none;opacity:1}
.m365-marca a.sitio{color:var(--crema-60)}
.m365-reproductor{background:rgba(255,255,255,.95);border-top:2px solid #FFE1EC}
.m365-play{background:var(--sol);color:#fff}
.m365-pista-nombre{font-weight:500}
@media (prefers-reduced-motion:reduce){.m365-lanzar .m365-gorro{animation:none}}
`;

const ESTILOS_GRAD_NINO = `
.m365-momento{
  --noche:#F3FAFF; --sol:#1C9BEF; --crema:#2F3A4F; --crema-60:rgba(47,58,79,.66);
  --crema-30:rgba(47,58,79,.2);
  background:
    radial-gradient(90% 55% at 50% -8%, #D9F0FF 0%, rgba(217,240,255,0) 70%),
    radial-gradient(70% 45% at 0% 100%, #FFF1C2 0%, rgba(255,241,194,0) 72%),
    radial-gradient(70% 45% at 100% 92%, #D8F7E6 0%, rgba(216,247,230,0) 72%),
    var(--noche);
}
.m365-medidor{border-color:#CBE8FF}
.m365-medidor i{background:linear-gradient(90deg,#FF6B6B,#FFA94D,#FFD43B,#69DB7C,#4DC3FF,#38D9A9)}
.m365-visor{box-shadow:0 0 0 6px #D9F0FF,0 22px 44px -22px rgba(28,155,239,.5)}
.m365-lienzo{background:#EEF8FF}
.m365-flecha{border-color:#CBE8FF}
.m365-punto{background:#CBE8FF}
.m365-reproductor{border-top-color:#D9F0FF}
`;

export default function AlbumRecuerdo({ codigo }) {
  const [estado, setEstado] = useState('cargando'); // cargando | nohay | libre | listo
  const [momento, setMomento] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [iFoto, setIFoto] = useState(0);
  const [sonando, setSonando] = useState(false);

  const audioRef = useRef(null);
  const svgRef = useRef(null);
  const talloRef = useRef(null);
  const hojasRef = useRef([]);
  const florRef = useRef(null);
  const semillaRef = useRef(null);
  const medidorRef = useRef(null);
  const textoRef = useRef(null);
  const lienzoRef = useRef(null);

  const largoRef = useRef(0);
  const progresoRef = useRef(0);
  const presionandoRef = useRef(false);
  const ultimoRef = useRef(0);
  const abiertoRef = useRef(false);
  const petalosRef = useRef([]);
  const hwCarRef = useRef(null);
  const gradCapRef = useRef(null);
  const arcoirisRef = useRef([]);
  const estrellasGradRef = useRef([]);
  const esHWRef = useRef(false);
  const esGradRef = useRef(false);
  const paletaRef = useRef(PALETA_NINA);
  const botonRef = useRef(null);

  const quieto = typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion:reduce)').matches;

  const cancion = momento ? cancionPorId(momento.cancion) : null;
  const esHW = momento?.tema === 'hotwheels';
  const esGrad = momento?.tema === 'graduacion';
  esHWRef.current = esHW;
  esGradRef.current = esGrad;
  const esGradNino = esGrad && (momento?.colores === 'nino' || GRAD_NINO.has(String(momento?.id || codigo || '').toUpperCase()));
  const pal = esGradNino ? PALETA_NINO : PALETA_NINA;
  paletaRef.current = pal;
  const fotos = momento?.fotos || [];

  // --- tipografías y datos --------------------------------------------------
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz@0,6..96;1,6..96&family=Karla:wght@300;400;600&family=Fredoka:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { link.remove(); document.body.style.overflow = antes; };
  }, []);

  useEffect(() => {
    let vivo = true;
    obtenerMomento(codigo)
      .then((m) => {
        if (!vivo) return;
        if (!m) return setEstado('nohay');
        setMomento(m);
        setEstado(m.estado === 'listo' && m.fotos.length ? 'listo' : 'libre');
      })
      .catch(() => vivo && setEstado('nohay'));
    return () => { vivo = false; };
  }, [codigo]);

  useEffect(() => {
    document.title = momento?.nombre
      ? `Un momento para ${momento.nombre} · Momentos 365`
      : 'Momentos 365';
  }, [momento]);

  // --- la planta ------------------------------------------------------------
  const puntoEn = (frac) => {
    const t = talloRef.current;
    if (!t || !largoRef.current) return { x: 0, y: 0 };
    const p = t.getPointAtLength(largoRef.current * limitar(frac, 0, 1));
    return { x: p.x, y: p.y };
  };

  const pintar = useCallback((p) => {
    const tallo = talloRef.current;

    if (tallo) {
      const largo = largoRef.current;
      const crece = limitar((p - 0.06) / 0.58, 0, 1);
      tallo.style.strokeDasharray = String(largo);
      tallo.style.strokeDashoffset = String(largo * (1 - crece));
      tallo.style.opacity = crece > 0 ? '1' : '0';
      if (semillaRef.current)
        semillaRef.current.style.opacity = String(limitar(1 - p / 0.12, 0, 1));
      hojasRef.current.forEach((nodo, i) => {
        if (!nodo) return;
        const [frac, lado, giro] = ANCLAS[i];
        const t = limitar((crece - frac) / 0.18, 0, 1);
        const pt = puntoEn(frac);
        const esc = (0.95 - i * 0.12) * t;
        nodo.setAttribute('transform',
          `translate(${pt.x},${pt.y}) scale(${lado * esc},${esc}) rotate(${giro})`);
        nodo.style.opacity = String(t);
      });
      const abre = limitar((p - 0.62) / 0.38, 0, 1);
      if (florRef.current) {
        const pt = puntoEn(1);
        const esc = 0.18 + abre * 0.62;
        florRef.current.setAttribute('transform',
          `translate(${pt.x},${pt.y}) scale(${esc}) rotate(${(1 - abre) * -60})`);
        florRef.current.style.opacity = String(limitar((p - 0.55) / 0.12, 0, 1));
      }
    }

    // Animación carro HW
    if (hwCarRef.current) {
      const amp = presionandoRef.current ? Math.max(4, p * 14) : 0;
      const tx = amp > 0 ? (Math.sin(Date.now() / 70) * amp).toFixed(1) : 0;
      hwCarRef.current.setAttribute('transform', `translate(${tx},0)`);
    }

    // Graduación: el arcoíris se pinta banda por banda, salen estrellitas y
    // el birrete salta mientras mantienes presionado.
    if (esGradRef.current) {
      arcoirisRef.current.forEach((nodo, i) => {
        if (!nodo) return;
        const t = limitar((p - i * 0.06) / 0.62, 0, 1);
        const largo = Math.PI * radioArco(i);
        nodo.style.strokeDashoffset = String(largo * (1 - t));
        nodo.style.opacity = t > 0 ? '1' : '0';
      });
      const ahora = Date.now();
      estrellasGradRef.current.forEach((nodo, i) => {
        if (!nodo) return;
        const [x, y, umbral] = ESTRELLAS_GRAD[i];
        const t = limitar((p - umbral) / 0.12, 0, 1);
        const esc = t * (1 + 0.18 * Math.sin(ahora / 170 + i * 1.7));
        nodo.setAttribute('transform', `translate(${x},${y}) scale(${esc.toFixed(3)}) rotate(${(t * 72).toFixed(1)})`);
      });
      if (gradCapRef.current) {
        const amp = presionandoRef.current ? 3 + p * 10 : 0;
        const ty = amp ? -Math.abs(Math.sin(ahora / 110)) * amp : 0;
        const giro = amp ? Math.sin(ahora / 160) * (2 + p * 6) : 0;
        gradCapRef.current.setAttribute('transform', `translate(0,${ty.toFixed(1)}) rotate(${giro.toFixed(1)})`);
      }
    }

    if (medidorRef.current) medidorRef.current.style.width = `${p * 100}%`;
    if (textoRef.current) {
      const hw = esHWRef.current;
      const grad = esGradRef.current;
      textoRef.current.textContent = hw
        ? (p < 0.05 ? '¡Mantén presionado para arrancar!'
          : p < 0.55 ? '¡Sigue, acelera!'
          : p < 0.999 ? '¡A toda velocidad!'
          : '¡Listo!')
        : grad
        ? (p < 0.05 ? 'Mantén presionado para pintar el arcoíris 🌈'
          : p < 0.5 ? '¡Sigue, sigue!'
          : p < 0.999 ? '¡Ya casi, un poquito más!'
          : '¡Felicidades! 🎉')
        : (p < 0.05 ? 'Mantén presionada la maceta'
          : p < 0.55 ? 'Sigue… está creciendo'
          : p < 0.999 ? 'Ya casi florece'
          : 'Floreció');
      textoRef.current.classList.toggle('lista', p > 0.45);
    }
  }, []);

  const abrirAlbum = useCallback(() => {
    if (abiertoRef.current) return;
    abiertoRef.current = true;
    pintar(1);
    if (esGradRef.current) {
      if (gradCapRef.current) gradCapRef.current.setAttribute('transform', '');
      svgRef.current?.classList.add('m365-lanzar');
    }
    lluvia();
    const audio = audioRef.current;
    if (audio && cancion) audio.play().then(() => setSonando(true)).catch(() => {});
    setTimeout(() => setAbierto(true), quieto ? 100 : 720);
  }, [cancion, pintar, quieto]);

  useEffect(() => {
    if (estado !== 'listo' || abierto) return;
    const tallo = talloRef.current;
    if (tallo) largoRef.current = tallo.getTotalLength();
    progresoRef.current = 0;
    pintar(0);

    let id = 0;
    const bucle = (t) => {
      if (abiertoRef.current) return;
      const dt = Math.min(50, t - (ultimoRef.current || t));
      ultimoRef.current = t;
      progresoRef.current = limitar(
        progresoRef.current + (presionandoRef.current ? dt * 0.00062 : -dt * 0.00016), 0, 1);
      pintar(progresoRef.current);
      if (progresoRef.current >= 1) return abrirAlbum();
      if (presionandoRef.current || progresoRef.current > 0) id = requestAnimationFrame(bucle);
    };

    const empezar = (e) => {
      if (e?.cancelable) e.preventDefault();
      if (presionandoRef.current || abiertoRef.current) return;
      presionandoRef.current = true;
      ultimoRef.current = 0;
      id = requestAnimationFrame(bucle);
    };
    const soltar = () => {
      if (!presionandoRef.current) return;
      presionandoRef.current = false;
      ultimoRef.current = 0;
      id = requestAnimationFrame(bucle);
    };

    const boton = botonRef.current;
    boton?.addEventListener('pointerdown', empezar);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      cancelAnimationFrame(id);
      boton?.removeEventListener('pointerdown', empezar);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, [estado, abierto, pintar, abrirAlbum]);

  // --- partículas de fondo --------------------------------------------------
  const lluvia = () => {
    if (quieto) return;
    for (let i = 0; i < 26; i++) {
      petalosRef.current.push(nuevoElemento(-20 - Math.random() * 140, true));
    }
  };

  const nuevoElemento = (y, rapido) => {
    const hw = esHWRef.current;
    const grad = esGradRef.current;
    let tono, forma;
    if (hw) {
      tono = Math.random() < 0.5 ? '220,30,30' : '255,215,0';
      forma = Math.random() < 0.5 ? 'chispa' : 'chispa2';
    } else if (grad) {
      const caramelos = paletaRef.current.confeti;
      const r = Math.random();
      tono = caramelos[Math.floor(Math.random() * caramelos.length)];
      forma = r < 0.6 ? 'confeti' : r < 0.82 ? 'estrella' : 'circulo';
      if (forma === 'estrella') tono = paletaRef.current.confetiEstrella[Math.random() < 0.6 ? 0 : 1];
    } else {
      tono = Math.random() < 0.35 ? '255,233,168' : '255,210,74';
      forma = 'petalo';
    }
    return {
      x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 400),
      y: y === undefined ? Math.random() * (typeof window !== 'undefined' ? window.innerHeight : 800) : y,
      r: 3 + Math.random() * 6,
      vy: (rapido ? 0.9 : 0.16) + Math.random() * (rapido ? 1.4 : 0.42),
      vx: hw ? (-0.8 + Math.random() * 1.6) : (-0.22 + Math.random() * 0.44),
      giro: Math.random() * Math.PI * 2,
      vgiro: hw ? (-0.06 + Math.random() * 0.12) : grad ? (-0.04 + Math.random() * 0.08) : (-0.008 + Math.random() * 0.016),
      tono,
      forma,
      alfa: hw ? (0.5 + Math.random() * 0.45) : grad ? (0.45 + Math.random() * 0.35) : (0.16 + Math.random() * 0.34),
    };
  };

  useEffect(() => {
    if (estado === 'cargando') return;
    const canvas = lienzoRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, id = 0;

    const medir = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const sembrar = () => {
      const n = Math.round(Math.min(38, Math.max(14, w / 30)));
      petalosRef.current = Array.from({ length: n }, () => nuevoElemento());
    };

    const dibujarEstrella = (ctx, r) => {
      const puntas = 5;
      const inr = r * 0.4;
      ctx.beginPath();
      for (let i = 0; i < puntas * 2; i++) {
        const ang = (i * Math.PI) / puntas - Math.PI / 2;
        const rad = i % 2 === 0 ? r : inr;
        i === 0 ? ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad)
                : ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
    };

    const pintarElementos = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of petalosRef.current) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.fillStyle = `rgba(${p.tono},${p.alfa})`;
        if (p.forma === 'petalo') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.55, p.r * 1.25, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.forma === 'chispa') {
          // Chispa rectangular alargada (HW spark)
          ctx.fillRect(-p.r * 0.2, -p.r * 1.4, p.r * 0.4, p.r * 2.8);
        } else if (p.forma === 'chispa2') {
          // Chispa diagonal cruzada
          ctx.fillRect(-p.r * 1.5, -p.r * 0.18, p.r * 3, p.r * 0.36);
        } else if (p.forma === 'confeti') {
          ctx.fillRect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
        } else if (p.forma === 'estrella') {
          dibujarEstrella(ctx, p.r * 0.9);
          ctx.fill();
        } else if (p.forma === 'circulo') {
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };
    const animar = () => {
      const hw = esHWRef.current;
      for (const p of petalosRef.current) {
        p.y += p.vy;
        p.x += p.vx + (hw ? 0 : Math.sin(p.y / 90) * 0.22);
        p.giro += p.vgiro;
        if (p.y - p.r > h) { p.y = -p.r * 2; p.x = Math.random() * w; }
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
      }
      if (petalosRef.current.length > 64) petalosRef.current = petalosRef.current.slice(-58);
      pintarElementos();
      id = requestAnimationFrame(animar);
    };

    medir(); sembrar(); pintarElementos();
    if (!quieto) id = requestAnimationFrame(animar);
    window.addEventListener('resize', medir);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', medir); };
  }, [estado, quieto]);

  // --- pasar fotos ----------------------------------------------------------
  useEffect(() => {
    if (!abierto || !fotos.length) return;
    const t = setInterval(() => {
      if (audioRef.current && !audioRef.current.paused) setIFoto((i) => (i + 1) % fotos.length);
    }, 6000);
    return () => clearInterval(t);
  }, [abierto, fotos.length]);

  useEffect(() => {
    const manejar = (e) => {
      if (!abierto || !fotos.length) return;
      if (e.key === 'ArrowRight') setIFoto((i) => (i + 1) % fotos.length);
      if (e.key === 'ArrowLeft') setIFoto((i) => (i - 1 + fotos.length) % fotos.length);
    };
    window.addEventListener('keydown', manejar);
    return () => window.removeEventListener('keydown', manejar);
  }, [abierto, fotos.length]);

  const alternarMusica = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setSonando(true)).catch(() => {});
    else { a.pause(); setSonando(false); }
  };

  // Cada botón manda un mensaje distinto (con el código del álbum) y queda
  // anotado en Admin → Pedidos web, para saber de dónde vino el cliente.
  const cod = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const waPedido = urlWhatsApp(`Hola Momentos 365, vi el álbum ${cod} y quiero uno de estos álbumes con QR 💛`, WHATSAPP);
  const waAyuda = urlWhatsApp(
    estado === 'libre'
      ? `Hola Momentos 365, escaneé mi código ${cod} y dice que se está preparando. ¿Me ayudan? 🙏`
      : `Hola Momentos 365, mi código ${cod} no abre el álbum. ¿Me ayudan? 🙏`,
    WHATSAPP
  );
  const anotar = (tipo) => () => registrarPedidoWeb({ tipo, codigo: cod, origen: 'album-qr' });

  const Marca = () => (
    <div className="m365-marca">
      <img src="/images/logo.png" alt="Momentos 365" />
      <a className="sitio" href={SITIO} target="_blank" rel="noopener noreferrer">momentos365.com</a>
      <a className="m365-btn" href={waPedido} onClick={anotar('album')} target="_blank" rel="noopener noreferrer">Pedir el mío</a>
    </div>
  );

  const temaLabel = esHW ? '🚗 Hot Wheels' : esGrad ? '🎓 Graduación' : 'Flores amarillas';
  const ariaLabel = esHW
    ? 'Mantén presionado para arrancar el carro'
    : esGrad
    ? 'Mantén presionado para pintar el arcoíris'
    : 'Mantén presionado para hacer crecer la flor';
  const btnLabel = esHW ? '¡Arrancar!' : esGrad ? 'Abrir ya' : 'Abrir sin esperar';
  const instruccionInicial = esHW
    ? '¡Mantén presionado para arrancar!'
    : esGrad
    ? 'Mantén presionado para pintar el arcoíris 🌈'
    : 'Mantén presionada la maceta';

  // --- pantallas ------------------------------------------------------------
  if (estado === 'cargando') {
    return (
      <div className="m365-momento">
        <style>{ESTILOS}</style>
        <div className="m365-marco"><div className="m365-escena">
          <p className="m365-eyebrow">Momentos 365</p>
          <p className="m365-aviso">Abriendo tu momento…</p>
        </div></div>
      </div>
    );
  }

  if (estado === 'nohay' || estado === 'libre') {
    return (
      <div className="m365-momento">
        <style>{ESTILOS}</style>
        <canvas className="m365-lienzo-petalos" ref={lienzoRef} aria-hidden="true" />
        <div className="m365-marco">
          <div className="m365-escena">
            <p className="m365-eyebrow">Momentos 365</p>
            <h1 className="m365-titulo">
              {estado === 'libre' ? <>Tu momento se está <em>preparando</em></> : <>Este código aún no tiene <em>momento</em></>}
            </h1>
            <p className="m365-aviso">
              {estado === 'libre'
                ? 'Vuelve a escanear en un ratito: estamos cargando las fotos y la canción.'
                : 'Revisa que el código esté bien escrito o escríbenos y lo vemos al toque.'}
            </p>
            <a className="m365-btn" href={waAyuda} onClick={anotar('album-error')} target="_blank" rel="noopener noreferrer">Escribirnos</a>
          </div>
          <Marca />
        </div>
      </div>
    );
  }

  return (
    <div className="m365-momento">
      <style>{ESTILOS}</style>
      {esHW && <style>{ESTILOS_HW}</style>}
      {esGrad && <style>{ESTILOS_GRAD}</style>}
      {esGradNino && <style>{ESTILOS_GRAD_NINO}</style>}
      <canvas className="m365-lienzo-petalos" ref={lienzoRef} aria-hidden="true" />

      <div className="m365-marco">
        {!abierto ? (
          <div className="m365-escena">
            <p className="m365-eyebrow">Un regalo para ti</p>
            <p className="m365-para">{momento.nombre || 'Para ti'}</p>

            <button ref={botonRef} className="m365-maceta" type="button"
                    aria-label={ariaLabel} touch-action="none">
              {esHW ? (
                <svg ref={svgRef} viewBox="-160 -100 320 200" aria-hidden="true">
                  {/* Pista */}
                  <rect x="-160" y="45" width="320" height="30" fill="#1A1A1A"/>
                  <rect x="-160" y="45" width="320" height="5" fill="#2A2A2A"/>
                  {[-120,-70,-20,30,80,130].map((x) => (
                    <rect key={x} x={x} y="56" width="28" height="4" fill="rgba(255,215,0,0.55)" rx="1"/>
                  ))}
                  <rect x="-160" y="73" width="320" height="3" fill="#2A2A2A"/>
                  {/* Carro */}
                  <g ref={hwCarRef}>
                    {/* Sombra */}
                    <ellipse cx="0" cy="50" rx="75" ry="5" fill="rgba(0,0,0,0.45)"/>
                    {/* Llamas escape */}
                    <path d="M-82,30 C-96,22 -108,32 -100,26 C-112,18 -124,28 -115,23" stroke="#FF6600" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.9"/>
                    <path d="M-82,36 C-94,32 -104,38 -98,35" stroke="#FF9900" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8"/>
                    {/* Cuerpo bajo */}
                    <path d="M-82,44 L82,44 L74,28 L-74,28 Z" fill="#AA0000"/>
                    {/* Cabina */}
                    <path d="M-42,28 C-36,8 56,6 68,28 Z" fill="#CC0000"/>
                    {/* Parabrisas */}
                    <path d="M-8,27 C2,12 48,11 62,27 Z" fill="#0D0D0D" opacity="0.88"/>
                    {/* Detalle lateral */}
                    <path d="M-74,38 L74,38 L74,36 L-74,36 Z" fill="#FFD700" opacity="0.7"/>
                    {/* Spoiler trasero */}
                    <rect x="-90" y="18" width="7" height="18" fill="#CC0000" rx="2"/>
                    <rect x="-94" y="17" width="15" height="4" fill="#FFD700" rx="2"/>
                    {/* Morro delantero */}
                    <path d="M82,28 L94,34 L90,44 L82,44 Z" fill="#990000"/>
                    {/* Faro */}
                    <rect x="77" y="27" width="10" height="7" fill="#FFE55A" rx="2" opacity="0.9"/>
                    {/* Texto HW */}
                    <text x="-5" y="42" fontSize="9" fill="#FFD700" fontWeight="bold" textAnchor="middle" fontFamily="Impact,Arial,sans-serif" letterSpacing="1">HOT WHEELS</text>
                    {/* Rueda trasera */}
                    <circle cx="-52" cy="44" r="19" fill="#111"/>
                    <circle cx="-52" cy="44" r="11" fill="#222"/>
                    <circle cx="-52" cy="44" r="6" fill="#FFD700"/>
                    <circle cx="-52" cy="44" r="2.5" fill="#111"/>
                    {/* Rueda delantera */}
                    <circle cx="52" cy="44" r="19" fill="#111"/>
                    <circle cx="52" cy="44" r="11" fill="#222"/>
                    <circle cx="52" cy="44" r="6" fill="#FFD700"/>
                    <circle cx="52" cy="44" r="2.5" fill="#111"/>
                  </g>
                </svg>
              ) : esGrad ? (
                /* ====== GRADUACIÓN INFANTIL: arcoíris, birrete y diploma ====== */
                <svg ref={svgRef} viewBox="-178 -146 356 236" aria-hidden="true">
                  {/* Arcoíris: la huella clarita y encima la banda que se pinta */}
                  {pal.arco.map((color, i) => (
                    <path key={`h${color}`} d={arco(radioArco(i))} fill="none" stroke={color}
                          strokeOpacity="0.2" strokeWidth="12" strokeLinecap="round" />
                  ))}
                  {pal.arco.map((color, i) => {
                    const largo = Math.PI * radioArco(i);
                    return (
                      <path key={color} ref={(n) => { arcoirisRef.current[i] = n; }}
                            d={arco(radioArco(i))} fill="none" stroke={color} strokeWidth="12"
                            strokeLinecap="round" strokeDasharray={largo} strokeDashoffset={largo}
                            style={{ opacity: 0 }} />
                    );
                  })}

                  <Nube x={-138} y={30} s={0.95} sombra={pal.sombra} />
                  <Nube x={138} y={30} s={0.95} sombra={pal.sombra} />

                  {/* Estrellitas que aparecen mientras avanzas */}
                  {ESTRELLAS_GRAD.map(([x, y], i) => (
                    <path key={`e${i}`} ref={(n) => { estrellasGradRef.current[i] = n; }}
                          d={ESTRELLA} fill={pal.estrellas[i]} stroke="#fff" strokeWidth="2" strokeLinejoin="round"
                          transform={`translate(${x},${y}) scale(0)`} />
                  ))}

                  {/* Diploma enrollado con lazo */}
                  <g transform="translate(0,58)">
                    <ellipse cx="0" cy="18" rx="62" ry="5" fill={pal.sombra} />
                    <rect x="-52" y="-10" width="104" height="20" rx="10" fill="#FFF6DD" stroke="#F2BE5C" strokeWidth="2.5" />
                    <ellipse cx="-52" cy="0" rx="6" ry="10" fill="#FCE3A6" stroke="#F2BE5C" strokeWidth="2.5" />
                    <ellipse cx="52" cy="0" rx="6" ry="10" fill="#FCE3A6" stroke="#F2BE5C" strokeWidth="2.5" />
                    <rect x="-6" y="-11" width="12" height="22" fill={pal.lazo} />
                    <path d="M0,0 C-10,-16 -24,-10 -18,-1 C-14,5 -6,3 0,0 Z" fill={pal.lazo} stroke={pal.lazoOscuro} strokeWidth="1.5" />
                    <path d="M0,0 C10,-16 24,-10 18,-1 C14,5 6,3 0,0 Z" fill={pal.lazo} stroke={pal.lazoOscuro} strokeWidth="1.5" />
                    <path d="M-2,2 L-9,20 M2,2 L9,20" stroke={pal.lazo} strokeWidth="4" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="4" fill={pal.lazoOscuro} />
                  </g>

                  {/* Birrete (salta al presionar y sale volando al final) */}
                  <g ref={gradCapRef}>
                    <g className="m365-gorro">
                      <path d="M-30,4 L30,4 L30,22 C30,32 -30,32 -30,22 Z" fill={pal.gorroOscuro} />
                      <path d="M-58,-4 L0,-28 L58,-4 L0,20 Z" fill={pal.gorro} stroke={pal.gorroOscuro} strokeWidth="2.5" strokeLinejoin="round" />
                      <path d="M-46,-4 L0,-23 L8,-20 L-36,-2 Z" fill="#fff" opacity="0.28" />
                      <path d={ESTRELLA} fill="#FFD43B" transform="translate(-22,-3) scale(0.45)" />
                      <path d="M0,-4 Q26,-8 42,4 L42,22" fill="none" stroke="#FFC93C" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M36,20 L48,20 L51,36 L33,36 Z" fill="#FFC93C" />
                      <circle cx="0" cy="-4" r="5" fill="#FFC93C" stroke="#F2A900" strokeWidth="1.5" />
                    </g>
                  </g>
                </svg>
              ) : (
                <svg ref={svgRef} viewBox="-160 -430 320 540" aria-hidden="true">
                  <path ref={talloRef} d={RUTA_TALLO} fill="none" stroke="#4C8C5F"
                        strokeWidth="9" strokeLinecap="round" />
                  {ANCLAS.map((_, i) => (
                    <g key={`hoja${i}`} ref={(n) => { hojasRef.current[i] = n; }}>
                      <path d={HOJA} fill="#2C6244" />
                    </g>
                  ))}
                  <g ref={florRef}>
                    {corona(18, '#E39B12', 10, 'a')}
                    {corona(18, '#FFD24A', 0, 'b')}
                    <circle r="34" fill="#4A2F12" />
                    <circle r="24" fill="#5E3C18" />
                    {semillas.map((s, i) => (
                      <circle key={`s${i}`} cx={s.cx} cy={s.cy} r="2.2" fill="#8A5A1E" />
                    ))}
                  </g>
                  <g>
                    <path d="M-62,8 L62,8 L46,96 L-46,96 Z" fill="#7A4531" />
                    <path d="M-62,8 L62,8 L58,26 L-58,26 Z" fill="#8E5439" />
                    <ellipse cx="0" cy="10" rx="56" ry="11" fill="#2E1B10" />
                  </g>
                  <g ref={semillaRef}>
                    <ellipse cx="0" cy="-2" rx="9" ry="13" fill="#E5C88A" transform="rotate(-12)" />
                    <path d="M0,-14 C 5,-6 5,4 0,11" fill="none" stroke="#8A6B3A" strokeWidth="2" />
                  </g>
                </svg>
              )}
            </button>

            <div className="m365-medidor" aria-hidden="true"><i ref={medidorRef} /></div>
            <p className="m365-instruccion" ref={textoRef}>{instruccionInicial}</p>
            <button className="m365-btn" type="button" onClick={abrirAlbum}>{btnLabel}</button>
          </div>
        ) : (
          <div className="m365-album">
            <div>
              <p className="m365-eyebrow" style={{ textAlign: 'center' }}>{temaLabel}</p>
              <h1 className="m365-titulo">
                {esGrad
                  ? (momento.nombre ? <>¡Felicidades, <em>{momento.nombre}</em>!</> : <><em>¡Felicidades!</em></>)
                  : <>Para <em>{momento.nombre || 'ti'}</em></>}
              </h1>
            </div>

            <div className="m365-visor">
              <div className="m365-lienzo">
                {fotos.map((src, i) => (
                  <img key={i} src={src} alt={`Foto ${i + 1}`}
                       className={i === iFoto ? 'activa' : ''} />
                ))}
              </div>
              <div className="m365-pie">
                <span>{momento.deParte ? `De ${momento.deParte}` : 'Con cariño'}</span>
                <b>{iFoto + 1} / {fotos.length}</b>
              </div>
            </div>

            <div className="m365-mando">
              <button className="m365-flecha" type="button" aria-label="Foto anterior"
                      onClick={() => setIFoto((i) => (i - 1 + fotos.length) % fotos.length)}>‹</button>
              <div className="m365-puntos">
                {fotos.map((_, i) => (
                  <button key={i} className="m365-punto" type="button"
                          aria-current={i === iFoto} aria-label={`Foto ${i + 1}`}
                          onClick={() => setIFoto(i)} />
                ))}
              </div>
              <button className="m365-flecha" type="button" aria-label="Foto siguiente"
                      onClick={() => setIFoto((i) => (i + 1) % fotos.length)}>›</button>
            </div>

            {momento.dedicatoria && (
              <p className="m365-dedicatoria">"{momento.dedicatoria}"</p>
            )}
            {momento.deParte && <p className="m365-firma">De {momento.deParte}</p>}

            <Marca />
          </div>
        )}
      </div>

      {cancion && (
        <>
          <audio ref={audioRef} src={cancion.archivo} loop
                 onPlay={() => setSonando(true)} onPause={() => setSonando(false)} />
          {abierto && (
            <div className="m365-reproductor">
              <div className="m365-reproductor-fila">
                <button className="m365-play" type="button" onClick={alternarMusica}
                        aria-label={sonando ? 'Pausar' : 'Reproducir'}>
                  {sonando ? '❙❙' : '▶'}
                </button>
                <div className="m365-pista">
                  <div className="m365-pista-nombre">{cancion.titulo}</div>
                  <div className="m365-pista-hint">Sube el volumen de tu celular 💛</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
