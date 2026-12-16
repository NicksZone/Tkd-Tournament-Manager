import ExcelJS from "exceljs";
import path from "path";
import { fileURLToPath } from "url";
import { getTournament, getTournamentMatches } from "../models/tournamentModel.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(__dirname, "..", "assets", "bracket-template.xlsx");
const SHEET_FOR_SIZE = { 4: "ბადე 4", 8: "ბადე 8", 16: "ბადე 16", 32: "ბადე 32" };

const colOf = (addr) => ExcelJS.utils?.decodeAddress
  ? ExcelJS.utils.decodeAddress(addr).col
  : addr.replace(/\d+/g, "").split("").reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0);
const rowOf = (addr) => Number(addr.replace(/\D+/g, ""));
const colName = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

/**
 * Template layout, discovered rather than hardcoded:
 *   column C/AA holds the seed number and the merged band beside it holds the
 *   contestant display text. A neighbouring spare row is retained by the template.
 */
function readTemplateLayout(ws, size) {
  const merges = (ws.model.merges || []).map(r => {
    const [a, b] = r.split(":");
    return { row: rowOf(a), c1: colOf(a), c2: colOf(b), addr: a };
  });

  const seeds = [];
  const header = {};
  ws.eachRow({ includeEmpty: true }, (row, r) => {
    row.eachCell({ includeEmpty: true }, (cell, c) => {
      const v = cell.value;
      const addr = ws.getCell(r, c).address;
      if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= size) {
        if (!seeds.some(s => s.seed === v)) seeds.push({ seed: v, row: r, col: c, addr });
      } else if (typeof v === "string") {
        if (/Championship|Open/i.test(v) && !header.title) header.title = addr;
        else if (/Tournament date/i.test(v) && !header.date) header.date = addr;
        else if (/Contestant/i.test(v) && !header.category) header.category = addr;
        else if (/competit[io]on date/i.test(v) && !header.compDate) header.compDate = addr;
      }
    });
  });

  // seeds sit in two columns: the lower one is the left half of the draw
  const cols = [...new Set(seeds.map(s => s.col))].sort((a, b) => a - b);
  const leftCol = cols[0], rightCol = cols[cols.length - 1];

  for (const s of seeds) {
    const isLeft = s.col === leftCol;
    s.isLeft = isLeft;
    // name band: merge on the same row, immediately outside the seed column
    const band = merges.find(m => m.row === s.row && (isLeft ? m.c1 === s.col + 1 : m.c2 === s.col - 1));
    s.nameAddr = band ? band.addr : ws.getCell(s.row, isLeft ? s.col + 1 : s.col - 1).address;
    s.bandC1 = band ? band.c1 : (isLeft ? s.col + 1 : s.col - 1);
    // Spare line: same band on the neighbouring row (below for top athlete, above for bottom).
    const spare = merges.find(m => m.c1 === s.bandC1 && (m.row === s.row + 1 || m.row === s.row - 1)
      && !seeds.some(o => o.row === m.row && o.col === s.col));
    s.clubAddr = spare ? spare.addr : null;
    // fight number: the free column just outside the seed column
    s.fightAddr = ws.getCell(s.row, isLeft ? Math.max(1, s.col - 1) : s.col + 1).address;
  }
  return { seeds, header, leftCol, rightCol };
}

function cloneSheet(src, out, name) {
  const dst = out.addWorksheet(name, { pageSetup: { ...src.pageSetup } });
  src.columns.forEach((col, i) => { if (col?.width) dst.getColumn(i + 1).width = col.width; });
  src.eachRow({ includeEmpty: true }, (row, rn) => {
    const dr = dst.getRow(rn);
    if (row.height) dr.height = row.height;
    row.eachCell({ includeEmpty: true }, (cell, cn) => {
      const dc = dr.getCell(cn);
      dc.value = cell.value;
      if (cell.style) dc.style = JSON.parse(JSON.stringify(cell.style));
    });
  });
  (src.model.merges || []).forEach(m => { try { dst.mergeCells(m); } catch {} });
  return dst;
}

const safeSheetName = (raw, used) => {
  let n = String(raw).replace(/[\\/*?:[\]]/g, "-").slice(0, 28) || "Bracket";
  const base = n; let i = 2;
  while (used.has(n)) n = `${base.slice(0, 25)}(${i++})`;
  used.add(n);
  return n;
};

export async function buildBracketWorkbook(tournamentId) {
  const [tournament, { matches, groupLabels }] = await Promise.all([
    getTournament(tournamentId),
    getTournamentMatches(tournamentId),
  ]);
  if (!matches.length) {
    const err = new Error("This tournament has no brackets yet");
    err.status = 404;
    throw err;
  }

  const tpl = new ExcelJS.Workbook();
  await tpl.xlsx.readFile(TEMPLATE);
  const layouts = {};
  for (const [size, sheetName] of Object.entries(SHEET_FOR_SIZE)) {
    const ws = tpl.getWorksheet(sheetName);
    if (ws) layouts[size] = { ws, ...readTemplateLayout(ws, Number(size)) };
  }

  const groups = new Map();
  for (const m of matches) {
    if (!groups.has(m.group_key)) groups.set(m.group_key, []);
    groups.get(m.group_key).push(m);
  }

  const out = new ExcelJS.Workbook();
  out.creator = "Tournament System";
  const used = new Set();
  const dateStr = tournament?.date ? new Date(tournament.date).toLocaleDateString() : "";
  let sheets = 0;

  const ordered = [...groups.entries()].sort((a, b) =>
    Math.min(...a[1].map(m => m.fight_number ?? Infinity)) -
    Math.min(...b[1].map(m => m.fight_number ?? Infinity)));

  for (const [groupKey, list] of ordered) {
    const fedIds = new Set(list.map(m => m.next_match_id).filter(Boolean));
    const firstRound = list.filter(m => !fedIds.has(m.id)).sort((a, b) => (a.fight_number ?? 0) - (b.fight_number ?? 0));
    const entrants = new Set(list.flatMap(m => [m.athlete1_id, m.athlete2_id]).filter(Boolean));
    if (!entrants.size) continue;

    const size = Math.min(32, Math.max(4, Math.pow(2, Math.ceil(Math.log2(Math.max(2, firstRound.length * 2))))));
    const layout = layouts[size] || layouts[32];
    if (!layout) continue;

    // seed -> athlete, and seed -> the fight it appears in
    const bySeed = new Map();
    for (const m of firstRound) {
      if (m.athlete1_seed) bySeed.set(m.athlete1_seed, {
        name: `${m.athlete1_first_name ?? ""} ${m.athlete1_last_name ?? ""}`.trim(),
        club: m.athlete1_club || "", fight: m.fight_number ?? null,
      });
      if (m.athlete2_seed) bySeed.set(m.athlete2_seed, {
        name: `${m.athlete2_first_name ?? ""} ${m.athlete2_last_name ?? ""}`.trim(),
        club: m.athlete2_club || "", fight: m.fight_number ?? null,
      });
    }

    const label = groupLabels?.[groupKey] || {};
    const gender = label.gender ? label.gender.charAt(0).toUpperCase() + label.gender.slice(1) : "";
    const title = [gender, label.category, label.weight ? `(${label.weight} kg)` : "", label.ageGroup]
      .filter(Boolean).join(" ") || groupKey;

    const dst = cloneSheet(layout.ws, out, safeSheetName(title, used));

    const seenFights = new Set();
    for (const s of layout.seeds) {
      const a = bySeed.get(s.seed);
      // Keep the athlete and club together in the contestant band rather than
      // placing the club in the neighbouring template cell.
      dst.getCell(s.nameAddr).value = a
        ? [a.name, a.club ? `[${a.club}]` : ""].filter(Boolean).join(" ")
        : null;
      if (s.clubAddr) dst.getCell(s.clubAddr).value = null;
      // one fight number per match, on the top athlete's row
      if (a && a.fight != null && !seenFights.has(a.fight)) {
        seenFights.add(a.fight);
        const cell = dst.getCell(s.fightAddr);
        cell.value = a.fight;
        cell.font = { size: 7, italic: true, color: { argb: "FF808080" } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
      }
    }

    const h = layout.header;
    if (h.title) dst.getCell(h.title).value = tournament?.name || "";
    if (h.date) dst.getCell(h.date).value = dateStr ? `Tournament date: ${dateStr}` : "";
    if (h.category) dst.getCell(h.category).value = `${title}   -   Contestants: ${entrants.size}`;
    if (h.compDate) dst.getCell(h.compDate).value = tournament?.location ? `Location: ${tournament.location}` : "";
    sheets++;
  }

  if (!sheets) {
    const err = new Error("No brackets with athletes to export");
    err.status = 404;
    throw err;
  }
  return out;
}
