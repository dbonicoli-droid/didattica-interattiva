export const atmosfera = 101.325;
export const pesoSpecifico = 9.81; // kPa/m per l'acqua, e N/L
export const altezzaOggetto = 0.5;
export const differenzaQuoteMassima = 7.5;

export function limita(valore, minimo, massimo) {
  return Math.max(minimo, Math.min(massimo, valore));
}

export function spostamenti(profondita, areaA, areaB, richiestaA) {
  const limite = 0.5 * profondita;
  const volumeMassimo = Math.min(limite * Math.min(areaA, areaB),
    differenzaQuoteMassima * areaA * areaB / (areaA + areaB));
  const massimoA = volumeMassimo / areaA;
  const massimoB = volumeMassimo / areaB;
  const a = limita(richiestaA, -massimoA, massimoA);
  return { a, b: -a * areaA / areaB, massimoA, massimoB };
}

export function pressione(aria, peso, area, quotaGuida, quota) {
  const carico = peso / (area / 1e4) / 1000;
  const idrostatica = pesoSpecifico * (quotaGuida - quota);
  return { aria, carico, idrostatica, assoluta: aria + carico + idrostatica };
}

export function forzaSuSuperficie(pressioneKPa, areaCm2) {
  return pressioneKPa * areaCm2 / 10;
}

export function forzePedana(pressioneLiquido, aria, peso, area) {
  const liquido = forzaSuSuperficie(pressioneLiquido, area);
  const forzaAria = forzaSuSuperficie(aria, area);
  return { liquido, aria: forzaAria, esterno: forzaAria + peso, risultante: forzaSuSuperficie(pressioneLiquido - aria, area) - peso };
}

export function dimensioniPrisma(areaCm2, volumeLitri) {
  const area = areaCm2 / 1e4;
  return { lato: Math.sqrt(area), altezza: (volumeLitri / 1000) / area };
}

export function spinta(volumeLitri) {
  return pesoSpecifico * volumeLitri;
}

export function immersione(volume, peso, quotaFaccia, fondo) {
  const frazione = limita(quotaFaccia / altezzaOggetto, 0, 1);
  const spintaMassima = spinta(volume);
  const archimede = spinta(volume * frazione);
  const risultante = archimede - peso;
  const alFondo = quotaFaccia >= fondo - 1e-8;
  const reazione = alFondo ? Math.max(0, -risultante) : 0;
  if (Math.abs(peso - spintaMassima) < 1e-8) {
    return {
      frazione, archimede, risultante, reazione,
      arrivo: Math.max(altezzaOggetto, quotaFaccia), esito: "neutro"
    };
  }
  if (peso > spintaMassima) {
    return { frazione, archimede, risultante, reazione, arrivo: fondo, esito: "fondo" };
  }
  return {
    frazione, archimede, risultante, reazione,
    arrivo: peso === 0 ? Math.min(0, quotaFaccia) : altezzaOggetto * peso / spintaMassima,
    esito: peso === 0 ? "superficie" : "galleggia"
  };
}
