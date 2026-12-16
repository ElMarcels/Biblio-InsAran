import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

type StudyPdfOptions = {
  title: string;
  type: string;
  content: string;
  notebookTitle: string;
  bookTitle?: string | null;
  author?: string | null;
  createdAt: Date;
  locale: "es" | "ca";
};

type PdfBlock =
  | { type: "heading"; text: string; level: number }
  | { type: "paragraph"; text: string }
  | { type: "list"; text: string; marker: string }
  | { type: "quote"; text: string }
  | { type: "rule" };

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CONTENT_BOTTOM = 65;

const COLORS = {
  ink: rgb(0.13, 0.18, 0.22),
  muted: rgb(0.39, 0.45, 0.48),
  accent: rgb(0.08, 0.43, 0.39),
  pale: rgb(0.92, 0.96, 0.94),
  line: rgb(0.83, 0.87, 0.85),
};

const LABELS = {
  es: {
    material: "MATERIAL DE ESTUDIO",
    notebook: "Cuaderno",
    book: "Libro",
    author: "Autoría",
    generated: "Generado",
    footer: "Repasa Libros · AranAI",
    page: "Página",
  },
  ca: {
    material: "MATERIAL D'ESTUDI",
    notebook: "Quadern",
    book: "Llibre",
    author: "Autoria",
    generated: "Generat",
    footer: "Repasa Libros · AranAI",
    page: "Pàgina",
  },
} as const;

function printableText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u00a0/g, " ")
    .replace(/[^\x20-\xFF\n\r\t]/g, " ");
}

function cleanInlineMarkdown(value: string): string {
  return printableText(value)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function parseStudyMarkdown(content: string): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  let paragraph: string[] = [];
  let quote: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", text: cleanInlineMarkdown(paragraph.join(" ")) });
    paragraph = [];
  };
  const flushQuote = () => {
    if (quote.length) blocks.push({ type: "quote", text: cleanInlineMarkdown(quote.join(" ")) });
    quote = [];
  };
  const flushText = () => {
    flushParagraph();
    flushQuote();
  };

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      flushText();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushText();
      blocks.push({ type: "heading", text: cleanInlineMarkdown(heading[2]), level: heading[1].length });
      continue;
    }

    if (/^(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
      flushText();
      blocks.push({ type: "rule" });
      continue;
    }

    const listItem = line.match(/^(?:[-*+]\s+|(\d{1,3})[.)]\s+)(.+)$/);
    if (listItem) {
      flushText();
      blocks.push({
        type: "list",
        text: cleanInlineMarkdown(listItem[2]),
        marker: listItem[1] ? `${listItem[1]}.` : "",
      });
      continue;
    }

    const quoted = line.match(/^>\s?(.*)$/);
    if (quoted) {
      flushParagraph();
      quote.push(quoted[1]);
      continue;
    }

    flushQuote();
    paragraph.push(line);
  }

  flushText();
  return blocks.filter((block) => block.type === "rule" || ("text" in block && Boolean(block.text)));
}

function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = printableText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= width) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    line = "";
    let fragment = "";
    for (const character of word) {
      if (fragment && font.widthOfTextAtSize(`${fragment}${character}`, size) > width) {
        lines.push(fragment);
        fragment = character;
      } else {
        fragment += character;
      }
    }
    line = fragment;
  }

  if (line) lines.push(line);
  return lines;
}

function drawRunningHeader(page: PDFPage, bold: PDFFont) {
  page.drawText("REPASA LIBROS", {
    x: MARGIN,
    y: PAGE_HEIGHT - 33,
    size: 8,
    font: bold,
    color: COLORS.accent,
  });
  page.drawRectangle({
    x: PAGE_WIDTH - MARGIN - 4,
    y: PAGE_HEIGHT - 35,
    width: 4,
    height: 4,
    color: COLORS.accent,
  });
  page.drawLine({
    start: { x: MARGIN, y: PAGE_HEIGHT - 46 },
    end: { x: PAGE_WIDTH - MARGIN, y: PAGE_HEIGHT - 46 },
    thickness: 0.8,
    color: COLORS.line,
  });
}

export async function createStudyPdf(options: StudyPdfOptions): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(printableText(options.title));
  pdf.setAuthor("Repasa Libros · Biblioteca INS Aran");
  pdf.setSubject(`${options.type} · ${options.bookTitle ?? options.notebookTitle}`);
  pdf.setCreator("Repasa Libros · AranAI");
  pdf.setCreationDate(options.createdAt);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const labels = LABELS[options.locale];
  const pages: PDFPage[] = [];
  let page: PDFPage;
  let y: number;

  const addPage = () => {
    const nextPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(nextPage);
    drawRunningHeader(nextPage, bold);
    return nextPage;
  };

  page = addPage();
  y = PAGE_HEIGHT - 76;
  page.drawRectangle({ x: MARGIN, y: y - 4, width: 142, height: 20, color: COLORS.pale });
  page.drawText(labels.material, {
    x: MARGIN + 9,
    y: y + 2,
    size: 8,
    font: bold,
    color: COLORS.accent,
  });
  y -= 42;

  for (const line of wrapText(options.title, bold, 25, CONTENT_WIDTH)) {
    page.drawText(line, { x: MARGIN, y, size: 25, font: bold, color: COLORS.ink });
    y -= 31;
  }
  y -= 5;

  const date = new Intl.DateTimeFormat(options.locale === "ca" ? "ca-ES" : "es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(options.createdAt);
  const metadataLines = [
    options.bookTitle
      ? `${labels.book}: ${options.bookTitle}${options.author ? ` · ${labels.author}: ${options.author}` : ""}`
      : `${labels.notebook}: ${options.notebookTitle}`,
    options.bookTitle ? `${labels.notebook}: ${options.notebookTitle} · ${labels.generated}: ${date}` : `${labels.generated}: ${date}`,
  ];
  for (const metadata of metadataLines) {
    for (const line of wrapText(metadata, regular, 9.5, CONTENT_WIDTH)) {
      page.drawText(line, { x: MARGIN, y, size: 9.5, font: regular, color: COLORS.muted });
      y -= 14;
    }
  }

  y -= 8;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: MARGIN + 48, y },
    thickness: 2.2,
    color: COLORS.accent,
  });
  y -= 25;

  const ensureSpace = (height: number) => {
    if (y - height < CONTENT_BOTTOM) {
      page = addPage();
      y = PAGE_HEIGHT - 67;
    }
  };

  for (const block of parseStudyMarkdown(options.content)) {
    if (block.type === "rule") {
      ensureSpace(14);
      page.drawLine({
        start: { x: MARGIN, y: y - 3 },
        end: { x: MARGIN + CONTENT_WIDTH, y: y - 3 },
        thickness: 0.8,
        color: COLORS.line,
      });
      y -= 17;
      continue;
    }

    if (block.type === "heading") {
      const size = block.level === 1 ? 18 : block.level === 2 ? 14 : 11.5;
      const lineHeight = size + 5;
      const lines = wrapText(block.text, bold, size, CONTENT_WIDTH);
      ensureSpace(lines.length * lineHeight + 13);
      y -= block.level === 1 ? 5 : 2;
      for (const line of lines) {
        page.drawText(line, {
          x: MARGIN,
          y,
          size,
          font: bold,
          color: block.level <= 2 ? COLORS.accent : COLORS.ink,
        });
        y -= lineHeight;
      }
      y -= block.level <= 2 ? 8 : 5;
      continue;
    }

    if (block.type === "list") {
      const textX = MARGIN + 19;
      const lines = wrapText(block.text, regular, 10.5, CONTENT_WIDTH - 19);
      for (let index = 0; index < lines.length; index += 1) {
        ensureSpace(16);
        if (index === 0 && block.marker) {
          page.drawText(block.marker, { x: MARGIN, y, size: 9.5, font: bold, color: COLORS.accent });
        } else if (index === 0) {
          page.drawCircle({ x: MARGIN + 3, y: y + 3, size: 2.1, color: COLORS.accent });
        }
        page.drawText(lines[index], { x: textX, y, size: 10.5, font: regular, color: COLORS.ink });
        y -= 15;
      }
      y -= 3;
      continue;
    }

    if (block.type === "quote") {
      const lines = wrapText(block.text, italic, 10.5, CONTENT_WIDTH - 25);
      for (const line of lines) {
        ensureSpace(19);
        page.drawRectangle({ x: MARGIN, y: y - 4, width: CONTENT_WIDTH, height: 17, color: COLORS.pale });
        page.drawRectangle({ x: MARGIN, y: y - 4, width: 2.5, height: 17, color: COLORS.accent });
        page.drawText(line, { x: MARGIN + 12, y, size: 10.5, font: italic, color: COLORS.ink });
        y -= 18;
      }
      y -= 3;
      continue;
    }

    const lines = wrapText(block.text, regular, 10.5, CONTENT_WIDTH);
    for (const line of lines) {
      ensureSpace(16);
      page.drawText(line, { x: MARGIN, y, size: 10.5, font: regular, color: COLORS.ink });
      y -= 15;
    }
    y -= 5;
  }

  pages.forEach((currentPage, index) => {
    currentPage.drawLine({
      start: { x: MARGIN, y: 49 },
      end: { x: PAGE_WIDTH - MARGIN, y: 49 },
      thickness: 0.7,
      color: COLORS.line,
    });
    currentPage.drawText(labels.footer, {
      x: MARGIN,
      y: 33,
      size: 8,
      font: regular,
      color: COLORS.muted,
    });
    const pageLabel = `${labels.page} ${index + 1} / ${pages.length}`;
    currentPage.drawText(pageLabel, {
      x: PAGE_WIDTH - MARGIN - regular.widthOfTextAtSize(pageLabel, 8),
      y: 33,
      size: 8,
      font: regular,
      color: COLORS.muted,
    });
  });

  return pdf.save();
}