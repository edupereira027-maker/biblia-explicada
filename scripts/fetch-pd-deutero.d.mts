export interface DeuteroBookMeta {
  readonly id: 'TOB' | 'JDT' | 'WIS' | 'SIR' | 'BAR' | '1MA' | '2MA';
  readonly name: string;
  readonly chapters: number;
}

export interface NormalizedVerse {
  readonly number: number;
  readonly text: string;
}

export interface NormalizedBookAsset {
  readonly version: 1;
  readonly translationId: 'local-pd:matos-soares';
  readonly translationName: string;
  readonly language: 'pt';
  readonly license: 'CC0-1.0';
  readonly attribution: string;
  readonly bookId: DeuteroBookMeta['id'];
  readonly bookName: string;
  readonly chapters: Record<string, NormalizedVerse[]>;
}

export declare const SOURCE_URL: string;
export declare const DEUTERO_BOOKS: readonly DeuteroBookMeta[];
export declare const DEUTERO_BOOK_MAP: Map<string, DeuteroBookMeta>;
export declare const TRANSLATION_ID: 'local-pd:matos-soares';
export declare const TRANSLATION_NAME: string;
export declare const LICENSE: 'CC0-1.0';
export declare const ATTRIBUTION: string;

export declare function normalizeOrthographyAo90(text: string): string;
export declare function normalizeBookPayload(bookId: string, rawBook: unknown): NormalizedBookAsset;
export declare function extractDeuterocanonicalBooks(
  fullBiblePayload: unknown,
): Map<string, NormalizedBookAsset>;
export declare function validateLectionaryCoverage(
  normalizedBooksById: Map<string, NormalizedBookAsset>,
  lectionaryDir?: string,
): Promise<{ readingsChecked: number }>;
