import { altezzaOggetto, limita } from "./modello.mjs";

const sinistra = 75;
const destra = 670;
const superficie = 134;
const fondo = 313;

function freccia(x, da, a, classe) {
  const segno = Math.sign(a - da);
  return `<path class="pl-freccia ${classe}" d="M${x},${da}V${a}m-6,${-segno * 7}l6,${segno * 7} 6,${-segno * 7}"/>`;
}

function riferimento() {
  return `<path class="pl-riferimento" d="M${sinistra - 6},${superficie}H${destra + 23}"/>
    <text class="pl-etichetta" x="63" y="${superficie + 4}" text-anchor="end">z = 0</text>`;
}

function pedana(x, y, larghezza, nome, peso, risultante, numero) {
  const testoPeso = peso > 0 ? `<rect class="pl-peso" x="${x - 19}" y="${y - 19}" width="38" height="14" rx="3"/>` : "";
  const direzione = Math.abs(risultante) < 0.005 ? 0 : Math.sign(risultante);
  return `<rect class="pl-pedana" x="${x - larghezza / 2}" y="${y - 5}" width="${larghezza}" height="10" rx="3"/>
    ${testoPeso}
    ${direzione ? freccia(x + larghezza / 2 + 19, y + direzione * 15, y - direzione * 18, "pl-netto") : ""}
    <text class="pl-etichetta" x="${x}" y="${y - 27}" text-anchor="middle">${nome} · ${numero(peso)} N</text>`;
}

export function vasca(svg, { h, modo, areaA, areaB, pesoA, pesoB, zA, zB, forzaA, forzaB, sondaZ, sondaX, pressione, oggetto, mostraSpinta, numero }) {
  const due = modo >= 3;
  const y = z => superficie - z / h * (fondo - superficie);
  const centroA = due ? 220 : (sinistra + destra) / 2;
  const centroB = 520;
  const larghA = due ? 28 + Math.sqrt(areaA) * 5 : destra - sinistra;
  const larghB = 28 + Math.sqrt(areaB) * 5;
  const aL = centroA - larghA / 2, aR = centroA + larghA / 2;
  const bL = centroB - larghB / 2, bR = centroB + larghB / 2;
  const yA = y(zA), yB = y(zB);
  const ponte = y(-0.72 * h);
  const limiteSinistro = aL;
  const limiteDestro = due ? bR : aR;
  const silhouette = due
    ? `M${aL},${yA}H${aR}V${ponte}H${bL}V${yB}H${bR}V${fondo}H${aL}Z`
    : `M${aL},${yA}H${aR}V${fondo}H${aL}Z`;
  const pareti = due
    ? `M${aL},${yA - 9}V${fondo}H${bR}V${yB - 9}M${aR},${yA - 9}V${ponte}H${bL}V${yB - 9}`
    : `M${aL},${yA - 18}V${fondo}H${aR}V${yA - 18}`;
  const puntiFluidi = (px, py) => {
    if (py > fondo || px < limiteSinistro || px > limiteDestro) return false;
    if (!due) return py >= yA;
    return py >= ponte || (px <= aR && py >= yA) || (px >= bL && py >= yB);
  };
  const py = y(sondaZ);
  let px = limita(sondaX, limiteSinistro + 4, limiteDestro - 4);
  if (!puntiFluidi(px, py)) px = py >= yA && (px < (centroA + centroB) / 2 || py < yB) ? centroA : centroB;
  const etichettaX = px > 545 ? px - 35 : px + 35;
  svg.innerHTML = `<title>Vasca con ${due ? "due pedane" : modo === 2 ? "una pedana" : "superficie libera"} e sonda di pressione</title>
    <path class="pl-acqua" d="${silhouette}"/>
    ${riferimento()}
    <path class="pl-parete" d="${pareti}"/>
    ${modo >= 2 ? pedana(centroA, yA, larghA, due ? "A" : "Pedana", pesoA, forzaA, numero) : ""}
    ${due ? pedana(centroB, yB, larghB, "B", pesoB, forzaB, numero) : ""}
    ${oggetto ? `<rect class="pl-corpo" x="${px - 14}" y="${py - 13}" width="28" height="26" rx="4"/>` : ""}
    <circle class="pl-sonda" cx="${px}" cy="${py}" r="6"/>
    ${mostraSpinta ? freccia(px - 15, py + 2, py - 31, "pl-spinta") : ""}
    <text class="pl-etichetta pl-misura" x="${etichettaX}" y="${py + 4}" text-anchor="${px > 545 ? "end" : "start"}">${numero(pressione)} kPa</text>
    <text class="pl-etichetta" x="63" y="${fondo + 4}" text-anchor="end">fondo</text>`;
  return (px, py) => puntiFluidi(px, py) ? { x: px, z: (superficie - py) / (fondo - superficie) * h } : null;
}

export function galleggiamento(svg, { h, profondita, volume, peso, archimede, numero }) {
  const y = d => superficie + d / h * (fondo - superficie);
  const base = y(profondita);
  const alto = y(profondita - altezzaOggetto);
  const x = 340;
  const larghezza = 46 + Math.sqrt(volume) * 13;
  const centro = (alto + base) / 2;
  svg.innerHTML = `<title>Oggetto con forza peso e spinta di Archimede in una vasca aperta</title>
    <rect class="pl-acqua" x="${sinistra}" y="${superficie}" width="${destra - sinistra}" height="${fondo - superficie}"/>
    ${riferimento()}
    <path class="pl-parete" d="M${sinistra},${superficie - 14}V${fondo}H${destra}V${superficie - 14}"/>
    <rect class="pl-corpo" x="${x - larghezza / 2}" y="${alto}" width="${larghezza}" height="${base - alto}" rx="7"/>
    ${archimede > 0 ? freccia(x - larghezza / 2 - 22, centro, Math.max(15, centro - 28 - 42 * archimede / Math.max(archimede, peso)), "pl-spinta") : ""}
    ${peso > 0 ? freccia(x + larghezza / 2 + 22, centro, Math.min(335, centro + 28 + 42 * peso / Math.max(archimede, peso)), "pl-peso-vettore") : ""}
    <text class="pl-etichetta pl-spinta" x="${x - larghezza / 2 - 38}" y="${centro + 4}" text-anchor="end">Spinta ${numero(archimede)} N</text>
    <text class="pl-etichetta pl-peso-vettore" x="${x + larghezza / 2 + 38}" y="${centro + 4}">Peso ${numero(peso)} N</text>`;
}
