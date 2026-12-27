import { altezzaOggetto, dimensioniPrisma, limita, pesoSpecifico } from "./modello.mjs";

const superficie = 135;
const fondo = 325;

function freccia(x, y, dx, dy, classe) {
  const lunghezza = Math.hypot(dx, dy);
  if (lunghezza < 1) return "";
  const testa = Math.min(7, lunghezza * 0.4) / lunghezza;
  const a = x + dx, b = y + dy;
  const ux = dx * testa, uy = dy * testa;
  return `<path class="pl-freccia ${classe}" d="M${x},${y}L${a},${b}
    M${a - ux - uy * 0.55},${b - uy + ux * 0.55}L${a},${b}
    L${a - ux + uy * 0.55},${b - uy - ux * 0.55}"/>`;
}

function misuraFreccia(valore, riferimento) {
  return valore > 0 ? 13 + 36 * Math.sqrt(valore / riferimento) : 0;
}

function etichetta(x, y, testo, classe = "", ancora = "middle") {
  return `<text class="pl-etichetta ${classe}" x="${x}" y="${y}" text-anchor="${ancora}">${testo}</text>`;
}

function asse(y, profonditaVisibile, numero) {
  return [0, 0.25, 0.5, 0.75, 1].map(frazione => {
    const z = frazione === 0 ? 0 : -profonditaVisibile * frazione;
    return `<path class="pl-riferimento" d="M80,${y(z)}H685"/>
      ${etichetta(72, y(z) + 5, `${numero(z)} m`, "pl-asse", "end")}`;
  }).join("");
}

function pedana({ x, y, largh, id, area, peso, aria, pLiquido, forze, vettori, max, numero, mobile }) {
  const pos = (i, totale) => x + (i - (totale - 1) / 2) * Math.max(12, Math.min(30, largh / totale));
  const sotto = vettori === "pressione" ? pLiquido : forze.liquido;
  const sopra = vettori === "pressione" ? aria : forze.aria;
  const lSopra = misuraFreccia(sopra, max), lSotto = misuraFreccia(sotto, max);
  const punti = vettori === "pressione" ? [pos(0, 3), pos(1, 3), pos(2, 3)] : [pos(0, 2)];
  const risultante = Math.abs(forze.risultante) < 0.0005 ? 0 : forze.risultante;
  return `<rect class="pl-pedana" x="${x - largh / 2}" y="${y - 4}" width="${largh}" height="8" rx="2"/>
    ${punti.map(p => freccia(p, y - 6 - lSopra, 0, lSopra, "pl-aria")
      + freccia(p, y + 6 + lSotto, 0, -lSotto, "pl-idrostatica")).join("")}
    ${vettori === "forze" ? freccia(pos(1, 2), y - 6 - misuraFreccia(peso, max), 0, misuraFreccia(peso, max), "pl-carico")
      + freccia(x + largh / 2 + 19, y, 0, -Math.sign(risultante) * misuraFreccia(Math.abs(risultante), max), "pl-netto") : ""}
    ${etichetta(x, y - 64, `${id} · ${numero(area)} cm²`)}
    ${mobile ? `<rect class="pl-pedana-presa" data-pedana="${id}" x="${x - largh / 2}" y="${y - 10}"
      width="${largh}" height="20"/>` : ""}`;
}

export function vasca(svg, { h, larghezza, modo, areaA, areaB, pesoA, pesoB, ariaA, ariaB, zA, zB,
  pA, pB, forzeA, forzeB, sondaZ, sondaX, pressione, vettori, zoom, numero }) {
  const due = modo >= 3;
  const visibile = zoom ? Math.min(h, 9) : h;
  const salita = Math.max(zA, zB);
  const scala = Math.min((fondo - superficie) / visibile, salita ? 61 / salita : Infinity);
  const profonditaMostrata = Math.min(h, (fondo - superficie) / scala);
  const y = z => superficie - z * scala;
  const centroA = due ? 220 : 382;
  const centroB = 535;
  const larghA = modo === 1 ? larghezza * 106 : Math.sqrt(areaA) * 8;
  const larghB = Math.sqrt(areaB) * 8;
  const aL = centroA - larghA / 2, aR = centroA + larghA / 2;
  const bL = centroB - larghB / 2, bR = centroB + larghB / 2;
  const yA = y(zA), yB = y(zB);
  const ponte = y(-0.72 * h), yFondo = y(-h);
  const limiteDestro = due ? bR : aR;
  const silhouette = due
    ? `M${aL},${yA}H${aR}V${ponte}H${bL}V${yB}H${bR}V${yFondo}H${aL}Z`
    : `M${aL},${yA}H${aR}V${yFondo}H${aL}Z`;
  const pareti = due
    ? `M${aL},${yA - 9}V${yFondo}H${bR}V${yB - 9}M${aR},${yA - 9}V${ponte}H${bL}V${yB - 9}`
    : `M${aL},${yA - 14}V${yFondo}H${aR}V${yA - 14}`;
  const puntiFluidi = (px, py) => {
    if (py > yFondo || py > fondo + 0.1 || px < aL || px > limiteDestro) return false;
    if (!due) return py >= yA;
    return py >= ponte || (px <= aR && py >= yA) || (px >= bL && py >= yB);
  };
  const py = y(sondaZ);
  let px = limita(sondaX, aL + 3, limiteDestro - 3);
  if (!puntiFluidi(px, py)) px = py >= yA && (px < (centroA + centroB) / 2 || py < yB) ? centroA : centroB;
  const aDestra = px < 505;
  const max = vettori === "pressione" ? Math.max(pA, pB, ariaA, ariaB, 1)
    : Math.max(forzeA.liquido, forzeB.liquido, forzeA.aria, forzeB.aria, pesoA, pesoB, 1);
  svg.innerHTML = `<title>Vasca e sonda di pressione con scala verticale in metri</title>
    <svg x="0" y="0" width="720" height="336">
    <path class="pl-acqua" d="${silhouette}"/>
    ${asse(y, profonditaMostrata, numero)}
    <path class="pl-parete" d="${pareti}"/>
    ${modo === 1 && vettori === "pressione" ? [-0.25, 0, 0.25].map(pos => freccia(centroA + pos * larghA, yA - 35, 0, 30, "pl-aria")).join("") : ""}
    ${modo >= 2 ? pedana({ x: centroA, y: yA, largh: larghA, id: due ? "A" : "Pedana",
      area: areaA, peso: pesoA, aria: ariaA, pLiquido: pA, forze: forzeA, vettori, max, numero, mobile: modo >= 4 }) : ""}
    ${due ? pedana({ x: centroB, y: yB, largh: larghB, id: "B",
      area: areaB, peso: pesoB, aria: ariaB, pLiquido: pB, forze: forzeB, vettori, max, numero, mobile: modo >= 4 }) : ""}
    ${py <= fondo + 0.1 ? `<circle class="pl-sonda" cx="${px}" cy="${py}" r="6"/>
      ${etichetta(px + (aDestra ? 11 : -11), py - 11, `${numero(pressione)} kPa`,
        "pl-misura", aDestra ? "start" : "end")}` : ""}
    </svg>
    ${etichetta(382, 350, modo === 1 ? `Larghezza ${numero(larghezza)} m`
      : profonditaMostrata < h - 0.01 ? `Dettaglio · fondo a ${numero(h)} m` : `Fondo a ${numero(h)} m`, "pl-asse")}`;
  const quotaDaY = py => (superficie - py) / scala;
  return { quotaDaY, sonda: (px, py) => puntiFluidi(px, py) ? { x: px, z: quotaDaY(py) } : null };
}

function sezionePrisma(lato, altezza) {
  const pxPerMetro = Math.min(110 / lato, 104 / altezza);
  const w = lato * pxPerMetro, h = altezza * pxPerMetro;
  return { w, h, x: (300 - w) / 2, y: 121 - h / 2 };
}

export function dettaglioSonda(svg, { area, volume, pressione, forza, archimede, numero, vettori }) {
  const { lato, altezza } = dimensioniPrisma(area, volume);
  const { x, y, w, h } = sezionePrisma(lato, altezza);
  const frecce = vettori === "pressione"
    ? [0.2, 0.5, 0.8].map(t => freccia(x + w * t, y - 26, 0, 23, "pl-idrostatica")).join("")
    : freccia(150, y - 27, 0, 24, "pl-idrostatica")
      + (archimede === null ? "" : freccia(x + w + 19, y + h, 0, -45, "pl-spinta"));
  svg.innerHTML = `<title>Sezione dell’oggetto alla sonda con proporzioni reali</title>
    <rect class="pl-corpo" x="${x}" y="${y}" width="${w}" height="${h}"/>
    ${frecce}
    ${etichetta(150, 22, vettori === "pressione" ? `${numero(pressione)} kPa sulla faccia`
      : `${numero(forza)} N sulla faccia`, "pl-idrostatica")}
    ${etichetta(150, 191, `Lato ${numero(lato * 100)} cm · altezza ${numero(altezza * 100)} cm`, "pl-asse")}`;
}

export function galleggiamento(svg, dettaglio, { h, larghezza, profondita, volume, peso, lettura, vettori, numero }) {
  const scala = Math.min((fondo - superficie) / h, 120);
  const y = z => superficie - z * scala;
  const base = y(-profondita), alto = y(altezzaOggetto - profondita);
  const x = 382;
  const lato = Math.sqrt((volume / 1000) / altezzaOggetto);
  const pixelPerMetro = 106;
  const w = lato * pixelPerMetro;
  const sinistra = x - larghezza * pixelPerMetro / 2, destra = x + larghezza * pixelPerMetro / 2;
  const centro = (alto + base) / 2;
  svg.innerHTML = `<title>Posizione dell’oggetto lungo la profondità della vasca</title>
    <rect class="pl-acqua" x="${sinistra}" y="${superficie}" width="${destra - sinistra}" height="${h * scala}"/>
    ${asse(y, h, numero)}
    <path class="pl-parete" d="M${sinistra},${superficie - 14}V${y(-h)}H${destra}V${superficie - 14}"/>
    <rect class="pl-corpo" x="${x - w / 2}" y="${alto}" width="${w}" height="${base - alto}"/>
    <path class="pl-riferimento" d="M${x + w / 2 + 2},${centro}h12"/>
    ${etichetta(x + w / 2 + 17, centro + 5, "Oggetto", "pl-misura", "start")}
    ${etichetta(x, 350, `Larghezza ${numero(larghezza)} m · fondo a ${numero(h)} m`, "pl-asse")}`;

  const r = sezionePrisma(lato, altezzaOggetto);
  const inAcqua = yCentro => profondita - (1 - (yCentro - r.y) / r.h) * altezzaOggetto;
  const livello = r.y + r.h * (1 - lettura.frazione);
  const max = Math.max(lettura.archimede, peso, lettura.reazione, 1);
  const lSpinta = misuraFreccia(lettura.archimede, max);
  const lPeso = misuraFreccia(peso, max);
  const lReazione = misuraFreccia(lettura.reazione, max);
  const lRisultante = misuraFreccia(Math.abs(lettura.risultante + lettura.reazione), max);
  const pressioneRelativa = quota => pesoSpecifico * Math.max(0, quota);
  const lungo = quota => misuraFreccia(pressioneRelativa(quota), Math.max(0.01, pressioneRelativa(profondita)));
  const suLato = [0.2, 0.5, 0.8].map(t => {
    const quota = r.y + r.h * t;
    const l = lungo(inAcqua(quota));
    return freccia(r.x - l - 5, quota, l, 0, "pl-idrostatica")
      + freccia(r.x + r.w + l + 5, quota, -l, 0, "pl-idrostatica");
  }).join("");
  const lAlto = lungo(profondita - altezzaOggetto), lBasso = lungo(profondita);
  const frecce = vettori === "pressione" ? suLato
    + freccia(150, r.y - lAlto - 2, 0, lAlto, "pl-idrostatica")
    + freccia(150, r.y + r.h + lBasso + 2, 0, -lBasso, "pl-idrostatica")
    : freccia(r.x - 12, 118, 0, -lSpinta, "pl-spinta")
      + freccia(r.x + r.w + 12, 118, 0, lPeso, "pl-carico")
      + freccia(150, r.y + r.h + lReazione + 3, 0, -lReazione, "pl-idrostatica")
      + freccia(r.x + r.w + 25, 118, 0, -Math.sign(lettura.risultante + lettura.reazione) * lRisultante, "pl-netto");
  dettaglio.innerHTML = `<title>Ingrandimento in proporzione dell’oggetto con vettori</title>
    ${lettura.frazione > 0 ? `<rect class="pl-acqua" x="30" y="${livello}" width="240" height="${175 - livello}"/>` : ""}
    <rect class="pl-corpo" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>
    ${lettura.frazione > 0 && lettura.frazione < 1 ? `<path class="pl-riferimento" d="M30,${livello}H270"/>` : ""}
    ${frecce}
    ${etichetta(150, 21, vettori === "pressione" ? "Pressione relativa all’aria" : "Forze sull’oggetto")}
    ${etichetta(150, 191, `Lato ${numero(lato * 100)} cm · altezza 50 cm`, "pl-asse")}`;
}
