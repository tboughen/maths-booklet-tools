/**
 * NP15 families for money (Year 9, taught from 3 February 2027). Prices and pay are believable for the UK in 2026 to
 * 2027: the National Living Wage is £12.71 an hour from April 2026, so hourly pay here (basic, by the item and from a total or a salary) is £12.75 to £18; exchange rates
 * sit near late-2026 rates (£1 = 1.12 to 1.20 euros, 1.25 to 1.38 US dollars).
 *
 * - np15.05-pay (NP15.05): two rates of pay in a week (JUN 2018 3F Q10: weekday £8.40, weekend £11.20 an hour),
 *   overtime at time and a half or double time, and which of two people has the higher hourly rate of pay (NOV 2017
 *   2F Q13: 46p a hat at 17 hats an hour against £266 for 35 hours; MOCK SET 02 1F Q7a).
 * - np15.05-exchange-rate (NP15.05): change pounds into another currency and back (JUN 2017 3F Q14, MOCK SET 05 2H
 *   Q3), where something is cheaper (NOV 2017 3F Q20, London against New York), and the greatest number of notes
 *   (JUN 2019 3F Q21, 200 rand notes for £850; MOCK SET 08 2F Q17). Currencies are written in words: the worksheet
 *   font has no € sign (the A7.10 conversion graphs do the same), and "dollars" is never left as a bare "$".
 * - np15.08-offers (NP15.08, beyond np17.05-best-buy's two packs): special offers at two shops for a number of items
 *   (MOCK SET 06 1F Q6: 5 tins for £3.00 against 4 tins for £2.00, 10 tins), a percentage off against a percentage
 *   extra (NOV 2018 1F Q18: 400 g, 20% off £5 against 400 g plus 30% extra for £5), and the best of three sizes
 *   (MOCK SET 08 3F Q17 rice, NOV 2020 3F Q15 batteries, NOV 2019 2F Q14 compost).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { compare, div, mul } from "../engine/fraction";
import { cell, checkTemplate, dec, F, givenTable, h, line, money, np15Card, PEOPLE, possessive, pounds, price, Pronoun, pronoun, step, t, table, wholePence } from "./np15-helpers";

const name = (i: number) => PEOPLE[i][0];

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.05-pay                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

const PLACES = ["a café", "a restaurant", "a shop", "a garden centre", "a cinema", "a hotel"] as const;
const PAY_MODES = ["rates", "overtime", "compare"] as const;
// The second person's pay: by the hour, by the item, or by the year.
const OTHER = ["hour", "item", "year"] as const;
/** The lowest hourly pay in pence: just above the adult National Living Wage (£12.71 from April 2026). */
export const MIN_PAY = 1275;
const ITEMS_MADE = [["hats", "hat"], ["badges", "badge"], ["cards", "card"], ["candles", "candle"]] as const;

export type PayValues = {
  mode: (typeof PAY_MODES)[number];
  who: number; other: number; place: number;
  /** rates: weekday and weekend pence an hour; overtime: basic pence an hour; compare: the first person's pence an hour */
  a: number; b: number;
  /** rates: total hours and weekend hours; overtime: basic hours and extra hours; compare: the first person's hours */
  x: number; y: number;
  /** overtime: 1.5 or 2 (as 3 or 4 halves); compare: how the second person is paid, and its numbers */
  times: number;
  kind: (typeof OTHER)[number]; per: number; count: number;
};
/** The second person's hourly pay in pence (compare), worked out from how they are paid. */
const otherRate = (v: PayValues) => (v.kind === "hour" ? F(v.per) : v.kind === "item" ? F(v.per * v.count) : F(v.per, 52 * v.count));

export const pay: QuestionFamily<PayValues> = {
  id: "np15.05-pay",
  version: 1,
  objective: "NP15.05",
  title: "Rates of pay",
  starterForm: true,
  levels: [
    { level: 1, name: "Two rates of pay", adds: "A weekday rate and a weekend rate: the hours at each rate (total take away weekend), then add the two pays." },
    { level: 2, name: "Overtime", adds: "Hours after the basic hours are paid at time and a half (× 1.5) or double time (× 2)." },
    { level: 3, name: "Who is paid more?", adds: "Two people paid in different ways (a total for some hours, by the hour, by the item, by the year): each one's pay for 1 hour." },
  ],

  draw(r, level) {
    const mode = PAY_MODES[level - 1];
    const [who, other] = r.shuffle(PEOPLE.map((_, i) => i)).slice(0, 2);
    const base = { mode, who, other, place: r.int(0, PLACES.length - 1), times: 0, kind: "hour" as const, per: 0, count: 0 };
    if (mode === "rates") { const a = 10 * r.int(128, 150); return { ...base, a, b: a + 20 * r.int(5, 20), x: r.int(12, 30), y: r.int(4, 12) }; }
    if (mode === "overtime") return { ...base, a: 20 * r.int(64, 85), b: 0, x: r.pick([35, 36, 37, 40]), y: r.int(2, 10), times: r.pick([3, 4]) };
    const x = r.int(8, 40), a = 5 * r.int(256, 340);
    const kind = r.pick(OTHER);
    const near = a + 10 * r.int(-15, 15);
    if (kind === "hour") return { ...base, a, b: x * a, x, y: 0, kind, per: near, count: 0 };
    if (kind === "item") { const count = r.int(15, 40); return { ...base, a, b: x * a, x, y: 0, kind, per: Math.round(near / count), count, place: r.int(0, ITEMS_MADE.length - 1) }; }
    // A yearly salary in whole pounds that is whole pence an hour: the first rate from `near` up that makes one.
    const hours = r.pick([35, 36, 37, 40]);
    let rate = near;
    while ((52 * hours * rate) % 100) rate++;
    return { ...base, a, b: x * a, x, y: 0, kind, per: 52 * hours * rate, count: hours };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== PAY_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.mode === "rates") {
      if (v.y >= v.x || v.x - v.y < 4) out.push("Some hours are on weekdays and some at the weekend.");
      if (v.a < MIN_PAY || v.b > 1800) out.push("Pay is £12.75 to £18 an hour (at least the National Living Wage).");
    }
    if (v.mode === "overtime" && (v.a < MIN_PAY || v.a > 1800 || v.a % 2)) out.push("Basic pay is £12.75 to £18 an hour, in whole pence when multiplied by 1.5.");
    if (v.mode === "compare") {
      const r2 = otherRate(v);
      if (!wholePence(div(r2, F(100))) && v.kind !== "year") out.push("The second person's hourly pay is whole pence.");
      if (v.kind === "year" && !wholePence(div(r2, F(100)))) out.push("A yearly salary works out at whole pence an hour.");
      if (compare(r2, F(MIN_PAY)) < 0 || compare(r2, F(1800)) > 0) out.push("Both hourly rates are £12.75 to £18.");
      if (v.a < MIN_PAY || v.a > 1800) out.push("Both hourly rates are £12.75 to £18.");
      const gap = Math.abs(r2.n / r2.d - v.a);
      if (gap < 10 || gap > 150) out.push("The rates differ by 10p to £1.50, so the working decides.");
      if (v.kind === "item" && (v.per < 30 || v.per > 95)) out.push("Pay for one item is 30p to 95p.");
      if (v.x === 1) out.push("The first person works more than 1 hour.");
    }
    return out;
  },

  answer(v) {
    if (v.mode === "rates") return money((v.x - v.y) * v.a + v.y * v.b);
    if (v.mode === "overtime") return money(v.x * v.a + (v.y * v.a * v.times) / 2);
    const r1 = v.b / v.x, r2 = otherRate(v);
    return compare(F(r1), r2) > 0 ? `${name(v.who)}, ${money(r1)} an hour` : `${name(v.other)}, ${money(r2.n / r2.d)} an hour`;
  },

  // A second way: rates as all hours at the weekday rate plus the extra for weekend hours; overtime as basic hours
  // plus extra hours counted at 1.5 (or 2) each, then × the rate; compare by the pay for the first person's hours.
  check(v) {
    if (v.mode === "rates") return money(v.x * v.a + v.y * (v.b - v.a));
    if (v.mode === "overtime") return money(mul(F(2 * v.x + v.y * v.times, 2), F(v.a)).n);
    const r2 = otherRate(v), other = mul(r2, F(v.x));
    return compare(F(v.b), other) > 0 ? `${name(v.who)}, ${money(v.b / v.x)} an hour` : `${name(v.other)}, ${money(r2.n / r2.d)} an hour`;
  },

  key: (v) => `${v.mode}|${v.a}|${v.b}|${v.x}|${v.y}|${v.times}|${v.kind}|${v.per}|${v.count}`,
  features: (v): Features => (v.mode === "compare" ? { paid: v.kind, higher: compare(F(v.a), otherRate(v)) > 0 ? "first" : "second" } : v.mode === "overtime" ? { overtime: v.times === 3 ? "time and a half" : "double time" } : { place: PLACES[v.place] }),

  card(v, template) {
    const n = name(v.who), He = Pronoun(v.who), his = possessive(v.who);
    if (v.mode === "rates") {
      const total = (v.x - v.y) * v.a + v.y * v.b;
      return np15Card(template, {
        ask: [
          t(`${n} works in ${PLACES[v.place]}. The table gives ${his} rates of pay.`),
          givenTable(["Day", "Rate of pay"], [["Monday to Friday", `${money(v.a)} per hour`], ["Weekend", `${money(v.b)} per hour`]]),
          t(`${n} worked for a total of ${v.x} hours last week. ${He} worked ${v.y} of these hours at the weekend. Work out how much ${n} was paid last week.`),
        ],
        lines: [line(pounds((v.x - v.y) * v.a), "", "Monday to Friday pay: £"), line(pounds(v.y * v.b), "", "Weekend pay: £")],
        frame: [t(`First work out how many hours ${n} worked from Monday to Friday.`)],
        answers: [line(pounds(total), "", "£")],
      });
    }
    if (v.mode === "overtime") {
      const total = v.x * v.a + (v.y * v.a * v.times) / 2;
      const word = v.times === 3 ? "time and a half" : "double time";
      return np15Card(template, {
        ask: [t(`${n} is paid ${money(v.a)} an hour for the first ${v.x} hours ${pronoun(v.who)} works each week. Each hour after that is overtime, paid at ${word}. Last week ${n} worked ${v.x + v.y} hours. Work out how much ${n} was paid last week.`)],
        lines: [line(pounds((v.a * v.times) / 2), "", "Overtime pay for 1 hour: £"), line(String(v.y), "", "Hours of overtime:")],
        frame: [t(`${word === "double time" ? "Double time is 2" : "Time and a half is 1.5"} × the pay for 1 hour.`)],
        answers: [line(pounds(total), "", "£")],
      });
    }
    const o = name(v.other), oHe = Pronoun(v.other);
    const [things, thing] = ITEMS_MADE[v.place % ITEMS_MADE.length];
    const second = v.kind === "hour" ? `${o} is paid ${money(v.per)} an hour.`
      : v.kind === "item" ? `${o} makes ${things}. ${oHe} is paid ${price(v.per)} for each ${thing} and makes ${v.count} ${things} an hour.`
        : `${o} is paid ${money(v.per)} a year. ${oHe} works ${v.count} hours a week for 52 weeks a year.`;
    const r2 = otherRate(v);
    return np15Card(template, {
      ask: [t(`${n} is paid ${money(v.b)} for ${v.x} hours of work. ${second}`), t("Who has the higher hourly rate of pay? You must show your working.")],
      lines: [line(pounds(v.a), "", `${n}’s pay for 1 hour: £`), ...(v.kind === "hour" ? [] : [line(pounds(r2.n / r2.d), "", `${o}’s pay for 1 hour: £`)])],
      frame: [t("Work out each person’s pay for 1 hour.")],
      answers: [line(pay.answer(v))],
    });
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.05-exchange-rate                                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

// [currency (plural), table heading, places, lowest and highest rate in hundredths, notes]
export const CURRENCIES = [
  ["euros", "Euros", ["Spain", "France", "Italy", "Portugal"], 112, 120, [20, 50, 100]],
  ["US dollars", "Dollars", ["the USA"], 125, 138, [20, 50, 100]],
  ["Canadian dollars", "Dollars", ["Canada"], 175, 190, [20, 50, 100]],
  ["Australian dollars", "Dollars", ["Australia"], 195, 210, [20, 50, 100]],
  ["Swiss francs", "Francs", ["Switzerland"], 105, 115, [20, 50, 100]],
  ["Japanese yen", "Yen", ["Japan"], 18800, 21000, [1000, 5000, 10000]],
] as const;
const GOODS = [["a pair of trainers", 5000, 12000], ["a pair of headphones", 4000, 15000], ["a watch", 6000, 20000], ["a bottle of perfume", 3000, 9000], ["a jacket", 5000, 15000], ["a games console", 20000, 45000]] as const;
const EX_MODES = ["to", "from", "cheaper", "notes"] as const;

export type ExchangeValues = {
  mode: (typeof EX_MODES)[number];
  cur: number; place: number; who: number;
  /** £1 = rate/100 of the currency */
  rate: number;
  /** pence: the amount changed (to, notes), the pounds received (from), the UK price (cheaper) */
  p: number;
  /** cheaper: the abroad price in pounds (pence), an index in GOODS; notes: the note */
  q: number; good: number;
};
/** An amount of a currency in hundredths as written: "406.50", "406", "39 600". */
const foreign = (hundredths: number) => (hundredths % 100 ? `${dec(F(hundredths, 100)).replace(/\.(\d)$/, ".$10")}` : dec(F(hundredths, 100)));
const rateText = (v: ExchangeValues) => `£1${"\u00a0"}=${"\u00a0"}${v.rate % 100 ? foreign(v.rate) : dec(F(v.rate, 100))}${"\u00a0"}${CURRENCIES[v.cur][0]}`;
/** "50 euro notes", "20 dollar notes", "1000 yen notes". */
const noteText = (v: ExchangeValues) => `${dec(F(v.q))} ${CURRENCIES[v.cur][0].split(" ").pop()!.replace(/s$/, "")} notes`;
const inForeign = (v: ExchangeValues, pence: number) => mul(F(pence, 100), F(v.rate)); // in hundredths of the currency
/**
 * A ratio table of money and a rate whose decimals print to 2 places as the question writes them (1.90, 820.60) and
 * whole amounts whole (480, 39 600): the ratio table tool's `twoPlaces` columns.
 */
/** A table cell as a `twoPlaces` column prints it: "1014.80", "480". */
const twoPlaces = (f: ReturnType<typeof F>) => cell(f).replace(/\.(\d)$/, ".$10");
const moneyTable = (...args: Parameters<typeof table>) => {
  const item = table(...args) as unknown as { diagram: { spec: { headings: { twoPlaces?: boolean }[] } } };
  for (const heading of item.diagram.spec.headings) heading.twoPlaces = true;
  return item as unknown as ReturnType<typeof table>;
};

export const exchangeRate: QuestionFamily<ExchangeValues> = {
  id: "np15.05-exchange-rate",
  version: 1,
  objective: "NP15.05",
  title: "Exchange rates",
  starterForm: true,
  levels: [
    { level: 1, name: "Pounds to another currency", adds: "Ratio table: £1 and the rate, then × the pounds." },
    { level: 2, name: "Back into pounds", adds: "The other currency is given: scale the rate's column to it (÷ the rate)." },
    { level: 3, name: "Where is it cheaper?", adds: "A price in the UK and abroad: change one so both are in the same currency, then say where it is cheaper and by how much." },
    { level: 4, name: "The most notes", adds: "Change the pounds, then how many whole notes: round down, never up." },
  ],

  draw(r, level) {
    const mode = EX_MODES[level - 1];
    const cur = r.int(0, CURRENCIES.length - 1);
    const [, , places, lo, hi, notes] = CURRENCIES[cur];
    const rate = lo > 1000 ? 100 * r.int(lo / 100, hi / 100) : r.int(lo, hi);
    const base = { mode, cur, place: r.int(0, places.length - 1), who: r.int(0, PEOPLE.length - 1), rate, q: 0, good: 0 };
    if (mode === "to" || mode === "notes") return { ...base, p: 100 * 10 * r.int(2, 90), q: mode === "notes" ? r.pick(notes) : 0 };
    if (mode === "from") return { ...base, p: 100 * r.int(20, 900) };
    const good = r.int(0, GOODS.length - 1);
    const [, glo, ghi] = GOODS[good];
    const uk = 100 * r.int(glo / 100, ghi / 100) - r.pick([0, 0, 1, 50]);
    // The price abroad: a whole or half unit of the currency (whole hundreds of yen) near the UK price changed at the
    // rate, that is whole pence in pounds.
    const unit = lo > 1000 ? 10000 : 50; // in hundredths of the currency
    const target = Math.round((uk * (1 + ((r.chance(0.5) ? 1 : -1) * r.int(3, 15)) / 100) * rate) / 100 / unit);
    for (let d = 0; d < 400; d++) {
      const hund = (target + (d % 2 ? -1 : 1) * Math.ceil(d / 2)) * unit;
      const q = (hund * 100) / rate;
      if (hund > 0 && Number.isInteger(q)) return { ...base, good, p: uk, q };
    }
    return null;
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== EX_MODES[level - 1]) out.push("The question type belongs to another level.");
    const got = inForeign(v, v.p);
    if (v.mode === "to" || v.mode === "from") {
      if (got.d !== 1) out.push("The amount of the other currency is whole cents.");
      if (twoPlaces(div(got, F(100))).length > 6) out.push("Every number fits a ratio table cell (as printed, to 2 decimal places).");
      if (v.mode === "from" && got.n % 100 && got.n % 10) out.push("The amount given is a sensible price (at most one decimal place).");
    }
    if (v.mode === "cheaper") {
      const abroad = inForeign(v, v.q);
      if (abroad.d !== 1 || abroad.n % 50) out.push("The price abroad is a whole or half unit of the currency.");
      const gap = Math.abs(v.p - v.q) / v.p;
      if (gap < 0.03 || gap > 0.16) out.push("The prices differ by 3% to 16%, so the working decides.");
      if (CURRENCIES[v.cur][0] === "Japanese yen" && abroad.n % 10000) out.push("A price in yen is whole yen.");
      if (twoPlaces(div(abroad, F(100))).length > 6 || twoPlaces(F(v.q, 100)).length > 6) out.push("Every number fits a ratio table cell (as printed, to 2 decimal places).");
    }
    if (v.mode === "notes") {
      const units = got.n / got.d / 100;
      if (got.d !== 1) out.push("The amount changed is whole cents.");
      if (units % v.q === 0) out.push("The amount is not a whole number of notes, so the answer is rounded down.");
      if (units / v.q < 3 || units / v.q > 60) out.push("3 to 60 notes.");
    }
    return out;
  },

  answer(v) {
    const [cur] = CURRENCIES[v.cur];
    if (v.mode === "to") return `${foreign(inForeign(v, v.p).n)} ${cur}`;
    if (v.mode === "from") return money(v.p);
    if (v.mode === "notes") return String(Math.floor(inForeign(v, v.p).n / (100 * v.q)));
    const there = CURRENCIES[v.cur][2][v.place];
    return v.q < v.p ? `${there}, by ${money(v.p - v.q)}` : `the UK, by ${money(v.q - v.p)}`;
  },

  // A second way: to and from through the multiplier (pounds × rate, foreign ÷ rate); cheaper in the other currency
  // (the UK price × rate against the price abroad, then the gap ÷ rate); notes by counting notes until the money runs out.
  check(v) {
    const [cur] = CURRENCIES[v.cur];
    if (v.mode === "to") return `${foreign(mul(F(v.p), F(v.rate, 100)).n)} ${cur}`;
    if (v.mode === "from") return money(div(inForeign(v, v.p), F(v.rate, 100)).n);
    if (v.mode === "notes") {
      const have = mul(F(v.p), F(v.rate, 100)); // hundredths
      let n = 0;
      while (compare(F((n + 1) * v.q * 100), have) <= 0) n++;
      return String(n);
    }
    const ukThere = inForeign(v, v.p), abroad = inForeign(v, v.q);
    const gap = div(sub2(ukThere, abroad), F(v.rate, 100));
    const there = CURRENCIES[v.cur][2][v.place];
    return compare(abroad, ukThere) < 0 ? `${there}, by ${money(gap.n / gap.d)}` : `the UK, by ${money(-gap.n / gap.d)}`;
  },

  key: (v) => `${v.mode}|${v.cur}|${v.rate}|${v.p}|${v.q}`,
  features: (v): Features => ({ currency: CURRENCIES[v.cur][0], ...(v.mode === "cheaper" ? { cheaper: v.q < v.p ? "abroad" : "UK" } : {}) }),

  card(v, template) {
    const [cur, head, places] = CURRENCIES[v.cur];
    const n = name(v.who), he = pronoun(v.who);
    const r = F(v.rate, 100);
    if (v.mode === "to") {
      const got = div(inForeign(v, v.p), F(100));
      return np15Card(template, {
        ask: [t(`${n} is going on holiday to ${places[v.place]}. ${PEOPLE[v.who][1] === "she" ? "She" : "He"} changes ${money(v.p)} into ${cur}. The exchange rate is ${rateText(v)}. How many ${cur} does ${he} get?`)],
        table: moneyTable(["£", head], [["1", cell(r)], [String(v.p / 100), h(cell(got))]], [h(step(F(1), F(v.p / 100)))]),
        answers: [line(foreign(got.n * 100 / got.d), ` ${cur}`)],
      });
    }
    if (v.mode === "from") {
      const amount = div(inForeign(v, v.p), F(100));
      return np15Card(template, {
        ask: [t(`${n} comes back from ${places[v.place]} with ${foreign(amount.n * 100 / amount.d)} ${cur}. ${PEOPLE[v.who][1] === "she" ? "She" : "He"} changes them into pounds. The exchange rate is ${rateText(v)}. How many pounds does ${he} get?`)],
        table: moneyTable(["£", head], [["1", cell(r)], [h(String(v.p / 100)), cell(amount)]], [h(step(F(1), F(v.p / 100)))]),
        answers: [line(pounds(v.p), "", "£")],
      });
    }
    if (v.mode === "notes") {
      return np15Card(template, {
        ask: [t(`${n} wants to change ${money(v.p)} into ${cur}. ${PEOPLE[v.who][1] === "she" ? "She" : "He"} wants to get as many ${noteText(v)} as possible. The exchange rate is ${rateText(v)}. Work out the greatest number of ${noteText(v)} ${he} can get.`)],
        lines: [line(foreign(inForeign(v, v.p).n), ` ${cur}`, `${money(v.p)} is`)],
        frame: [t(`First change ${money(v.p)} into ${cur}.`)],
        answers: [line(exchangeRate.answer(v), " notes")],
      });
    }
    const [good] = GOODS[v.good];
    const abroad = inForeign(v, v.q);
    return np15Card(template, {
      ask: [t(`In the UK, ${good} costs ${money(v.p)}. In ${places[v.place]}, the same ${good.replace(/^a /, "")} costs ${foreign(abroad.n)} ${cur}. The exchange rate is ${rateText(v)}. Where is it cheaper, and by how much in pounds? You must show your working.`)],
      table: moneyTable(["£", head], [["1", cell(r)], [h(cell(F(v.q, 100))), cell(div(abroad, F(100)))]], [h(step(F(1), F(v.q, 100)))]),
      answers: [line(exchangeRate.answer(v))],
    });
  },
  checkTemplate,
};
const sub2 = (a: ReturnType<typeof F>, b: ReturnType<typeof F>) => F(a.n * b.d - b.n * a.d, a.d * b.d);

/* ------------------------------------------------------------------------------------------------------------ */
/* np15.08-offers                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

const SHOPS = [["Bargain Mart", "Food Store"], ["Shop A", "Shop B"], ["Corner Shop", "Value Store"], ["Market Stores", "Super Saver"]] as const;
// [plural, singular, lowest and highest pence for one]
const OFFER_ITEMS = [["tins of soup", "tin", 55, 95], ["bottles of water", "bottle", 45, 90], ["cans of cola", "can", 50, 95], ["packets of crisps", "packet", 40, 80], ["chocolate bars", "bar", 50, 95], ["pens", "pen", 30, 90]] as const;
type Offer = { kind: "for" | "free" | "off"; n: number; x: number }; // n for £x (pence); buy n get 1 free; x% off
// [product, unit, sizes for level 2, price range for 1000 g or ml in pence]
const BOXES = [["breakfast cereal", "g", [375, 400, 500, 600, 750], 500, 1100], ["washing powder", "g", [800, 1000, 1200, 1500], 300, 700], ["orange juice", "ml", [500, 750, 1000, 1500], 120, 300], ["rice", "g", [500, 750, 1000, 1500], 150, 400]] as const;
// [product, unit, small, medium, large sizes (g or ml), price range for 1000 in pence]
const SIZES = [["rice", "g", [500, 1000, 2000, 2500, 5000], 150, 400], ["pasta", "g", [500, 750, 1000, 2000, 3000], 100, 300], ["dog food", "g", [400, 800, 1000, 2000, 4000], 150, 400], ["olive oil", "ml", [250, 500, 750, 1000, 2000], 600, 1200], ["washing-up liquid", "ml", [450, 500, 750, 1000, 1500], 150, 400]] as const;
const OFFER_MODES = ["multibuy", "percent", "three"] as const;

export type OffersValues = {
  mode: (typeof OFFER_MODES)[number];
  shops: number; item: number; who: number;
  /** multibuy: the two shops' prices for one, their offers and how many are bought */
  p: number[]; offers: Offer[]; buy: number;
  /** percent: sizes, prices (pence), A's % off, B's % extra; three: three sizes and prices */
  sizes: number[]; prices: number[]; off: number; extra: number;
};
function offerCost(o: Offer, p: number, buy: number): number {
  if (o.kind === "for") return Math.floor(buy / o.n) * o.x + (buy % o.n) * p;
  if (o.kind === "free") return (buy - Math.floor(buy / (o.n + 1))) * p;
  return (buy * p * (100 - o.x)) / 100;
}
const offerText = (o: Offer, one: string, many: string) =>
  o.kind === "for" ? `${o.n} ${many} for ${price(o.x)}` : o.kind === "free" ? `buy ${o.n} ${o.n === 1 ? one : many}, get 1 free` : `${o.x}% off every ${one}`;
/** Grams (or ml) for £1, exactly: level 2's comparison. */
const perPound = (v: OffersValues, i: number) => (i === 0 ? div(F(v.sizes[0] * 100), F(v.prices[0] * (100 - v.off), 100)) : div(F(v.sizes[1] * (100 + v.extra), 100), F(v.prices[1], 100)));
/** Pence for 100 g (or ml): level 3's comparison. */
const per100 = (v: OffersValues, i: number) => F(v.prices[i] * 100, v.sizes[i]);
/** A unit price as written: pence below £1 ("95p", "21.5p"), pounds from £1 ("£1.04", "£1"). */
export const unitPrice = (f: ReturnType<typeof F>) => (compare(f, F(100)) < 0 ? `${dec(f)}p` : money(f.n / f.d));
/** The answer line for a unit price: "...p" below £1, "£..." from £1 (the unit follows the value). */
const unitPriceLine = (f: ReturnType<typeof F>, label: string) => (compare(f, F(100)) < 0 ? line(dec(f), "p", label) : line(pounds(f.n / f.d), "", `${label} £`));
const sizeText = (a: number, unit: string) => (a >= 1000 ? `${dec(F(a, 1000))} ${unit === "g" ? "kg" : "litres"}`.replace(/^1 litres/, "1 litre") : `${a} ${unit}`);
const LABELS = ["Small", "Medium", "Large"];

export const offers: QuestionFamily<OffersValues> = {
  id: "np15.08-offers",
  version: 1,
  objective: "NP15.08",
  title: "Special offers and best buys",
  starterForm: true,
  levels: [
    { level: 1, name: "Special offers", adds: "Two shops' offers (3 for £2, buy 2 get 1 free, 20% off): the cost of the number needed at each shop." },
    { level: 2, name: "Percentage off or extra", adds: "One box has a percentage off its price, the other a percentage extra: the grams (or ml) each gives for £1." },
    { level: 3, name: "Three sizes", adds: "Three sizes, some in kg or litres: the price of 100 g (or 100 ml) for each, then the lowest." },
  ],

  draw(r, level) {
    const mode = OFFER_MODES[level - 1];
    const base = { mode, shops: r.int(0, SHOPS.length - 1), item: 0, who: r.int(0, PEOPLE.length - 1), p: [], offers: [], buy: 0, sizes: [], prices: [], off: 0, extra: 0 };
    if (mode === "multibuy") {
      const item = r.int(0, OFFER_ITEMS.length - 1);
      const [, , lo, hi] = OFFER_ITEMS[item];
      const p0 = 5 * r.int(lo / 5, hi / 5);
      const p = [p0, r.chance(0.5) ? p0 : p0 + 5 * r.int(-2, 2)];
      const offer = (pp: number): Offer => {
        const kind = r.pick(["for", "for", "free", "off"] as const);
        if (kind === "for") { const n = r.int(2, 6); return { kind, n, x: 10 * Math.round((n * pp * r.int(60, 90)) / 1000) }; }
        if (kind === "free") return { kind, n: r.int(2, 4), x: 0 };
        return { kind, n: 0, x: r.pick([10, 20, 25, 30]) };
      };
      return { ...base, item, p, offers: [offer(p[0]), offer(p[1])], buy: r.int(6, 15) };
    }
    if (mode === "percent") {
      // Every box with a percentage off (or extra) whose grams for £1 is exact to 1 decimal place, then two of them.
      const item = r.int(0, BOXES.length - 1);
      const [, , sizes, lo, hi] = BOXES[item];
      const tenth = (f: ReturnType<typeof F>) => mul(f, F(10)).d === 1;
      const offs: [number, number, number][] = [], extras: [number, number, number][] = [];
      for (const size of sizes)
        for (let p = 10 * Math.ceil((size * lo) / 10000); p <= Math.max(150, (size * hi) / 1000); p += 10) {
          if (p < 150 || p > 900) continue;
          for (const off of [10, 15, 20, 25, 30]) if ((p * (100 - off)) % 100 === 0 && tenth(div(F(size * 10000), F(p * (100 - off))))) offs.push([size, p, off]);
          for (const extra of [10, 20, 25, 30, 40, 50]) if ((size * (100 + extra)) % 100 === 0 && tenth(div(F(size * (100 + extra)), F(p)))) extras.push([size, p, extra]);
        }
      if (!offs.length || !extras.length) return null;
      const [s0, p0, off] = r.pick(offs), [s1, p1, extra] = r.pick(extras);
      return { ...base, item, sizes: [s0, s1], prices: [p0, p1], off, extra };
    }
    const item = r.int(0, SIZES.length - 1);
    const [, , sizes, lo, hi] = SIZES[item];
    const three = r.shuffle(sizes).slice(0, 3).sort((a, b) => a - b);
    return { ...base, item, sizes: three, prices: three.map((s) => 5 * Math.round((s * r.int(lo, hi)) / 5000)) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== OFFER_MODES[level - 1]) out.push("The question type belongs to another level.");
    if (v.mode === "multibuy") {
      const costs = v.offers.map((o, i) => offerCost(o, v.p[i], v.buy));
      if (costs.some((c) => !Number.isInteger(c))) out.push("Every cost is whole pence.");
      if (Math.abs(costs[0] - costs[1]) < 10) out.push("The costs differ by at least 10p.");
      v.offers.forEach((o, i) => {
        if (o.kind === "for" && (o.x >= o.n * v.p[i] || o.x < 0.55 * o.n * v.p[i])) out.push("A multibuy saves money, but not most of it.");
        if (o.kind === "for" && v.buy < o.n) out.push("The offer is used at least once.");
        if (o.kind === "free" && v.buy < o.n + 1) out.push("The free one is given at least once.");
      });
      if (v.offers[0].kind === v.offers[1].kind && v.offers[0].kind !== "for") out.push("The two shops have different kinds of offer.");
      if (v.offers.every((o) => o.kind !== "for")) out.push("At least one shop has an 'n for £x' offer.");
      if (v.offers.some((o) => o.kind === "for" && v.buy % o.n === 0) && v.offers.every((o) => o.kind === "for" && v.buy % o.n === 0)) out.push("At least one shop has some left over at the full price.");
    }
    if (v.mode === "percent") {
      const a = perPound(v, 0), b = perPound(v, 1);
      if (mul(a, F(10)).d !== 1 || mul(b, F(10)).d !== 1) out.push("The grams for £1 have at most 1 decimal place.");
      if ((v.prices[0] * (100 - v.off)) % 100) out.push("The offer price is whole pence.");
      if ((v.sizes[1] * (100 + v.extra)) % 100) out.push("The box with extra holds a whole number of grams.");
      const gap = Math.abs(a.n / a.d - b.n / b.d) / Math.min(a.n / a.d, b.n / b.d);
      if (gap < 0.02 || gap > 0.25) out.push("The values differ by 2% to 25%, so the working decides.");
      if (v.prices.some((p) => p < 150 || p > 900)) out.push("Prices are £1.50 to £9.");
    }
    if (v.mode === "three") {
      const u = [0, 1, 2].map((i) => per100(v, i));
      if (u.some((x) => mul(x, F(10)).d !== 1)) out.push("The price of 100 g has at most 1 decimal place of a penny.");
      if (u.some((x) => compare(x, F(100)) >= 0 && x.d !== 1)) out.push("A price of 100 g of £1 or more is whole pence, so it reads in pounds (£1.04).");
      const vals = u.map((x) => x.n / x.d), best = Math.min(...vals);
      if (vals.filter((x) => x === best).length > 1) out.push("One size is the best buy.");
      const second = Math.min(...vals.filter((x) => x !== best));
      if ((second - best) / best < 0.02) out.push("The best buy is at least 2% better.");
      if ((Math.max(...vals) - best) / best > 0.3) out.push("The sizes are within 30%, so the working decides.");
      if (v.sizes.every((s) => s < 1000)) out.push("At least one size is in kg or litres.");
      if (v.prices.some((p) => p < 50)) out.push("Prices are at least 50p.");
    }
    return out;
  },

  answer(v) {
    const [a, b] = SHOPS[v.shops];
    if (v.mode === "multibuy") {
      const c = v.offers.map((o, i) => offerCost(o, v.p[i], v.buy));
      return c[0] < c[1] ? `${a}, ${money(c[0])}` : `${b}, ${money(c[1])}`;
    }
    if (v.mode === "percent") {
      const g = [perPound(v, 0), perPound(v, 1)];
      const i = compare(g[0], g[1]) > 0 ? 0 : 1;
      return `${[a, b][i]}, ${dec(g[i])} ${BOXES[v.item][1]} for £1`;
    }
    const u = [0, 1, 2].map((i) => per100(v, i));
    const i = u.reduce((best, x, j) => (compare(x, u[best]) < 0 ? j : best), 0);
    return `${LABELS[i]}, ${unitPrice(u[i])} for 100 ${SIZES[v.item][1]}`;
  },

  // A second way: multibuy by counting the items one at a time; percent by the price of 1 kg (lower wins); three by
  // cross-multiplying each pair (price × other size).
  check(v) {
    const [a, b] = SHOPS[v.shops];
    if (v.mode === "multibuy") {
      const cost = v.offers.map((o, i) => {
        let pence = 0;
        for (let k = 1; k <= v.buy; k++) {
          if (o.kind === "for") pence += k % o.n === 0 && k <= Math.floor(v.buy / o.n) * o.n ? o.x - (o.n - 1) * v.p[i] : v.p[i];
          else if (o.kind === "free") pence += k % (o.n + 1) === 0 ? 0 : v.p[i];
          else pence += (v.p[i] * (100 - o.x)) / 100;
        }
        return Math.round(pence * 1000) / 1000;
      });
      return cost[0] < cost[1] ? `${a}, ${money(cost[0])}` : `${b}, ${money(cost[1])}`;
    }
    if (v.mode === "percent") {
      const kg = [div(F(v.prices[0] * (100 - v.off) * 1000, 100), F(v.sizes[0])), div(F(v.prices[1] * 1000), F(v.sizes[1] * (100 + v.extra), 100))];
      const i = compare(kg[0], kg[1]) < 0 ? 0 : 1;
      return `${[a, b][i]}, ${dec(div(F(100000), kg[i]))} ${BOXES[v.item][1]} for £1`;
    }
    const beats = (i: number, j: number) => v.prices[i] * v.sizes[j] < v.prices[j] * v.sizes[i];
    const i = [0, 1, 2].find((x) => [0, 1, 2].every((y) => y === x || beats(x, y))) ?? -1;
    return i < 0 ? "no best buy" : `${LABELS[i]}, ${unitPrice(F(v.prices[i] * 100, v.sizes[i]))} for 100 ${SIZES[v.item][1]}`;
  },

  key: (v) => `${v.mode}|${v.p.join(",")}|${v.offers.map((o) => `${o.kind}${o.n},${o.x}`).join("|")}|${v.buy}|${v.sizes.join(",")}|${v.prices.join(",")}|${v.off}|${v.extra}`,
  features: (v): Features => {
    if (v.mode === "multibuy") return { offers: v.offers.map((o) => o.kind).sort().join("+"), item: OFFER_ITEMS[v.item][0] };
    if (v.mode === "percent") return { winner: compare(perPound(v, 0), perPound(v, 1)) > 0 ? "percent off" : "percent extra", product: BOXES[v.item][0] };
    const u = [0, 1, 2].map((i) => per100(v, i));
    return { winner: LABELS[u.reduce((best, x, j) => (compare(x, u[best]) < 0 ? j : best), 0)], product: SIZES[v.item][0] };
  },

  card(v, template) {
    const [a, b] = SHOPS[v.shops];
    if (v.mode === "multibuy") {
      const [many, one] = OFFER_ITEMS[v.item];
      const c = v.offers.map((o, i) => offerCost(o, v.p[i], v.buy));
      const n = name(v.who);
      return np15Card(template, {
        ask: [
          t(`${a}: ${many} ${price(v.p[0])} each. Special offer: ${offerText(v.offers[0], one, many)}.`),
          t(`${b}: ${many} ${price(v.p[1])} each. Special offer: ${offerText(v.offers[1], one, many)}.`),
          t(`${n} is going to buy ${v.buy} ${many}. ${Pronoun(v.who)} wants to buy them as cheaply as possible. Which shop should ${pronoun(v.who)} buy them from? You must show how you get your answer.`),
        ],
        lines: [line(pounds(c[0]), "", `Cost at ${a}: £`), line(pounds(c[1]), "", `Cost at ${b}: £`)],
        frame: [t(`Work out the cost of ${v.buy} ${many} at each shop.`)],
        answers: [line(offers.answer(v))],
      });
    }
    if (v.mode === "percent") {
      const [product, unit] = BOXES[v.item];
      const g = [perPound(v, 0), perPound(v, 1)];
      return np15Card(template, {
        ask: [
          t(`${a} and ${b} sell the same ${product}. Each shop has a special offer.`),
          t(`${a}: ${v.sizes[0]} ${unit}, ${v.off}% off the normal price of ${money(v.prices[0])}.`),
          t(`${b}: ${v.sizes[1]} ${unit} plus ${v.extra}% extra, for ${money(v.prices[1])}.`),
          t("Which is the better value for money? You must show your working."),
        ],
        lines: [line(dec(g[0]), ` ${unit}`, `${a}, for £1:`), line(dec(g[1]), ` ${unit}`, `${b}, for £1:`)],
        frame: [t(`Work out the price at ${a} and the amount at ${b} first.`)],
        answers: [line(offers.answer(v))],
      });
    }
    const [product, unit] = SIZES[v.item];
    return np15Card(template, {
      ask: [
        t(`A shop sells ${product} in three sizes.`),
        ...[0, 1, 2].map((i) => t(`${LABELS[i]}: ${sizeText(v.sizes[i], unit)} for ${price(v.prices[i])}`)),
        t("Which size is the best value for money? You must show your working."),
      ],
      lines: [0, 1, 2].map((i) => unitPriceLine(per100(v, i), `${LABELS[i]}, 100 ${unit}:`)),
      frame: [t(`Work out the price of 100 ${unit} for each size.`)],
      answers: [line(offers.answer(v))],
    });
  },
  checkTemplate,
};

export const NP15_MONEY = [pay, exchangeRate, offers] as unknown as QuestionFamily<never>[];
