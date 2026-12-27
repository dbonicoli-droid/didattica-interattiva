import assert from "node:assert/strict";
import {
  atmosfera, pressione, spostamenti, forzePedana, forzaSuSuperficie, dimensioniPrisma, spinta, immersione
} from "../assets/pressione/modello.mjs";

function quasi(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, `Atteso ${b}, calcolato ${a}`);
}

const aperta = pressione(atmosfera, 0, 100, 0, -2);
quasi(aperta.idrostatica, 19.62);
quasi(forzaSuSuperficie(aperta.assoluta, 100), 1209.45);
quasi(pressione(atmosfera, 100, 200, 0, -2).carico, 5);
quasi(pressione(100, 200, 100, -0.15, 0.05).idrostatica, -1.962);
quasi(forzePedana(pressione(atmosfera, 200, 100, 0, 0).assoluta, atmosfera, 400, 300).risultante, 200);
quasi(forzePedana(100, 95, 0, 300).risultante, 150);
quasi(forzePedana(95, 100, 0, 300).risultante, -150);
quasi(forzePedana(atmosfera, atmosfera, 0, 300).risultante, 0);

for (const [areaA, areaB] of [[100, 300], [300, 100], [100, 100]]) {
  for (const richiesta of [-20, -0.15, 0, 0.15, 20]) {
    const z = spostamenti(2, areaA, areaB, richiesta);
    quasi(z.a * areaA + z.b * areaB, 0);
    assert.ok(Math.abs(z.a) <= 1 && Math.abs(z.b) <= 1);
  }
}
quasi(spostamenti(2, 100, 300, -0.15).b, 0.05);
quasi(pressione(atmosfera, 0, 100, 0, -100).idrostatica, 981);
const movimentoProfondo = spostamenti(100, 20, 600, 100);
quasi(movimentoProfondo.a - movimentoProfondo.b, 7.5);
assert.ok(pressione(80, 0, 600, movimentoProfondo.b, movimentoProfondo.a).assoluta > 0);
const prisma = dimensioniPrisma(100, 2);
quasi(prisma.lato, 0.1);
quasi(prisma.altezza, 0.2);
quasi(dimensioniPrisma(100, 4).altezza, 0.4);

quasi(spinta(2), 19.62);
const parziale = immersione(2, 9.81, 0.25, 2.5);
quasi(parziale.frazione, 0.5);
quasi(parziale.risultante, 0);
quasi(parziale.arrivo, 0.25);
const palloncino = immersione(3, 0.1, 1, 2.5);
assert.ok(palloncino.risultante > 0);
assert.ok(palloncino.arrivo > 0 && palloncino.arrivo < 0.01);
quasi(immersione(2, 19.62, 1.5, 2.5).arrivo, 1.5);
quasi(immersione(2, 19.62, 0.25, 2.5).arrivo, 0.5);
const pesante = immersione(2, 25, 2.5, 2.5);
quasi(pesante.arrivo, 2.5);
quasi(pesante.reazione, 5.38);
quasi(pesante.risultante + pesante.reazione, 0);
console.log("Pressione, spostamenti delle pedane e galleggiamento: verifiche superate.");
