import {
  atmosfera, altezzaOggetto, limita, spostamenti, pressione,
  forzaSuSuperficie, forzePedana, spinta, immersione
} from "./modello.mjs";
import { vasca, dettaglioSonda, galleggiamento } from "./diagrammi.mjs";

const numero = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format;
const valore = (n, unita) => `${numero(Math.abs(n) < 0.0005 ? 0 : n)} ${unita}`;
const segno = (n, unita) => `${n >= 0.0005 ? "+" : ""}${valore(n, unita)}`;
const direzione = n => Math.abs(n) < 0.0005 ? "equilibrio" : n > 0 ? "verso l’alto" : "verso il basso";
const riga = (titolo, contenuto, classe = "") => `<div class="${classe}"><dt>${titolo}</dt><dd>${contenuto}</dd></div>`;
const pulsante = (azione, etichetta) => `<button type="button" class="pl-pulsante" data-azione="${azione}">${etichetta}</button>`;
const selettoreVettori = `<label class="pl-scelta">Frecce
  <select data-vettori><option value="pressione">Pressioni</option><option value="forze">Forze</option></select>
</label>`;
const dettaglio = `<svg class="pl-svg pl-svg-dettaglio" viewBox="0 0 300 205" role="img"></svg>`;
const legendaForze = `<span class="pl-idrostatica">Liquido</span> <span class="pl-aria">Aria</span>
  <span class="pl-carico">Peso</span> <span class="pl-spinta">Spinta di Archimede</span> <span class="pl-totale">Risultante</span>`;
const legendaPressioni = `<span class="pl-idrostatica">Pressione del liquido</span> <span class="pl-aria">Pressione dell’aria</span>`;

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
    faccia: 100, volume: 2, larghezza: 4, oggetto: true, mostra: false, guida: "A",
    vettori: modo <= 2 ? "pressione" : "forze", zoom: false
  };
  const s = { ...iniziale };
  const due = modo >= 3;
  const mobili = modo >= 4;
  const ariaVariabile = modo === 5;
  const campo = (chiave, titolo, unita, min, max, passo, n = s[chiave]) =>
    valoreModificabile(chiave, titolo, unita, min, max, passo, n);
  const campiPiscina = `<fieldset class="pl-sezione"><legend>Piscina</legend>
    <div class="pl-controlli">
      ${campo("h", "Profondità di riferimento", "m", 0.5, 100, 0.05)}
      ${modo === 1 ? campo("larghezza", "Larghezza", "m", 1, 5, 0.01) : ""}
    </div>
  </fieldset>`;
  const campiPedana = id => `<div class="pl-scheda"><h4>Pedana${due ? " " + id : ""}</h4>
    ${campo("area" + id, due ? "Area " + id : "Area", "cm²", 20, 600, 1)}
    ${campo("peso" + id, due ? "Peso su " + id : "Peso sulla pedana", "N", 0, 1000, 1)}
    ${ariaVariabile ? campo("aria" + id, "Pressione atmosferica su " + id, "kPa", 80, 120, 0.001) : ""}
    <dl data-pedana-risultati="${id}"></dl>
  </div>`;
  radice.innerHTML = `
    <div class="pl-strumento">
      <div class="pl-barra">
        ${selettoreVettori}
        ${due ? `<label class="pl-scelta">Pedana guida <select data-guida><option>A</option><option>B</option></select></label>` : ""}
        ${mobili ? `<label class="pl-scelta"><input type="checkbox" data-zoom> Ingrandisci la zona delle pedane</label>` : ""}
      </div>
      <div class="${modo === 1 ? "pl-vista-doppia" : ""}">
        <svg class="pl-svg pl-svg-sonda" viewBox="0 0 720 365" role="img"></svg>
        ${modo === 1 ? dettaglio : ""}
      </div>
      <div class="pl-controlli-figura">
        <p class="pl-legenda" data-legenda></p>
        ${mobili ? `<fieldset class="pl-sezione"><legend>Sposta le pedane</legend>
          <div class="pl-controlli">
            ${campo("zA", "Spostamento Δh A", "m", -1, 1, 0.001)}
            ${campo("zB", "Spostamento Δh B", "m", -1, 1, 0.001, 0)}
          </div>
          <p class="pl-istruzione">Usa i cursori oppure trascina le pedane nella figura.</p>
        </fieldset>` : ""}
        <ul class="pl-sintesi" data-sintesi></ul>
        <p class="pl-istruzione">Clicca nell’acqua per spostare la sonda, oppure regola la sua quota dal fondo.</p>
      </div>
      ${modo === 1 ? campiPiscina : `
        <fieldset class="pl-sezione"><legend>${due ? "Pedane" : "Pedana"}</legend>
          <div class="pl-controlli">${campiPedana("A")}${due ? campiPedana("B") : ""}</div>
        </fieldset>`}
      <div class="pl-controlli pl-gruppi">
        <fieldset class="pl-sezione"><legend>Sonda</legend>
          ${campo("quota", "Quota dal fondo", "m", 0, s.h, 0.01)}
          <dl data-pressione></dl>
        </fieldset>
        <fieldset class="pl-sezione"><legend>Oggetto sonda</legend>
          <label class="pl-scelta"><input type="checkbox" data-oggetto-visibile checked> Mostra l’oggetto</label>
          <div class="pl-colonna" data-controlli-oggetto>
            ${campo("faccia", "Area della faccia quadrata", "cm²", 1, 500, 1)}
            ${campo("volume", "Volume immerso", "L", 0.1, 20, 0.1)}
            <label class="pl-scelta"><input type="checkbox" data-spinta> Mostra la spinta di Archimede</label>
            <dl data-oggetto></dl>
            ${modo > 1 ? dettaglio : ""}
          </div>
        </fieldset>
      </div>
      ${modo > 1 ? campiPiscina : ""}
      ${pulsante("ripristina", "Ripristina i valori")}
    </div>`;
  const svg = radice.querySelector(".pl-svg-sonda");
  const svgDettaglio = radice.querySelector(".pl-svg-dettaglio");
  const risultatiPressione = radice.querySelector("[data-pressione]");
  const risultatiOggetto = radice.querySelector("[data-oggetto]");
  const sintesi = radice.querySelector("[data-sintesi]");
  let mappaSonda;
  radice.querySelector("[data-vettori]").value = s.vettori;

  function aggiornaPedana(id, z, p, aria, peso, forze) {
    const risultati = radice.querySelector(`[data-pedana-risultati="${id}"]`);
    if (!risultati) return;
    risultati.innerHTML = (mobili ? riga("Spostamento Δh", segno(z, "m")) : "")
      + (s.vettori === "pressione" ? riga("Pressione del liquido ↑", valore(p, "kPa"), "pl-idrostatica")
        + riga("Pressione dell’aria ↓", valore(aria, "kPa"), "pl-aria")
        : riga("Forza del liquido ↑", valore(forze.liquido, "N"), "pl-idrostatica")
        + riga("Forza dell’aria ↓", valore(forze.aria, "N"), "pl-aria")
        + riga("Peso ↓", valore(peso, "N"), "pl-carico"))
      + (due ? riga("Risultante senza vincolo", `${segno(forze.risultante, "N")} · ${direzione(forze.risultante)}`, "pl-totale") : "");
  }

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
    const pA = leggi(s.zA).assoluta, pB = leggi(zB).assoluta;
    const forzeA = forzePedana(pA, s.ariaA, s.pesoA, s.areaA);
    const forzeB = forzePedana(pB, s.ariaB, s.pesoB, s.areaB);
    const forza = forzaSuSuperficie(p.assoluta, s.faccia);

    risultatiPressione.innerHTML = riga(due ? `Atmosferica su ${s.guida}` : "Atmosferica", valore(p.aria, "kPa"), "pl-aria")
      + (modo > 1 ? riga(due ? `Carico su ${s.guida}` : "Carico della pedana", valore(p.carico, "kPa"), "pl-carico") : "")
      + riga("Contributo idrostatico", segno(p.idrostatica, "kPa"), "pl-idrostatica")
      + riga("Pressione assoluta", valore(p.assoluta, "kPa"), "pl-totale")
      + riga("Differenza rispetto all’aria" + (due ? ` su ${s.guida}` : ""), segno(p.assoluta - aria, "kPa"));
    risultatiOggetto.innerHTML = riga("Forza sulla faccia", valore(forza, "N"), "pl-idrostatica")
      + (s.mostra ? riga("Spinta verso l’alto", valore(spinta(s.volume), "N"), "pl-spinta") : "");

    aggiornaPedana("A", s.zA, pA, s.ariaA, s.pesoA, forzeA);
    aggiornaPedana("B", zB, pB, s.ariaB, s.pesoB, forzeB);
    sintesi.innerHTML = `<li>Sonda <strong>${valore(p.assoluta, "kPa")}</strong></li>`
      + (modo === 2 ? `<li>Carico <strong>${segno(p.carico, "kPa")}</strong></li>` : "")
      + (due ? `<li>Risultante A <strong>${segno(forzeA.risultante, "N")}</strong></li>
        <li>Risultante B <strong>${segno(forzeB.risultante, "N")}</strong></li>` : "")
      + (modo === 1 && s.oggetto ? `<li>Forza sulla faccia <strong>${valore(forza, "N")}</strong></li>` : "");
    radice.querySelector("[data-legenda]").innerHTML = s.vettori === "pressione" ? legendaPressioni
      : (modo === 1 ? '<span class="pl-idrostatica">Forza sulla faccia</span> <span class="pl-spinta">Spinta di Archimede</span>' : legendaForze);
    mappaSonda = vasca(svg, {
      ...s, modo, zB, pA, pB, forzeA, forzeB, sondaZ, sondaX: s.x, pressione: p.assoluta, numero
    });
    if (s.oggetto) dettaglioSonda(svgDettaglio, {
      area: s.faccia, volume: s.volume, pressione: p.assoluta, forza,
      archimede: s.mostra ? spinta(s.volume) : null, vettori: s.vettori, numero
    });
    svgDettaglio.toggleAttribute("hidden", !s.oggetto);
    sincronizza(radice, "quota", s.quota, 0, s.h + Math.max(s.zA, zB));
    if (mobili) {
      sincronizza(radice, "zA", s.zA, -movimento.massimoA, movimento.massimoA);
      sincronizza(radice, "zB", zB, -movimento.massimoB, movimento.massimoB);
    }
    radice.querySelector("[data-controlli-oggetto]").hidden = !s.oggetto;
  }

  function puntoSvg(evento) {
    const posizione = svg.createSVGPoint();
    posizione.x = evento.clientX;
    posizione.y = evento.clientY;
    return posizione.matrixTransform(svg.getScreenCTM().inverse());
  }

  let trascinamento;
  let ignoraClick = false;
  svg.addEventListener("click", evento => {
    if (ignoraClick || evento.target.dataset.pedana) return;
    const punto = puntoSvg(evento);
    const selezione = mappaSonda.sonda(punto.x, punto.y);
    if (!selezione) return;
    s.x = selezione.x;
    s.quota = selezione.z + s.h;
    aggiorna();
  });
  if (mobili) {
    svg.addEventListener("pointerdown", evento => {
      const id = evento.target.dataset.pedana;
      if (!id || evento.button !== 0 || trascinamento) return;
      const attuale = spostamenti(s.h, s.areaA, s.areaB, s.zA);
      const quotaDaY = mappaSonda.quotaDaY;
      const offset = (id === "A" ? attuale.a : attuale.b) - quotaDaY(puntoSvg(evento).y);
      trascinamento = { id, puntatore: evento.pointerId, quotaDaY, offset };
      svg.setPointerCapture(evento.pointerId);
      ignoraClick = true;
    });
    svg.addEventListener("pointermove", evento => {
      if (trascinamento?.puntatore !== evento.pointerId) return;
      const z = trascinamento.quotaDaY(puntoSvg(evento).y) + trascinamento.offset;
      s.zA = trascinamento.id === "A" ? z : -z * s.areaB / s.areaA;
      aggiorna();
    });
    svg.addEventListener("lostpointercapture", () => {
      trascinamento = null;
      setTimeout(() => { ignoraClick = false; }, 0);
    });
  }
  radice.addEventListener("input", evento => {
    const el = evento.target;
    if (el.matches("[data-oggetto-visibile]")) s.oggetto = el.checked;
    if (el.matches("[data-spinta]")) s.mostra = el.checked;
    if (el.matches("[data-guida]")) s.guida = el.value;
    if (el.matches("[data-vettori]")) s.vettori = el.value;
    if (el.matches("[data-zoom]")) s.zoom = el.checked;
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
    radice.querySelector("[data-vettori]").value = s.vettori;
    if (mobili) radice.querySelector("[data-zoom]").checked = false;
    if (due) radice.querySelector("[data-guida]").value = s.guida;
    aggiorna();
  });
  aggiorna();
}

function avviaGalleggiamento(radice) {
  const s = { h: 2.5, larghezza: 4, volume: 2, peso: 9.81, profondita: 1.25, vettori: "forze" };
  const campo = (chiave, titolo, unita, min, max, passo) =>
    valoreModificabile(chiave, titolo, unita, min, max, passo, s[chiave]);
  radice.innerHTML = `
    <div class="pl-strumento">
      <div class="pl-barra">${selettoreVettori}</div>
      <div class="pl-vista-doppia">
        <svg class="pl-svg pl-svg-vasca" viewBox="0 0 720 365" role="img"></svg>
        ${dettaglio}
      </div>
      <div class="pl-controlli-figura">
        <p class="pl-legenda" data-legenda></p>
        ${campo("profondita", "Profondità della faccia inferiore", "m", -0.5, s.h, 0.005)}
        <div class="pl-azioni">
          ${pulsante("libera", "Lascia libero")}
          ${pulsante("pausa", "Ferma")}
          ${pulsante("partenza", "Torna alla quota iniziale")}
        </div>
      </div>
      <div class="pl-risultati">
        <div><h4>Forze e immersione</h4><dl data-forze></dl></div>
        <div><h4>Se lasciato libero</h4><p data-esito></p><p data-stato role="status"></p></div>
      </div>
      <fieldset class="pl-sezione"><legend>Oggetto</legend><div class="pl-controlli">
        ${campo("volume", "Volume totale", "L", 0.1, 20, 0.1)}
        ${campo("peso", "Forza peso", "N", 0, 250, 0.01)}
      </div></fieldset>
      <div class="pl-azioni">
        ${pulsante("palloncino", "Palloncino")}
        ${pulsante("parziale", "Parzialmente immerso")}
        ${pulsante("neutro", "Equilibrio in immersione")}
        ${pulsante("pesante", "Oggetto che affonda")}
      </div>
      <fieldset class="pl-sezione"><legend>Piscina</legend><div class="pl-controlli">
        ${campo("h", "Profondità", "m", 0.5, 100, 0.05)}
        ${campo("larghezza", "Larghezza", "m", 1, 5, 0.01)}
      </div></fieldset>
    </div>`;
  const svg = radice.querySelector(".pl-svg-vasca");
  const svgDettaglio = radice.querySelector(".pl-svg-dettaglio");
  radice.querySelector("[data-vettori]").value = s.vettori;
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
    s.profondita = limita(s.profondita, -0.5, s.h);
    const lettura = immersione(s.volume, s.peso, s.profondita, s.h);
    galleggiamento(svg, svgDettaglio, { ...s, lettura, numero });
    radice.querySelector("[data-legenda]").innerHTML = s.vettori === "pressione"
      ? '<span class="pl-idrostatica">Pressione dell’acqua rispetto all’aria</span>'
      : '<span class="pl-spinta">Spinta</span> <span class="pl-carico">Peso</span> <span class="pl-idrostatica">Appoggio del fondo</span> <span class="pl-totale">Risultante</span>';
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
    sincronizza(radice, "profondita", s.profondita, -0.5, s.h);
    pausa.disabled = frame === null;
    partenza.disabled = quotaIniziale === null;
    return lettura;
  }

  radice.addEventListener("input", ({ target }) => {
    if (target.matches("[data-vettori]")) {
      s.vettori = target.value;
      aggiorna();
      return;
    }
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
      sincronizza(radice, "volume", s.volume);
      sincronizza(radice, "peso", s.peso);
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
