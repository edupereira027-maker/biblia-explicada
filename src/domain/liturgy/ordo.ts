import { AppError } from '../shared/app-error';
import type {
  LiturgicalColor,
  LiturgicalSeason,
  SundayCycle,
  WeekdayCycle,
} from './types';

export interface OrdoDayInfo {
  readonly date: string;
  readonly title: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColor;
  readonly sundayCycle: SundayCycle;
  readonly weekdayCycle: WeekdayCycle;
  readonly isSunday: boolean;
  readonly isSolemnity: boolean;
  readonly hasSecondReading: boolean;
  readonly weekNumber: number;
  readonly dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  readonly solemnityKey?: string;
  readonly lectionaryKey: string;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const WEEKDAY_NAMES_PT: readonly string[] = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function makeUtcMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

function addDays(utcMs: number, days: number): number {
  return utcMs + days * MS_PER_DAY;
}

function diffDays(targetMs: number, baseMs: number): number {
  return Math.round((targetMs - baseMs) / MS_PER_DAY);
}

function utcToMonthDay(utcMs: number): string {
  const d = new Date(utcMs);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

export function parseIsoDate(dateIso: string): {
  year: number;
  month: number;
  day: number;
  utcMs: number;
  dayOfWeek: number;
} {
  const match = ISO_DATE_PATTERN.exec(dateIso);
  if (!match) {
    throw new AppError({
      code: 'PARSE_ERROR',
      message: `Data litúrgica inválida: "${dateIso}". Use o formato AAAA-MM-DD.`,
      retryable: false,
    });
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = makeUtcMs(year, month, day);
  const check = new Date(utcMs);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new AppError({
      code: 'PARSE_ERROR',
      message: `Data litúrgica inexistente: "${dateIso}".`,
      retryable: false,
    });
  }

  return {
    year,
    month,
    day,
    utcMs,
    dayOfWeek: check.getUTCDay(),
  };
}

/**
 * Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Easter Sunday.
 * Returns UTC midnight timestamp for Easter Sunday of the given year.
 */
export function computeEasterUtcMs(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeUtcMs(year, month, day);
}

/**
 * Returns UTC midnight timestamp of the 1st Sunday of Advent (4th Sunday before Dec 25).
 */
export function computeFirstAdventUtcMs(year: number): number {
  const christmasMs = makeUtcMs(year, 12, 25);
  const christmasDow = new Date(christmasMs).getUTCDay(); // 0=Sun..6=Sat
  const daysBackToFourthSunday = christmasDow === 0 ? 7 : christmasDow;
  return addDays(christmasMs, -(daysBackToFourthSunday + 21));
}

/**
 * Returns UTC midnight timestamp of Epiphany (Brazil: Sunday between Jan 2 and Jan 8).
 */
export function computeEpiphanyUtcMs(year: number): number {
  for (let day = 2; day <= 8; day += 1) {
    const ms = makeUtcMs(year, 1, day);
    if (new Date(ms).getUTCDay() === 0) {
      return ms;
    }
  }
  return makeUtcMs(year, 1, 6);
}

/**
 * Returns UTC midnight timestamp of the Baptism of the Lord (Brazil: Sunday after Epiphany, or Jan 9 if Epiphany is Jan 8).
 */
export function computeBaptismOfLordUtcMs(year: number): number {
  const epiphanyMs = computeEpiphanyUtcMs(year);
  const epiphanyDay = new Date(epiphanyMs).getUTCDate();
  if (epiphanyDay >= 7) {
    return addDays(epiphanyMs, 1);
  }
  return addDays(epiphanyMs, 7);
}

export function getSundayCycle(liturgicalYear: number): SundayCycle {
  const cycles: readonly SundayCycle[] = ['A', 'B', 'C'];
  const index = ((liturgicalYear - 1) % 3 + 3) % 3;
  return cycles[index];
}

export function getWeekdayCycle(liturgicalYear: number): WeekdayCycle {
  return Math.abs(liturgicalYear) % 2 === 1 ? 'I' : 'II';
}

interface FixedSolemnityMeta {
  readonly key: string;
  readonly title: string;
  readonly color: LiturgicalColor;
  readonly seasonOverride?: LiturgicalSeason;
  readonly hasSecondReading: boolean;
  readonly skipOnSunday?: boolean;
  readonly isSolemnity?: boolean;
}

const FIXED_BRAZIL_SOLEMNITIES: Readonly<Record<string, FixedSolemnityMeta>> = {
  '01-01': { key: '01-01', title: 'Santa Maria, Mãe de Deus', color: 'white', seasonOverride: 'christmas', hasSecondReading: true, isSolemnity: true },
  '01-25': { key: '01-25', title: 'Conversão de São Paulo, Apóstolo', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '01-26': { key: '01-26', title: 'Santos Timóteo e Tito, Bispos', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '02-02': { key: '02-02', title: 'Apresentação do Senhor', color: 'white', seasonOverride: 'ordinary', hasSecondReading: false },
  '02-22': { key: '02-22', title: 'Cátedra de São Pedro, Apóstolo', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '03-19': { key: '03-19', title: 'São José, Esposo de Maria', color: 'white', hasSecondReading: true, isSolemnity: true },
  '03-25': { key: '03-25', title: 'Anunciação do Senhor', color: 'white', hasSecondReading: true, isSolemnity: true },
  '04-25': { key: '04-25', title: 'São Marcos, Evangelista', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '05-03': { key: '05-03', title: 'São Filipe e São Tiago, Apóstolos', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '05-14': { key: '05-14', title: 'São Matias, Apóstolo', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '05-31': { key: '05-31', title: 'Visitação de Nossa Senhora', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '06-24': { key: '06-24', title: 'Natividade de São João Batista', color: 'white', hasSecondReading: true, isSolemnity: true },
  '06-29': { key: '06-29', title: 'São Pedro e São Paulo, Apóstolos', color: 'red', hasSecondReading: true, isSolemnity: true },
  '07-03': { key: '07-03', title: 'São Tomé, Apóstolo', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '07-22': { key: '07-22', title: 'Santa Maria Madalena', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '07-25': { key: '07-25', title: 'São Tiago Maior, Apóstolo', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '07-29': { key: '07-29', title: 'Santos Marta, Maria e Lázaro', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '08-06': { key: '08-06', title: 'Transfiguração do Senhor', color: 'white', hasSecondReading: false },
  '08-10': { key: '08-10', title: 'São Lourenço, Diácono e Mártir', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '08-15': { key: '08-15', title: 'Assunção de Nossa Senhora', color: 'white', hasSecondReading: true, isSolemnity: true },
  '08-24': { key: '08-24', title: 'São Bartolomeu, Apóstolo', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '08-29': { key: '08-29', title: 'Martírio de São João Batista', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '09-08': { key: '09-08', title: 'Natividade de Nossa Senhora', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '09-14': { key: '09-14', title: 'Exaltação da Santa Cruz', color: 'red', hasSecondReading: false },
  '09-15': { key: '09-15', title: 'Nossa Senhora das Dores', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '09-21': { key: '09-21', title: 'São Mateus, Apóstolo e Evangelista', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '09-29': { key: '09-29', title: 'Santos Arcanjos Miguel, Gabriel e Rafael', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '10-02': { key: '10-02', title: 'Santos Anjos da Guarda', color: 'white', hasSecondReading: false, skipOnSunday: true },
  '10-12': { key: '10-12', title: 'Nossa Senhora Aparecida, Padroeira do Brasil', color: 'white', hasSecondReading: true, isSolemnity: true },
  '10-18': { key: '10-18', title: 'São Lucas, Evangelista', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '10-28': { key: '10-28', title: 'São Simão e São Judas Tadeu, Apóstolos', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '11-01': { key: '11-01', title: 'Todos os Santos', color: 'white', hasSecondReading: true, isSolemnity: true },
  '11-02': { key: '11-02', title: 'Comemoração de Todos os Fiéis Defuntos', color: 'purple', hasSecondReading: false },
  '11-09': { key: '11-09', title: 'Dedicação da Basílica de Latrão', color: 'white', hasSecondReading: false },
  '11-30': { key: '11-30', title: 'Santo André, Apóstolo', color: 'red', hasSecondReading: false, skipOnSunday: true },
  '12-08': { key: '12-08', title: 'Imaculada Conceição de Nossa Senhora', color: 'white', hasSecondReading: true, isSolemnity: true },
  '12-25': { key: '12-25', title: 'Natal do Senhor', color: 'white', seasonOverride: 'christmas', hasSecondReading: true, isSolemnity: true },
  '12-26': { key: '12-26', title: 'Santo Estêvão, Primeiro Mártir', color: 'red', seasonOverride: 'christmas', hasSecondReading: false, skipOnSunday: true },
  '12-27': { key: '12-27', title: 'São João, Apóstolo e Evangelista', color: 'white', seasonOverride: 'christmas', hasSecondReading: false, skipOnSunday: true },
  '12-28': { key: '12-28', title: 'Santos Inocentes, Mártires', color: 'red', seasonOverride: 'christmas', hasSecondReading: false, skipOnSunday: true },
};

export function resolveOrdoDay(dateIso: string): OrdoDayInfo {
  const { year, utcMs, dayOfWeek } = parseIsoDate(dateIso);
  const isSunday = dayOfWeek === 0;
  const weekdayName = WEEKDAY_NAMES_PT[dayOfWeek];
  const monthDay = utcToMonthDay(utcMs);

  const firstAdventThisYear = computeFirstAdventUtcMs(year);
  const liturgicalYear = utcMs >= firstAdventThisYear ? year + 1 : year;
  const sundayCycle = getSundayCycle(liturgicalYear);
  const weekdayCycle = getWeekdayCycle(liturgicalYear);

  const easterMs = computeEasterUtcMs(year);
  const ashWednesdayMs = addDays(easterMs, -46);
  const palmSundayMs = addDays(easterMs, -7);
  const holyThursdayMs = addDays(easterMs, -3);
  const goodFridayMs = addDays(easterMs, -2);
  const holySaturdayMs = addDays(easterMs, -1);
  const ascensionMs = addDays(easterMs, 42); // Brazil transfers Ascension to 7th Sunday of Easter
  const pentecostMs = addDays(easterMs, 49);
  const trinityMs = addDays(easterMs, 56);
  const corpusChristiMs = addDays(easterMs, 60);
  const sacredHeartMs = addDays(easterMs, 68);
  const christTheKingMs = addDays(firstAdventThisYear, -7);
  const epiphanyMs = computeEpiphanyUtcMs(year);
  const baptismMs = computeBaptismOfLordUtcMs(year);
  const christmasMs = makeUtcMs(year, 12, 25);

  const baseInfo = (
    partial: Omit<OrdoDayInfo, 'date' | 'sundayCycle' | 'weekdayCycle' | 'isSunday' | 'dayOfWeek'>,
  ): OrdoDayInfo => ({
    date: dateIso,
    sundayCycle,
    weekdayCycle,
    isSunday,
    dayOfWeek,
    ...partial,
  });

  // 1. Check movable solemnities / Triduum (highest precedence)
  if (utcMs === easterMs) {
    return baseInfo({
      title: 'Domingo de Páscoa na Ressurreição do Senhor',
      season: 'easter',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 1,
      solemnityKey: 'easter-sunday',
      lectionaryKey: 'easter-sunday',
    });
  }

  if (utcMs === ashWednesdayMs) {
    return baseInfo({
      title: 'Quarta-feira de Cinzas',
      season: 'lent',
      color: 'purple',
      isSolemnity: false,
      hasSecondReading: false,
      weekNumber: 0,
      solemnityKey: 'ash-wednesday',
      lectionaryKey: 'ash-wednesday',
    });
  }

  if (utcMs === palmSundayMs) {
    return baseInfo({
      title: 'Domingo de Ramos e da Paixão do Senhor',
      season: 'lent',
      color: 'red',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 6,
      solemnityKey: 'palm-sunday',
      lectionaryKey: 'palm-sunday',
    });
  }

  if (utcMs === holyThursdayMs) {
    return baseInfo({
      title: 'Quinta-feira Santa — Ceia do Senhor',
      season: 'triduum',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 6,
      solemnityKey: 'holy-thursday',
      lectionaryKey: 'holy-thursday',
    });
  }

  if (utcMs === goodFridayMs) {
    return baseInfo({
      title: 'Sexta-feira Santa — Paixão do Senhor',
      season: 'triduum',
      color: 'red',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 6,
      solemnityKey: 'good-friday',
      lectionaryKey: 'good-friday',
    });
  }

  if (utcMs === holySaturdayMs) {
    return baseInfo({
      title: 'Sábado Santo — Vigília Pascal',
      season: 'triduum',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 6,
      solemnityKey: 'holy-saturday',
      lectionaryKey: 'holy-saturday',
    });
  }

  if (utcMs === ascensionMs) {
    return baseInfo({
      title: 'Solenidade da Ascensão do Senhor',
      season: 'easter',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 7,
      solemnityKey: 'ascension',
      lectionaryKey: 'ascension',
    });
  }

  if (utcMs === pentecostMs) {
    return baseInfo({
      title: 'Domingo de Pentecostes',
      season: 'easter',
      color: 'red',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 8,
      solemnityKey: 'pentecost',
      lectionaryKey: 'pentecost',
    });
  }

  if (utcMs === trinityMs) {
    return baseInfo({
      title: 'Solenidade da Santíssima Trindade',
      season: 'ordinary',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: Math.max(1, 34 - Math.round(diffDays(christTheKingMs, utcMs) / 7)),
      solemnityKey: 'trinity',
      lectionaryKey: 'trinity',
    });
  }

  if (utcMs === corpusChristiMs) {
    return baseInfo({
      title: 'Solenidade do Santíssimo Corpo e Sangue de Cristo (Corpus Christi)',
      season: 'ordinary',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: Math.max(1, 34 - Math.round(diffDays(christTheKingMs, addDays(utcMs, -dayOfWeek)) / 7)),
      solemnityKey: 'corpus-christi',
      lectionaryKey: 'corpus-christi',
    });
  }

  if (utcMs === sacredHeartMs) {
    return baseInfo({
      title: 'Solenidade do Sagrado Coração de Jesus',
      season: 'ordinary',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: Math.max(1, 34 - Math.round(diffDays(christTheKingMs, addDays(utcMs, -dayOfWeek)) / 7)),
      solemnityKey: 'sacred-heart',
      lectionaryKey: 'sacred-heart',
    });
  }

  if (utcMs === christTheKingMs) {
    return baseInfo({
      title: 'Solenidade de Nosso Senhor Jesus Cristo, Rei do Universo',
      season: 'ordinary',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 34,
      solemnityKey: 'christ-the-king',
      lectionaryKey: 'christ-the-king',
    });
  }

  if (utcMs === epiphanyMs) {
    return baseInfo({
      title: 'Solenidade da Epifania do Senhor',
      season: 'christmas',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 2,
      solemnityKey: 'epiphany',
      lectionaryKey: 'epiphany',
    });
  }

  if (utcMs === baptismMs) {
    return baseInfo({
      title: 'Festa do Batismo do Senhor',
      season: 'christmas',
      color: 'white',
      isSolemnity: true,
      hasSecondReading: true,
      weekNumber: 1,
      solemnityKey: 'baptism-of-the-lord',
      lectionaryKey: 'baptism-of-the-lord',
    });
  }

  // 2. Check fixed Brazilian solemnities & perpetual Sanctoral feasts/memorials
  const inHolyWeekOrEasterOctave = utcMs >= palmSundayMs && utcMs <= addDays(easterMs, 7);
  const fixed = FIXED_BRAZIL_SOLEMNITIES[monthDay];
  if (fixed && !(isSunday && fixed.skipOnSunday) && !(inHolyWeekOrEasterOctave && !fixed.isSolemnity)) {
    const inferredSeason: LiturgicalSeason =
      fixed.seasonOverride ??
      (utcMs >= firstAdventThisYear
        ? 'advent'
        : utcMs >= ashWednesdayMs && utcMs < easterMs
          ? 'lent'
          : utcMs >= easterMs && utcMs <= pentecostMs
            ? 'easter'
            : 'ordinary');
    return baseInfo({
      title: fixed.title,
      season: inferredSeason,
      color: fixed.color,
      isSolemnity: Boolean(fixed.isSolemnity),
      hasSecondReading: fixed.hasSecondReading,
      weekNumber: 1,
      solemnityKey: fixed.key,
      lectionaryKey: fixed.key,
    });
  }

  // 2b. Movable obligatory memorial with proper readings: Mary, Mother of the Church (Monday after Pentecost)
  if (utcMs === addDays(pentecostMs, 1)) {
    return baseInfo({
      title: 'Bem-aventurada Virgem Maria, Mãe da Igreja',
      season: 'ordinary',
      color: 'white',
      isSolemnity: false,
      hasSecondReading: false,
      weekNumber: Math.max(1, 34 - Math.round(diffDays(christTheKingMs, pentecostMs) / 7)),
      solemnityKey: 'mary-mother-of-the-church',
      lectionaryKey: 'mary-mother-of-the-church',
    });
  }

  // 3. Advent
  if (utcMs >= firstAdventThisYear && utcMs < christmasMs) {
    const daysSinceAdvent = diffDays(utcMs, firstAdventThisYear);
    const weekNumber = Math.floor(daysSinceAdvent / 7) + 1;
    const isGaudete = isSunday && weekNumber === 3;
    const isLateAdventFeria = !isSunday && monthDay >= '12-17' && monthDay <= '12-24';
    const title = isSunday
      ? `${weekNumber}º Domingo do Advento`
      : `${weekdayName} da ${weekNumber}ª semana do Advento`;
    return baseInfo({
      title,
      season: 'advent',
      color: isGaudete ? 'rose' : 'purple',
      isSolemnity: false,
      hasSecondReading: isSunday,
      weekNumber,
      lectionaryKey: isSunday
        ? `advent-${weekNumber}`
        : isLateAdventFeria
          ? monthDay
          : `advent-w${weekNumber}-${dayOfWeek}`,
    });
  }

  // 4. Christmas Time
  if (utcMs > christmasMs || utcMs <= baptismMs) {
    const isHolyFamilySunday = isSunday && monthDay >= '12-26' && monthDay <= '12-31';
    const isHolyFamilyDec30 =
      monthDay === '12-30' && new Date(christmasMs).getUTCDay() === 0;
    if (isHolyFamilySunday || isHolyFamilyDec30) {
      return baseInfo({
        title: 'Festa da Sagrada Família de Jesus, Maria e José',
        season: 'christmas',
        color: 'white',
        isSolemnity: false,
        hasSecondReading: true,
        weekNumber: 1,
        lectionaryKey: 'christmas-sunday',
      });
    }

    const octaveDayNumber =
      monthDay === '12-29'
        ? 5
        : monthDay === '12-30'
          ? 6
          : monthDay === '12-31'
            ? 7
            : null;
    if (!isSunday && octaveDayNumber !== null) {
      return baseInfo({
        title: `${octaveDayNumber}º Dia na Oitava do Natal`,
        season: 'christmas',
        color: 'white',
        isSolemnity: false,
        hasSecondReading: false,
        weekNumber: 1,
        lectionaryKey: monthDay,
      });
    }

    const isPreEpiphanyJanFeria =
      !isSunday && monthDay >= '01-02' && monthDay <= '01-07' && utcMs < epiphanyMs;
    if (isPreEpiphanyJanFeria) {
      return baseInfo({
        title: `${weekdayName} do Tempo do Natal`,
        season: 'christmas',
        color: 'white',
        isSolemnity: false,
        hasSecondReading: false,
        weekNumber: 1,
        lectionaryKey: monthDay,
      });
    }

    const title = isSunday
      ? 'Domingo do Tempo do Natal'
      : `${weekdayName} depois da Epifania`;
    return baseInfo({
      title,
      season: 'christmas',
      color: 'white',
      isSolemnity: false,
      hasSecondReading: isSunday,
      weekNumber: 1,
      lectionaryKey: isSunday ? 'christmas-sunday' : `christmas-w1-${dayOfWeek}`,
    });
  }

  // 5. Lent
  if (utcMs > ashWednesdayMs && utcMs < holyThursdayMs) {
    const firstSundayOfLent = addDays(ashWednesdayMs, 4);
    const weekNumber =
      utcMs < firstSundayOfLent ? 0 : Math.floor(diffDays(utcMs, firstSundayOfLent) / 7) + 1;
    const isLaetare = isSunday && weekNumber === 4;
    const title =
      weekNumber === 0
        ? `${weekdayName} depois das Cinzas`
        : isSunday
          ? `${weekNumber}º Domingo da Quaresma`
          : weekNumber === 6
            ? `${weekdayName} da Semana Santa`
            : `${weekdayName} da ${weekNumber}ª semana da Quaresma`;
    return baseInfo({
      title,
      season: 'lent',
      color: isLaetare ? 'rose' : 'purple',
      isSolemnity: false,
      hasSecondReading: isSunday,
      weekNumber,
      lectionaryKey: isSunday ? `lent-${weekNumber}` : `lent-w${weekNumber}-${dayOfWeek}`,
    });
  }

  // 6. Easter Time
  if (utcMs > easterMs && utcMs < pentecostMs) {
    const weekNumber = Math.floor(diffDays(utcMs, easterMs) / 7) + 1;
    const title = isSunday
      ? `${weekNumber}º Domingo da Páscoa`
      : `${weekdayName} da ${weekNumber}ª semana da Páscoa`;
    return baseInfo({
      title,
      season: 'easter',
      color: 'white',
      isSolemnity: false,
      hasSecondReading: isSunday,
      weekNumber,
      lectionaryKey: isSunday ? `easter-${weekNumber}` : `easter-w${weekNumber}-${dayOfWeek}`,
    });
  }

  // 7. Ordinary Time
  let weekNumber: number;
  if (utcMs < ashWednesdayMs) {
    const week1SundayMs = addDays(baptismMs, -new Date(baptismMs).getUTCDay());
    const sundayOfCurrentWeek = addDays(utcMs, -dayOfWeek);
    weekNumber = Math.max(1, Math.floor(diffDays(sundayOfCurrentWeek, week1SundayMs) / 7) + 1);
  } else {
    const sundayOfCurrentWeek = addDays(utcMs, -dayOfWeek);
    weekNumber = Math.max(
      1,
      Math.min(34, 34 - Math.round(diffDays(christTheKingMs, sundayOfCurrentWeek) / 7)),
    );
  }

  const title = isSunday
    ? `${weekNumber}º Domingo do Tempo Comum`
    : `${weekdayName} da ${weekNumber}ª semana do Tempo Comum`;

  return baseInfo({
    title,
    season: 'ordinary',
    color: 'green',
    isSolemnity: false,
    hasSecondReading: isSunday,
    weekNumber,
    lectionaryKey: isSunday ? `ordinary-${weekNumber}` : `ordinary-w${weekNumber}-${dayOfWeek}`,
  });
}
