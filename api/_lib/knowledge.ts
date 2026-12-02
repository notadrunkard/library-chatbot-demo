import fs from 'fs';
import path from 'path';

let cachedFaq: string | null = null;

const FALLBACK_FAQ = `# College Library FAQ
No FAQ file was found on disk. Inform the user that library FAQ information is temporarily unavailable and ask them to contact the library help desk.`;

export function getFaqKnowledge(): string {
  if (cachedFaq !== null) {
    return cachedFaq;
  }

  const candidatePaths = [
    path.join(process.cwd(), 'knowledge', 'faq.md'),
    path.resolve(__dirname, '..', '..', 'knowledge', 'faq.md'),
  ];

  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8').trim();
        if (content.length > 0) {
          cachedFaq = content;
          return cachedFaq;
        }
      }
    } catch {
      // Try next candidate path
    }
  }

  return FALLBACK_FAQ;
}
