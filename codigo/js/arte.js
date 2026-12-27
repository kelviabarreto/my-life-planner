/* Desenhos dos temas prontos, feitos com as mesmas peças dos adesivos. Cada tema com desenho tem três imagens:
   fundo (estampa bem clara, repetida atrás da página), jardim (faixa no fim da página) e cartao (canto do cartão do dia).
   Na estampa só entram tons quase iguais ao fundo, para o texto por cima continuar legível. */
import { PARTS, uri } from './adesivos.js';
const { p, l, c, e, leaf, rose, tulip, daisy, spark, paint } = PARTS;
const at = (x, y, z, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${z})">${s}</g>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><g stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
const pale = (s, fill, line) => s.replace(/fill="(?!none)[^"]*"/g, `fill="${fill}"`).replace(/stroke="(?!none)[^"]*"/g, `stroke="${line}"`);

const bee = e(-5, -15, 7, 12, 'W', 'D', -28) + e(6, -16, 7, 12, 'W', 'D', 14) + p('M-20 1L-27 3-20 6z', 'D') + e(0, 2, 21, 14, 'Y')
  + l('M-9-10C-13-3-13 7-9 14M0-11.500C-3-4-3 8 0 15.500', 'D', 5) + l('M14-9C15-16 19-19 23-19M18-7C20-12 24-14 28-13', 'D', 1.8) + c(12, 0, 1.9, 'D', 'none') + l('M11 6Q14 9 17 6', 'D', 1.6);
const trail = d => `<path d="${d}" fill="none" stroke="D" stroke-width="2" stroke-dasharray="1 8"/>`;
const hex = p('M0-20L17.300-10V10L0 20-17.300 10V-10z', 'L', 'M'), comb = hex + at(36, 0, 1, hex) + at(18, 31, 1, hex);
const stem = (x, y, h) => l(`M${x} ${y}V${h}`, 'K', 2.6);
const bloom = (x, y, f, a = 26, b = 154) => stem(x, y, 92) + leaf(x, 80, -a, .8) + leaf(x, 74, -b, .7) + f;

const make = (color, tones, fundo, jardim, cartao) => ({ fundo: uri(svg(420, 520, pale(paint(fundo, color), ...tones))), jardim: uri(svg(360, 90, paint(jardim, color))), cartao: uri(svg(104, 104, paint(cartao, color))) });
export const ART = {
  abelhas: make('amarelo', ['#fffaea', '#fdefc4'],
    at(80, 90, 1.1, bee, -10) + trail('M46 100C10 116 6 160 44 166 78 170 74 132 48 140') + at(300, 60, 1, comb) + at(330, 270, 1.1, `<g transform="scale(-1 1)">${bee}</g>`, 8) + trail('M364 278C396 292 402 330 370 340')
    + daisy(190, 210, 1.3) + at(70, 330, 1, comb) + daisy(390, 440, 1) + at(210, 440, .95, bee, -18) + trail('M178 454C150 470 128 462 118 486'),
    bloom(26, 52, daisy(26, 44, .95)) + bloom(82, 66, daisy(82, 60, .7, 'Y')) + bloom(136, 48, daisy(136, 40, 1)) + bloom(214, 62, daisy(214, 56, .8)) + bloom(268, 50, daisy(268, 42, .95, 'Y')) + bloom(330, 64, daisy(330, 58, .75))
    + at(176, 26, .8, bee, -8) + trail('M152 32C136 20 116 12 98 22') + at(304, 22, .65, bee, 6),
    at(66, 38, 1.1, bee, -12) + trail('M36 48C10 58 12 84 38 82 56 80 50 62 36 70')),
  flores: make('rosa', ['#ffe9f0', '#fddbe6'],
    rose(80, 90, 1.7) + leaf(112, 112, 30, 1.4) + leaf(52, 118, 150, 1.4) + daisy(290, 70, 1.6) + at(190, 230, 1.5, tulip(0, 0, 0) + l('M0 2V34', 'K') + leaf(0, 26, -30)) + rose(350, 260, 1.4) + leaf(322, 280, 160, 1.2) + daisy(70, 340, 1.3)
    + at(230, 430, 1, rose(0, 0, 1.5) + leaf(28, 20, 30, 1.3) + leaf(-24, 24, 150, 1.3)) + at(380, 450, 1.3, tulip(0, 0, 14)) + spark(180, 90, .8) + spark(300, 370, .8) + spark(110, 220, .7),
    bloom(28, 44, rose(28, 34, .95)) + bloom(80, 62, daisy(80, 56, .75)) + bloom(130, 48, tulip(130, 50, 0)) + bloom(184, 56, rose(184, 48, .8)) + bloom(236, 46, daisy(236, 38, .95)) + bloom(286, 60, tulip(286, 62, 0, 'L')) + bloom(334, 50, rose(334, 40, .85)),
    leaf(38, 30, 170, 1.2) + leaf(74, 66, 80, 1.2) + leaf(44, 52, 130, 1.1) + rose(66, 36, 1.15) + daisy(90, 72, .6) + daisy(30, 18, .55)),
};
