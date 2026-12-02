import { Type, type FunctionDeclaration } from '@google/genai';

/**
 * Future Database & Catalogue Integration Layer
 * ---------------------------------------------
 * Right now this MVP runs in FAQ-only mode (no database connected).
 * When you later connect Postgres (Supabase/Neon), MongoDB, or a library ILS/OPAC
 * (such as Koha), implement `CatalogAdapter` below and flip `isDatabaseConnected()`
 * to enable live Gemini function calling without rewriting the widget or chat route.
 */

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  availableCopies: number;
  totalCopies: number;
  shelfLocation?: string;
}

export interface LibraryToolResult {
  connected: boolean;
  data?: unknown;
  message: string;
}

export interface CatalogAdapter {
  searchCatalog(query: string, limit?: number): Promise<BookRecord[]>;
  checkBookAvailability(bookIdOrIsbn: string): Promise<BookRecord | null>;
}

export function isDatabaseConnected(): boolean {
  // Set ENABLE_DB_TOOLS=true once a real CatalogAdapter is wired up.
  return process.env.ENABLE_DB_TOOLS === 'true' && Boolean(process.env.DATABASE_URL);
}

/**
 * Gemini function declarations ready to be passed to `config.tools`
 * once `isDatabaseConnected()` returns true.
 */
export const libraryToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'search_catalog',
    description:
      'Search the college library catalogue by book title, author, subject, or ISBN.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Title, author name, subject keyword, or ISBN to search for.',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Maximum number of matching books to return (default 5).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'check_book_availability',
    description:
      'Check live copy availability and shelf location for a specific book ID or ISBN.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        identifier: {
          type: Type.STRING,
          description: 'Book catalogue ID or ISBN.',
        },
      },
      required: ['identifier'],
    },
  },
];

/**
 * Dispatcher for future Gemini tool calls.
 * Replace the placeholder branches below with calls to your database/ILS adapter.
 */
export async function executeLibraryTool(
  toolName: string,
  _args: Record<string, unknown>,
): Promise<LibraryToolResult> {
  if (!isDatabaseConnected()) {
    return {
      connected: false,
      message:
        'A library database is not connected yet, so live catalogue and account data cannot be checked right now.',
    };
  }

  switch (toolName) {
    case 'search_catalog':
    case 'check_book_availability':
      return {
        connected: false,
        message:
          'Database adapter is not implemented yet. Wire your CatalogAdapter in api/_lib/tools.ts.',
      };
    default:
      return {
        connected: false,
        message: `Unknown library tool: ${toolName}`,
      };
  }
}
