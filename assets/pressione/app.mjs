import {
  atmosfera, altezzaOggetto, limita, spostamenti, pressione,
  forzaSuSuperficie, forzePedana, spinta, immersione
} from "./modello.mjs";
import { vasca, galleggiamento } from "./diagrammi.mjs";

const numero = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format;
const valore = (n, unita) => `${numero(Math.abs(n) < 0.0005 ? 0 : n)} ${unita}`;
const segno = (n, unita) => `${n >= 0.0005 ? "+" : ""}${valore(n, unita)}`;
const direzione = n => Math.abs(n) < 0.0005 ? "equilibrio" : n > 0 ? "verso l’alto" : "verso il basso";
const riga = (titolo, contenuto, classe = "") => `<div class="${classe}"><dt>${titolo}</dt><dd>${contenuto}</dd></div>`;
const pulsante = (azione, etichetta) => `<button type="button" class="pl-pulsante" data-azione="${azione}">${etichetta}</button>`;

function valoreModificabile(chiave, titolo, unita, min, max, passo, n) {
  return `<div class="pl-controllo">
    <span class="pl-nome-campo">${titolo} <small>(${unita})</small></span>
    <div class="pl-campi">
      <input aria-label="${titolo} (${unita}), cursore" type="range" min="${min}" max="${max}" step="${passo}" value="${n}" data-campo="${chiave}">
      <input aria-label="${titolo} (${unita})" type="number" min="${min}" max="${max}" step="any" value="${n}" data-campo="${chiave}">
    </div>
  </div>`;
}

function sincronizza(radice, chiave, n, min, max) {
  for (const campo of radice.querySelectorAll(`[data-campo="${chiave}"]`)) {
    if (min !== undefined) campo.min = min;
    if (max !== undefined) campo.max = max;
    if (campo.type === "number" && document.activeElement === campo) continue;
    campo.value = Number(n.toFixed(5));
  }
}

function leggiCampo(campo) {
  const n = campo.valueAsNumber;
  return Number.isFinite(n) ? limita(n, Number(campo.min), Number(campo.max)) : null;
}

function avviaVasca(radice, modo) {
  const iniziale = {
    h: 2.5, areaA: modo === 2 ? 200 : 100, areaB: 300, pesoA: modo === 2 ? 100 : 200,
    pesoB: 400, ariaA: atmosfera, ariaB: atmosfera, zA: 0, quota: 1.5, x: modo > 2 ? 220 : 355,
    faccia: 100, volume: 2, oggetto: true, mostra: false, guida: "A"
  };
  const s = { ...iniziale };
  const due = modo >= 3;
  const mobili = modo >= 4;
  const ariaVariabile = modo === 5;
  const campo = (chiave, titolo, unita, min, max, passo, n = s[chiave]) =>
    valoreModificabile(chiave, titolo, unita, min, max, passo, n);
  radice.innerHTML = `
    <div class="pl-strumento">
      <svg class="pl-svg pl-svg-sonda" viewBox="0 0 720 345" role="img"></svg>
      <p class="pl-istruzione">Clicca nell’acqua per posizionare la sonda. Da tastiera, usa il controllo «Quota della sonda dal fondo».</p>
      <div class="pl-risultati">
        <div><h4>Pressione alla sonda</h4><dl data-pressione></dl></div>
        <div data-scheda-oggetto><h4>Oggetto alla quota della sonda</h4><dl data-oggetto></dl></div>
      </div>
      ${due ? '<div class="pl-risultati" data-pedane></div>' : ""}
    </div>
    <div class="pl-impostazioni">
      <fieldset><legend>Vasca e oggetto</legend><div class="pl-controlli">
        ${campo("h", "Profondità di riferimento", "m", 0.5, 6, 0.05)}
        ${campo("quota", "Quota della sonda dal fondo", "m", 0, s.h, 0.01)}
        <label class="pl-scelta"><input type="checkbox" data-oggetto-visibile checked> Mostra un oggetto alla sonda</label>
        <div class="pl-colonna" data-controlli-oggetto>
          ${campo("faccia", "Area della faccia", "cm²", 1, 500, 1)}
          <label class="pl-scelta"><input type="checkbox" data-spinta> Mostra la spinta di Archimede</label>
          <div data-volume hidden>${campo("volume", "Volume immerso", "L", 0.1, 20, 0.1)}</div>
        </div>
      </div></fieldset>
      ${modo >= 2 ? `
      <fieldset><legend>${due ? "Pedane" : "Pedana"}</legend>
        ${due ? `<label class="pl-scelta">Pedana guida <select data-guida><option>A</option><option>B</option></select></label>
          <p class="pl-istruzione">La pedana guida determina la pressione. L’altra è mantenuta alla quota impostata. La risultante indica il verso in cui partirebbe se liberata.</p>` : ""}
        <div class="pl-controlli pl-controlli-pedane">
          <div class="pl-colonna">
            ${campo("areaA", due ? "Area A" : "Area", "cm²", 20, 600, 1)}
            ${campo("pesoA", due ? "Peso su A" : "Peso sulla pedana", "N", 0, 1000, 1)}
            ${mobili ? campo("zA", "Spostamento Δh A", "m", -1, 1, 0.001) : ""}
            ${ariaVariabile ? campo("ariaA", "Pressione atmosferica su A", "kPa", 80, 120, 0.001) : ""}
          </div>
          ${due ? `<div class="pl-colonna">
            ${campo("areaB", "Area B", "cm²", 20, 600, 1)}
            ${campo("pesoB", "Peso su B", "N", 0, 1000, 1)}
            ${mobili ? campo("zB", "Spostamento Δh B", "m", -1, 1, 0.001, 0) : ""}
            ${ariaVariabile ? campo("ariaB", "Pressione atmosferica su B", "kPa", 80, 120, 0.001) : ""}
          </div>` : ""}
        </div>
      </fieldset>` : ""}
      ${pulsante("ripristina", "Ripristina i valori")}
    </div>`;
  const svg = radice.querySelector("svg");
  const risultatiPressione = radice.querySelector("[data-pressione]");
  const risultatiOggetto = radice.querySelector("[data-oggetto]");
  const risultatiPedane = radice.querySelector("[data-pedane]");
  let mappaSonda;

  function aggiorna() {
    const movimento = spostamenti(s.h, s.areaA, s.areaB, s.zA);
    s.zA = movimento.a;
    const zB = movimento.b;
    s.quota = limita(s.quota, 0, s.h + Math.max(s.zA, zB));
    const sondaZ = s.quota - s.h;
    const guidaB = due && s.guida === "B";
    const aria = guidaB ? s.ariaB : s.ariaA;
    const peso = modo === 1 ? 0 : guidaB ? s.pesoB : s.pesoA;
    const area = guidaB ? s.areaB : s.areaA;
    const quotaGuida = guidaB ? zB : s.zA;
    const leggi = z => pressione(aria, peso, area, quotaGuida, z);
    const p = leggi(sondaZ);
    const forzeA = forzePedana(leggi(s.zA).assoluta, s.ariaA, s.pesoA, s.areaA);
    const forzeB = forzePedana(leggi(zB).assoluta, s.ariaB, s.pesoB, s.areaB);

    risultatiPressione.innerHTML = riga(due ? `Atmosferica su ${s.guida}` : "Atmosferica", valore(p.aria, "kPa"), "pl-aria")
      + (modo > 1 ? riga(due ? `Carico su ${s.guida}` : "Carico della pedana", valore(p.carico, "kPa"), "pl-carico") : "")
      + riga("Contributo idrostatico", segno(p.idrostatica, "kPa"), "pl-idrostatica")
      + riga("Pressione assoluta", valore(p.assoluta, "kPa"), "pl-totale")
      + riga("Differenza rispetto all’aria" + (due ? ` su ${s.guida}` : ""), segno(p.assoluta - aria, "kPa"));
    risultatiOggetto.innerHTML = riga("Quota dal fondo", valore(s.quota, "m"))
      + riga("Forza sulla faccia", valore(forzaSuSuperficie(p.assoluta, s.faccia), "N"), "pl-totale")
      + (s.mostra ? riga("Spinta verso l’alto", valore(spinta(s.volume), "N"), "pl-spinta") : "");

    if (risultatiPedane) {
      risultatiPedane.innerHTML = [["A", s.zA, forzeA], ["B", zB, forzeB]].map(([id, z, forze]) =>
        `<div><h4>Pedana ${id}${s.guida === id ? " · guida" : ""}</h4><dl>
          ${mobili ? riga("Spostamento Δh", segno(z, "m")) : ""}
          ${riga("Forza del liquido ↑", valore(forze.liquido, "N"), "pl-idrostatica")}
          ${riga("Aria e peso ↓", valore(forze.esterno, "N"), "pl-carico")}
          ${riga("Risultante senza vincolo", `${segno(forze.risultante, "N")} · ${direzione(forze.risultante)}`, "pl-totale")}
        </dl></div>`).join("");
    }

    mappaSonda = vasca(svg, {
      ...s, modo, zB, forzaA: forzeA.risultante, forzaB: forzeB.risultante,
      sondaZ, sondaX: s.x, pressione: p.assoluta, mostraSpinta: s.oggetto && s.mostra, numero
    });
    sincronizza(radice, "quota", s.quota, 0, s.h + Math.max(s.zA, zB));
    if (mobili) {
      sincronizza(radice, "zA", s.zA, -movimento.massimoA, movimento.massimoA);
      sincronizza(radice, "zB", zB, -movimento.massimoB, movimento.massimoB);
    }
    radice.querySelector("[data-volume]").hidden = !s.mostra;
    radice.querySelector("[data-controlli-oggetto]").hidden = !s.oggetto;
    radice.querySelector("[data-scheda-oggetto]").hidden = !s.oggetto;
  }

  svg.addEventListener("click", evento => {
    const posizione = svg.createSVGPoint();
    posizione.x = evento.clientX;
    posizione.y = evento.clientY;
    const punto = posizione.matrixTransform(svg.getScreenCTM().inverse());
    const selezione = mappaSonda(punto.x, punto.y);
    if (!selezione) return;
    s.x = selezione.x;
    s.quota = selezione.z + s.h;
    aggiorna();
  });
  radice.addEventListener("input", evento => {
    const el = evento.target;
    if (el.matches("[data-oggetto-visibile]")) s.oggetto = el.checked;
    if (el.matches("[data-spinta]")) s.mostra = el.checked;
    if (el.matches("[data-guida]")) s.guida = el.value;
    if (el.dataset.campo) {
      const n = leggiCampo(el);
      if (n === null) return;
      if (el.dataset.campo === "zB") s.zA = -n * s.areaB / s.areaA;
      else s[el.dataset.campo] = n;
      sincronizza(radice, el.dataset.campo, n);
    }
    aggiorna();
  });
  radice.addEventListener("focusout", ({ target }) => {
    if (target.type !== "number") return;
    const chiave = target.dataset.campo;
    if (chiave === "zB") sincronizza(radice, chiave, -s.zA * s.areaA / s.areaB);
    else sincronizza(radice, chiave, s[chiave]);
  });
  radice.querySelector("[data-azione=ripristina]").addEventListener("click", () => {
    Object.assign(s, iniziale);
    for (const chiave of Object.keys(s)) if (typeof s[chiave] === "number") sincronizza(radice, chiave, s[chiave]);
    radice.querySelector("[data-spinta]").checked = false;
    radice.querySelector("[data-oggetto-visibile]").checked = true;
    if (due) radice.querySelector("[data-guida]").value = s.guida;
    aggiorna();
  });
  aggiorna();
}

function avviaGalleggiamento(radice) {
  const h = 2.5;
  const s = { volume: 2, peso: 9.81, profondita: 1.25 };
  radice.innerHTML = `
    <div class="pl-strumento">
      <svg class="pl-svg" viewBox="0 0 720 345" role="img"></svg>
      <div class="pl-risultati">
        <div><h4>Forze e immersione</h4><dl data-forze></dl></div>
        <div><h4>Se lasciato libero</h4><p data-esito></p><p data-stato role="status"></p></div>
      </div>
    </div>
    <div class="pl-impostazioni">
      <fieldset><legend>Oggetto</legend><div class="pl-controlli">
        ${valoreModificabile("volume", "Volume totale", "L", 0.1, 20, 0.1, s.volume)}
        ${valoreModificabile("peso", "Forza peso", "N", 0, 250, 0.01, s.peso)}
        ${valoreModificabile("profondita", "Profondità della faccia inferiore", "m", -0.5, h, 0.005, s.profondita)}
      </div></fieldset>
      <div class="pl-azioni">
        ${pulsante("palloncino", "Palloncino")}
        ${pulsante("parziale", "Parzialmente immerso")}
        ${pulsante("neutro", "Equilibrio in immersione")}
        ${pulsante("pesante", "Oggetto che affonda")}
      </div>
      <div class="pl-azioni">
        ${pulsante("libera", "Lascia libero")}
        ${pulsante("pausa", "Ferma")}
        ${pulsante("partenza", "Torna alla quota iniziale")}
      </div>
    </div>`;
  const svg = radice.querySelector("svg");
  const nota = radice.querySelector("[data-stato]");
  const forze = radice.querySelector("[data-forze]");
  const esito = radice.querySelector("[data-esito]");
  const pausa = radice.querySelector("[data-azione=pausa]");
  const partenza = radice.querySelector("[data-azione=partenza]");
  let frame = null;
  let quotaIniziale = null;
  const esiti = {
    neutro: "Raggiunge o mantiene l’immersione completa e può restare in equilibrio sott’acqua.",
    fondo: "Scende fino al fondo, dove l’appoggio equilibra la parte del peso che la spinta non compensa.",
    galleggia: "Si assesta in superficie quando il peso è uguale alla spinta.",
    superficie: "Sale fino alla superficie se parte immerso."
  };

  function ferma() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function aggiorna() {
    const lettura = immersione(s.volume, s.peso, s.profondita, h);
    galleggiamento(svg, { ...s, h, archimede: lettura.archimede, numero });
    const tipo = lettura.frazione === 1 ? "Completa" : lettura.frazione === 0 ? "Fuori dall’acqua" : "Parziale";
    forze.innerHTML = riga("Immersione", tipo)
      + riga("Volume immerso", valore(s.volume * lettura.frazione, "L"))
      + riga("Frazione immersa", valore(lettura.frazione * 100, "%"))
      + riga("Spinta verso l’alto", valore(lettura.archimede, "N"), "pl-spinta")
      + riga("Peso verso il basso", valore(s.peso, "N"), "pl-carico")
      + riga("Spinta meno peso", `${segno(lettura.risultante, "N")}${lettura.reazione ? "" : ` · ${direzione(lettura.risultante)}`}`, "pl-totale")
      + (lettura.reazione ? riga("Reazione del fondo ↑", valore(lettura.reazione, "N"))
        + riga("Risultante con l’appoggio", "0 N · equilibrio", "pl-totale") : "");
    esito.textContent = Math.abs(lettura.arrivo - s.profondita) < 1e-8
      ? "L’oggetto resta nella posizione attuale."
      : esiti[lettura.esito];
    sincronizza(radice, "profondita", s.profondita);
    pausa.disabled = frame === null;
    partenza.disabled = quotaIniziale === null;
    return lettura;
  }

  radice.addEventListener("input", ({ target }) => {
    if (!target.dataset.campo) return;
    const n = leggiCampo(target);
    if (n === null) return;
    ferma();
    quotaIniziale = null;
    s[target.dataset.campo] = n;
    sincronizza(radice, target.dataset.campo, n);
    nota.textContent = "";
    aggiorna();
  });
  radice.addEventListener("focusout", ({ target }) => {
    if (target.type === "number") sincronizza(radice, target.dataset.campo, s[target.dataset.campo]);
  });
  radice.addEventListener("click", ({ target }) => {
    const azione = target.dataset.azione;
    if (!azione) return;
    ferma();
    nota.textContent = "";
    if (azione === "pausa") nota.textContent = "Animazione ferma.";
    else if (azione === "partenza") {
      s.profondita = quotaIniziale;
      quotaIniziale = null;
    } else if (azione === "libera") {
      const arrivo = aggiorna().arrivo;
      const inizio = s.profondita;
      quotaIniziale ??= inizio;
      const termina = () => {
        frame = null;
        s.profondita = arrivo;
        nota.textContent = "Posizione finale raggiunta.";
        aggiorna();
      };
      if (Math.abs(arrivo - inizio) < 1e-8 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        termina();
        return;
      }
      const istante = performance.now();
      const anima = ora => {
        const t = limita((ora - istante) / 1700, 0, 1);
        if (t >= 1) return termina();
        s.profondita = inizio + (arrivo - inizio) * (t * t * (3 - 2 * t));
        frame = requestAnimationFrame(anima);
        aggiorna();
      };
      nota.textContent = "Oggetto lasciato libero.";
      frame = requestAnimationFrame(anima);
    } else {
      quotaIniziale = null;
      s.profondita = 1.25;
      if (azione === "palloncino") Object.assign(s, { volume: 3, peso: 0.1 });
      if (azione === "parziale") Object.assign(s, { volume: 2, peso: 9.81, profondita: 0.4 * altezzaOggetto });
      if (azione === "neutro") s.peso = spinta(s.volume);
      if (azione === "pesante") s.peso = 1.25 * spinta(s.volume);
      for (const chiave of Object.keys(s)) sincronizza(radice, chiave, s[chiave]);
    }
    aggiorna();
  });
  aggiorna();
}

for (const radice of document.querySelectorAll("[data-pressione-lab]")) {
  const modo = Number(radice.dataset.pressioneLab);
  if (modo === 6) avviaGalleggiamento(radice);
  else avviaVasca(radice, modo);
}
