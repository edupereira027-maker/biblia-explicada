export type BibleLanguage = 'pt' | 'es' | 'en';
export type BibleSource = 'bible-api' | 'helloao' | 'local-pd' | 'api-bible';
export type Testament = 'AT' | 'NT';
export type BookCanon = 'proto' | 'deutero';

// União estrita dos 73 livros canônicos (66 protocanônicos + 7 deuterocanônicos:
// TOB, JDT, WIS, SIR, BAR, 1MA, 2MA) conforme AD-2 e AD-9.
export type UsfmBookId =
  | 'GEN' | 'EXO' | 'LEV' | 'NUM' | 'DEU' | 'JOS' | 'JDG' | 'RUT'
  | '1SA' | '2SA' | '1KI' | '2KI' | '1CH' | '2CH' | 'EZR' | 'NEH'
  | 'TOB' | 'JDT' | 'EST' | '1MA' | '2MA' | 'JOB' | 'PSA' | 'PRO'
  | 'ECC' | 'SNG' | 'WIS' | 'SIR' | 'ISA' | 'JER' | 'LAM' | 'BAR'
  | 'EZK' | 'DAN' | 'HOS' | 'JOL' | 'AMO' | 'OBA' | 'JON' | 'MIC'
  | 'NAM' | 'HAB' | 'ZEP' | 'HAG' | 'ZEC' | 'MAL'
  | 'MAT' | 'MRK' | 'LUK' | 'JHN' | 'ACT' | 'ROM' | '1CO' | '2CO'
  | 'GAL' | 'EPH' | 'PHP' | 'COL' | '1TH' | '2TH' | '1TI' | '2TI'
  | 'TIT' | 'PHM' | 'HEB' | 'JAS' | '1PE' | '2PE' | '1JN' | '2JN'
  | '3JN' | 'JUD' | 'REV';

export interface BibleBook {
  readonly id: UsfmBookId;
  readonly name: string;
  readonly testament: Testament;
  readonly canon: BookCanon;
  readonly chapters: number;
}

export type TranslationId = `${BibleSource}:${string}`;
export type TranslationScope = 'full' | 'nt-only' | 'with-deutero' | 'partial';

export type OpenLicenseKind =
  | 'public-domain'
  | 'cc0'
  | 'cc-by'
  | 'cc-by-sa'
  | 'api-licensed';

export interface LicenseEvaluation {
  readonly eligible: boolean;
  readonly kind?: OpenLicenseKind;
  readonly label?: string;
  readonly requiresAttribution: boolean;
  readonly reason?: 'missing' | 'restrictive' | 'unrecognized';
}

export interface Translation {
  readonly id: TranslationId;
  readonly source: BibleSource;
  readonly rawId: string;
  readonly language: BibleLanguage;
  readonly name: string;
  readonly shortName: string;
  readonly scope: TranslationScope;
  readonly bookCount: number;
  readonly license: string;
  readonly licenseUrl?: string;
  readonly requiresAttribution: boolean;
  readonly attribution?: string;
}

export interface Verse {
  readonly number: number;
  readonly text: string;
}

export type PassageScope =
  | { readonly kind: 'chapter' }
  | { readonly kind: 'verses'; readonly numbers: readonly number[] };

export interface Passage {
  readonly translationId: TranslationId;
  readonly translationName: string;
  readonly language: BibleLanguage;
  readonly bookId: UsfmBookId;
  readonly bookName: string;
  readonly chapter: number;
  readonly verses: readonly Verse[];
  readonly scope: PassageScope;
  readonly referenceLabel: string;
  readonly attribution?: string;
}

export interface BibleProvider {
  readonly source: BibleSource;
  listTranslations(signal?: AbortSignal): Promise<readonly Translation[]>;
  getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]>;
  getChapter(
    rawTranslationId: string,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<Passage>;
}
