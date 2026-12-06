import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  PDFName,
  PDFString,
  rgb
} from "pdf-lib";

/*
 * Résumé renderer — Template 1 ("Classic sidebar").
 *
 * The layout below is a fixed recreation of the supplied sample PDF:
 * A4 pages, pale-blue sidebar on the left, white main column on the right.
 * All words and values come from content/resumes/*.json (the CMS-managed
 * Resume Templates). This module intentionally contains no resume content:
 * if a required field is missing, the build fails instead of falling back
 * to data stored anywhere else.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const TOP = 42;
const BOTTOM = 804;
const SIDEBAR = { x: 21, top: 26, width: 186, height: 790 };
const LEFT = { x: 28, width: 166 };
const HEADING_LEFT = { x: 24, width: 170 };
const NAME_BOX = { x: 24, width: 172 };
const RIGHT = { x: 214, width: 353 };

const hex = (value) => {
  const int = Number.parseInt(value.slice(1), 16);
  return rgb(((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255);
};

const COLORS = {
  sidebar: hex("#dbe6f2"),
  heading: hex("#14598a"),
  body: hex("#141414"),
  muted: hex("#6e6e6e"),
  link: hex("#0b4fa3")
};

const FONT_FILES = {
  regular: "Carlito-Regular.ttf",
  bold: "Carlito-Bold.ttf",
  italic: "Carlito-Italic.ttf",
  boldItalic: "Carlito-BoldItalic.ttf",
  serifRegular: "PT_Serif-Web-Regular.ttf",
  serifBold: "PT_Serif-Web-Bold.ttf",
  serifItalic: "PT_Serif-Web-Italic.ttf",
  serifBoldItalic: "PT_Serif-Web-BoldItalic.ttf",
  oswaldBold: "Oswald-Bold.ttf",
  display: "BebasNeue-Regular.ttf",
  emoji: "NotoEmoji.ttf"
};

const THEME_PRESETS = {
  "classic-blue": { sidebar: "#DBE6F2", heading: "#14598A" },
  "neon-green": { sidebar: "#D9FFD6", heading: "#0B6B24" },
  teal: { sidebar: "#D9F1EE", heading: "#0E6666" },
  lavender: { sidebar: "#E9E4F8", heading: "#5B3A8E" },
  slate: { sidebar: "#E4E8EE", heading: "#344054" },
  sand: { sidebar: "#F8EAD3", heading: "#8A5A12" }
};

const isHexColor = (value) => /^#[0-9a-fA-F]{6}$/.test(String(value || "").trim());

const getPalette = (resume) => {
  const theme = resume.theme || {};
  if (theme.preset === "custom" && isHexColor(theme.sidebarColor) && isHexColor(theme.headingColor)) {
    return { sidebar: String(theme.sidebarColor).trim(), heading: String(theme.headingColor).trim() };
  }
  return THEME_PRESETS[theme.preset] || THEME_PRESETS["classic-blue"];
};

const themeNumber = (resume, key, fallback, min, max) => {
  const value = Number(resume.theme?.[key]);
  return Number.isFinite(value) && value > 0 ? Math.min(max, Math.max(min, value)) : fallback;
};

const themeFonts = (resume) => ({
  body: resume.theme?.bodyFont === "serif" ? "serif" : "carlito",
  heading:
    resume.theme?.headingFont === "oswald"
      ? "oswald"
      : resume.theme?.headingFont === "serif"
        ? "serif"
        : "carlito"
});

const requireField = (value, label) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new Error(`Résumé template is missing required field: ${label}`);
  }
  return value;
};

const requireList = (value, label) => {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Résumé template is missing required list: ${label}`);
  }
  return value;
};

const validateResume = (resume, fileName) => {
  const header = resume.header || {};
  for (const field of ["name", "title", "location", "email", "githubUrl"]) {
    requireField(header[field], `${fileName} · header.${field}`);
  }

  const labels = resume.labels || {};
  for (const field of ["education", "technicalSkills", "achievements", "certifications", "summary", "highlights", "experience"]) {
    requireField(labels[field], `${fileName} · labels.${field}`);
  }

  requireList(resume.education, `${fileName} · education`);
  resume.education.forEach((entry, index) => {
    requireField(entry.heading, `${fileName} · education[${index}].heading`);
    requireField(entry.detail, `${fileName} · education[${index}].detail`);
  });
  requireList(resume.technicalSkills, `${fileName} · technicalSkills`);
  requireField(resume.summary, `${fileName} · summary`);
  requireList(resume.highlights, `${fileName} · highlights`);
  requireList(resume.achievements, `${fileName} · achievements`);
  requireList(resume.certifications, `${fileName} · certifications`);
  requireList(resume.experience, `${fileName} · experience`);
  resume.experience.forEach((entry, index) => {
    for (const field of ["role", "company", "location", "dateRange"]) {
      requireField(entry[field], `${fileName} · experience[${index}].${field}`);
    }
    requireList(entry.lines, `${fileName} · experience[${index}].lines`);
  });

  if (resume.extraSections !== undefined && !Array.isArray(resume.extraSections)) {
    throw new Error(`Résumé template ${fileName} · extraSections must be a list.`);
  }
  return resume;
};

const loadActiveResume = async (contentDir) => {
  const resumesDir = path.join(contentDir, "resumes");
  let files;
  try {
    files = (await readdir(resumesDir)).filter((file) => file.endsWith(".json")).sort();
  } catch {
    throw new Error("No résumé templates found in content/resumes. Add one in the CMS Resume Templates section.");
  }
  if (files.length === 0) {
    throw new Error("No résumé templates found in content/resumes. Add one in the CMS Resume Templates section.");
  }

  const templates = [];
  for (const file of files) {
    const data = JSON.parse(await readFile(path.join(resumesDir, file), "utf8"));
    templates.push({ file, data });
  }

  const active = templates.filter((template) => template.data.activeTemplate === true);
  let chosen;
  if (active.length > 1) {
    console.warn(
      `Warning: multiple résumé templates are marked active (${active.map((t) => t.file).join(", ")}). Using ${active[0].file}.`
    );
    chosen = active[0];
  } else if (active.length === 1) {
    chosen = active[0];
  } else {
    chosen = templates.find((template) => template.file === "template-1.json") || templates[0];
    console.warn(`Warning: no résumé template is marked active. Using ${chosen.file}.`);
  }

  return { fileName: chosen.file, resume: validateResume(chosen.data, chosen.file) };
};

const loadFonts = async (doc, root) => {
  doc.registerFontkit(fontkit);
  const fonts = {};
  for (const [key, file] of Object.entries(FONT_FILES)) {
    const bytes = await readFile(path.join(root, "assets", "fonts", "resume", file));
    // Full embedding (no subsetting): subsetting with this pdf-lib/fontkit
    // combination corrupts glyph mapping for repeated text runs, while full
    // embedding renders reliably in all PDF readers.
    fonts[key] = await doc.embedFont(bytes, {
      features: { kern: false, liga: false, clig: false, calt: false, dist: false, rlig: false, locl: false }
    });
  }
  return fonts;
};

const fontForSegment = (fonts, segment, familyOverride) => {
  if (segment.emoji) return fonts.emoji;
  if (segment.font) return fonts[segment.font];
  const family = familyOverride || segment.fontFamily || "carlito";
  if (family === "serif") {
    if (segment.bold && segment.italic) return fonts.serifBoldItalic;
    if (segment.bold) return fonts.serifBold;
    if (segment.italic) return fonts.serifItalic;
    return fonts.serifRegular;
  }
  if (family === "oswald" && segment.bold) return fonts.oswaldBold;
  if (segment.bold && segment.italic) return fonts.boldItalic;
  if (segment.bold) return fonts.bold;
  if (segment.italic) return fonts.italic;
  return fonts.regular;
};

const parseMarkup = (text, base = {}) => {
  const segments = [];
  const pattern = /\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*]+)\*|\^([^^]+)\^/g;
  let lastIndex = 0;
  let match;
  const push = (value, extra = {}) => {
    if (value) segments.push({ text: String(value), ...base, ...extra });
  };
  while ((match = pattern.exec(String(text))) !== null) {
    push(String(text).slice(lastIndex, match.index));
    if (match[1] !== undefined) push(match[1], { bold: true, italic: true, super: false });
    else if (match[2] !== undefined) push(match[2], { bold: true, super: false });
    else if (match[3] !== undefined) push(match[3], { italic: true, super: false });
    else if (match[4] !== undefined) push(match[4], { super: true });
    lastIndex = match.index + match[0].length;
  }
  push(String(text).slice(lastIndex));
  return segments.filter((segment) => segment.text.length > 0);
};

const effectiveSize = (segment, size) => (segment.super ? size * 0.68 : segment.size || size);

const segmentWidth = (fonts, segment, text, size) =>
  segment.image
    ? effectiveSize(segment, size) * 1.05
    : fontForSegment(fonts, segment).widthOfTextAtSize(text, effectiveSize(segment, size));

const splitLongWord = (fonts, segment, word, size, width) => {
  const parts = [];
  let current = "";
  for (const char of word) {
    if (current && segmentWidth(fonts, segment, current + char, size) > width) {
      parts.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
};

const wrapSegments = (fonts, segments, size, width, leading = 1.3) => {
  const atoms = [];
  for (const segment of segments) {
    const parts = String(segment.text).split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (part.includes("\n")) {
        const chunks = part.split("\n");
        chunks.forEach((chunk, index) => {
          if (chunk) atoms.push({ segment, text: chunk, word: true });
          if (index < chunks.length - 1) atoms.push({ segment, text: "\n", newline: true });
        });
      } else if (/^\s+$/.test(part)) {
        atoms.push({ segment, text: " ", space: true });
      } else {
        atoms.push({ segment, text: part, word: true });
      }
    }
  }

  const lines = [];
  let line = [];
  let lineWidth = 0;
  const flush = () => {
    while (line.length && line[line.length - 1].space) {
      lineWidth -= segmentWidth(fonts, line[line.length - 1].segment, " ", size);
      line.pop();
    }
    if (line.length) lines.push(line);
    line = [];
    lineWidth = 0;
  };

  for (const atom of atoms) {
    if (atom.newline) {
      flush();
      continue;
    }
    const atomSize = effectiveSize(atom.segment, size);
    if (atom.space) {
      if (!line.length) continue;
      const spaceWidth = segmentWidth(fonts, atom.segment, " ", size);
      if (lineWidth + spaceWidth <= width) {
        line.push({ ...atom, width: spaceWidth, size: atomSize });
        lineWidth += spaceWidth;
      } else {
        flush();
      }
      continue;
    }

    let wordWidth = segmentWidth(fonts, atom.segment, atom.text, size);
    if (wordWidth > width) {
      flush();
      const chunks = splitLongWord(fonts, atom.segment, atom.text, size, width);
      chunks.forEach((chunk, index) => {
        const chunkWidth = segmentWidth(fonts, atom.segment, chunk, size);
        if (index < chunks.length - 1) {
          lines.push([{ ...atom, text: chunk, width: chunkWidth, size: atomSize }]);
        } else {
          line = [{ ...atom, text: chunk, width: chunkWidth, size: atomSize }];
          lineWidth = chunkWidth;
        }
      });
      continue;
    }

    if (line.length && lineWidth + wordWidth > width) flush();
    line.push({ ...atom, width: wordWidth, size: atomSize });
    lineWidth += wordWidth;
  }
  flush();

  return lines.map((pieces) => {
    const maxSize = Math.max(...pieces.map((piece) => piece.size));
    return { pieces, height: maxSize * leading, maxSize };
  });
};

const textItem = (
  fonts,
  textOrSegments,
  {
    size = 10.8,
    leading = 1.3,
    indent = 0,
    bulletText = null,
    bulletFont = "regular",
    xOffset = 0,
    alignName = false,
    fontFamily = null,
    color = COLORS.body,
    spaceBefore = 0,
    spaceAfter = 0,
    keepWithNext = false
  } = {}
) => {
  const segments = Array.isArray(textOrSegments) ? textOrSegments : parseMarkup(textOrSegments);
  if (fontFamily) {
    for (const segment of segments) {
      if (!segment.fontFamily) segment.fontFamily = fontFamily;
    }
  }
  return {
    kind: "text",
    segments,
    size,
    leading,
    indent,
    bulletText,
    bulletFont,
    xOffset,
    alignName,
    fontFamily,
    color,
    spaceBefore,
    spaceAfter,
    keepWithNext,
    lines: null
  };
};

// Items are first described with a nominal width, then wrapped once the
// target column is known. `prepareItem` performs that wrapping.
const prepareItem = (fonts, item, columnWidth) => {
  if (item.kind === "name") {
    const nameFont = fonts[item.fontKey || "display"] || fonts.display;
    let size = item.baseSize || 38;
    while (size > 18 && nameFont.widthOfTextAtSize(item.text, size) > NAME_BOX.width) {
      size -= 0.5;
    }
    item.displaySize = size;
    item.lines = [[{ segment: { font: item.fontKey || "display" }, text: item.text, width: nameFont.widthOfTextAtSize(item.text, size), size }]];
    item.lines = item.lines.map((pieces) => ({ pieces, height: size * 1.05, maxSize: size }));
    item.height = item.lines[0].height + item.spaceAfter;
    return item;
  }
  if (item.kind === "socialBar") {
    const labelFont = fontForSegment(fonts, { bold: true, fontFamily: item.fontFamily }, item.fontFamily);
    const urlFont = fontForSegment(fonts, { fontFamily: item.bodyFamily }, item.bodyFamily);
    item.links.forEach((link) => {
      link.labelWidth = labelFont.widthOfTextAtSize(link.label, item.labelSize);
      link.urlWidth = urlFont.widthOfTextAtSize(link.displayUrl, item.urlSize);
      link.groupWidth = item.iconSize + 5 + link.labelWidth;
    });
    if (item.variant === "print") {
      const widths = item.links.map((link) => Math.max(link.groupWidth, link.urlWidth));
      const total = widths.reduce((sum, value) => sum + value, 0);
      const gap = item.links.length > 1 ? Math.max(10, (columnWidth - total) / (item.links.length - 1)) : 0;
      const blockWidth = total + gap * Math.max(0, item.links.length - 1);
      let startX = Math.max(0, (columnWidth - blockWidth) / 2);
      item.slots = widths.map((width) => {
        const slot = { x: startX, width };
        startX += width + gap;
        return slot;
      });
      item.slotGap = gap;
    } else {
      const slotWidth = columnWidth / item.links.length;
      item.slots = item.links.map((_, index) => ({ x: index * slotWidth, width: slotWidth }));
      item.slotGap = 0;
    }
    const labelLine = item.labelSize * 1.3;
    item.height =
      14 + labelLine + (item.variant === "print" ? item.urlSize * 1.3 : 0) + (item.spaceAfter || 0);
    item.lines = [{ pieces: [], height: item.height - (item.spaceAfter || 0), maxSize: item.labelSize }];
    return item;
  }
  const width = (item.alignName ? HEADING_LEFT.width : columnWidth) - (item.indent || 0) - (item.xOffset || 0);
  item.lines = wrapSegments(fonts, item.segments, item.size, width, item.leading);
  item.height = item.lines.reduce((sum, line) => sum + line.height, 0) + item.spaceAfter;
  return item;
};

const firstLineHeight = (item) =>
  item.lines && item.lines.length ? item.lines[0].height : item.height || 0;

const paginate = (items) => {
  const pages = [];
  let page = [];
  let used = TOP;

  const newPage = () => {
    pages.push(page);
    page = [];
    used = TOP;
  };

  for (const originalItem of items) {
    let item = originalItem;
    while (item) {
      if (item.pageBreakBefore && page.length) {
        newPage();
      }
      const spaceBefore = page.length ? item.spaceBefore || 0 : 0;
      const remaining = BOTTOM - used - spaceBefore;

      if (item.keepWithNext && page.length) {
        const index = items.indexOf(originalItem);
        const next = items[index + 1];
        const needed = item.height + (next ? (next.spaceBefore || 0) + firstLineHeight(next) : 0);
        if (needed > remaining) {
          newPage();
          continue;
        }
      }

      if (item.kind === "text" && item.lines && item.height - (item.spaceAfter || 0) > remaining) {
        // Split a long paragraph/bullet across pages by lines.
        let fitCount = 0;
        let fitHeight = 0;
        for (const line of item.lines) {
          if (fitHeight + line.height <= remaining) {
            fitCount += 1;
            fitHeight += line.height;
          } else break;
        }
        if (fitCount === 0) {
          if (page.length) {
            newPage();
            continue;
          }
          fitCount = 1;
        }
        if (fitCount < item.lines.length) {
          const first = {
            ...item,
            lines: item.lines.slice(0, fitCount),
            height: fitHeight,
            spaceAfter: 0
          };
          page.push({ item: first, spaceBefore });
          page.push({ spacer: true, height: 0 });
          newPage();
          const rest = {
            ...item,
            lines: item.lines.slice(fitCount),
            spaceBefore: 0
          };
          rest.height = rest.lines.reduce((sum, line) => sum + line.height, 0) + (rest.spaceAfter || 0);
          item = rest;
          continue;
        }
      }

      if (item.height > remaining && page.length) {
        newPage();
        continue;
      }

      page.push({ item, spaceBefore });
      used += spaceBefore + item.height;
      item = null;
    }
  }

  if (page.length || pages.length === 0) pages.push(page);
  return pages;
};

const addLinkRefs = (doc, page, links) => {
  if (!links.length) return;
  const refs = links.map((link) => {
    const action = doc.context.obj({
      Type: PDFName.of("Action"),
      S: PDFName.of("URI"),
      URI: PDFString.of(link.url)
    });
    const annotation = doc.context.obj({
      Type: PDFName.of("Annot"),
      Subtype: PDFName.of("Link"),
      Rect: link.rect,
      Border: [0, 0, 0],
      A: action
    });
    return doc.context.register(annotation);
  });
  page.node.set(PDFName.of("Annots"), doc.context.obj(refs));
};

const drawColumn = (doc, page, fonts, entries, column, links, icons) => {
  let y = TOP;
  let first = true;
  for (const entry of entries) {
    if (entry.spacer) continue;
    const { item } = entry;
    if (!first) y += entry.spaceBefore || 0;
    first = false;

    if (item.kind === "name") {
      const line = item.lines[0];
      const baselineTop = y + item.displaySize * 0.82;
      page.drawText(item.text, {
        x: NAME_BOX.x,
        y: PAGE_HEIGHT - baselineTop,
        font: fonts[item.fontKey || "display"] || fonts.display,
        size: item.displaySize,
        color: item.color || COLORS.heading
      });
      y += line.height + (item.spaceAfter || 0);
      continue;
    }

    if (item.kind === "socialBar") {
      const barTop = y;
      const barHeight = item.height - (item.spaceAfter || 0);
      const barBottom = barTop + barHeight;
      const borderColor = hex("#E2E8F0");
      const dividerColor = hex("#CBD5E1");
      page.drawLine({
        start: { x: column.x, y: PAGE_HEIGHT - barTop },
        end: { x: column.x + column.width, y: PAGE_HEIGHT - barTop },
        thickness: 0.8,
        color: borderColor
      });
      page.drawLine({
        start: { x: column.x, y: PAGE_HEIGHT - barBottom },
        end: { x: column.x + column.width, y: PAGE_HEIGHT - barBottom },
        thickness: 0.8,
        color: borderColor
      });
      for (let index = 1; index < item.slots.length; index += 1) {
        const previous = item.slots[index - 1];
        const next = item.slots[index];
        const dividerX = column.x + (previous.x + previous.width + next.x) / 2;
        page.drawLine({
          start: { x: dividerX, y: PAGE_HEIGHT - (barTop + 5) },
          end: { x: dividerX, y: PAGE_HEIGHT - (barBottom - 5) },
          thickness: 0.8,
          color: dividerColor
        });
      }
      const labelFont = fontForSegment(fonts, { bold: true, fontFamily: item.fontFamily }, item.fontFamily);
      const urlFont = fontForSegment(fonts, { fontFamily: item.bodyFamily }, item.bodyFamily);
      item.slots.forEach((slot, index) => {
        const link = item.links[index];
        const groupX = column.x + slot.x + (slot.width - link.groupWidth) / 2;
        const labelTop = barTop + 7;
        if (icons?.[link.icon]) {
          page.drawImage(icons[link.icon], {
            x: groupX,
            y: PAGE_HEIGHT - (labelTop + item.iconSize),
            width: item.iconSize,
            height: item.iconSize
          });
        }
        page.drawText(link.label, {
          x: groupX + item.iconSize + 5,
          y: PAGE_HEIGHT - (labelTop + item.labelSize * 0.82),
          font: labelFont,
          size: item.labelSize,
          color: item.color || COLORS.heading
        });
        if (item.variant === "print") {
          const urlX = column.x + slot.x + (slot.width - link.urlWidth) / 2;
          page.drawText(link.displayUrl, {
            x: urlX,
            y: PAGE_HEIGHT - (labelTop + item.labelSize * 1.3 + item.urlSize * 0.82),
            font: urlFont,
            size: item.urlSize,
            color: hex("#64748B")
          });
        }
        links.push({
          rect: [
            column.x + slot.x,
            PAGE_HEIGHT - barBottom,
            column.x + slot.x + slot.width,
            PAGE_HEIGHT - barTop
          ],
          url: link.url
        });
      });
      y += item.height;
      continue;
    }

    const baseX = (item.alignName ? HEADING_LEFT.x : column.x) + (item.xOffset || 0);
    const x = baseX + (item.indent || 0);
    item.lines.forEach((line, lineIndex) => {
      const baselineTop = y + line.maxSize * 0.82;
      if (item.bulletText && lineIndex === 0) {
        if (item.bulletText === "📍" && icons?.pin) {
          const iconSize = 11.5;
          page.drawImage(icons.pin, {
            x: baseX,
            y: PAGE_HEIGHT - (y + iconSize),
            width: iconSize,
            height: iconSize
          });
        } else {
          page.drawText(item.bulletText, {
            x: baseX,
            y: PAGE_HEIGHT - baselineTop,
            font: fontForSegment(fonts, { font: item.bulletFont, emoji: item.bulletFont === "emoji" }),
            size: item.bulletFont === "emoji" ? Math.min(11, item.size) : item.size,
            color: item.bulletColor || COLORS.body
          });
        }
      }
      // Merge adjacent pieces with the same style into a single text run.
      // Drawing whole runs (rather than word-by-word) keeps glyph advances
      // and kerning consistent with the embedded font metrics.
      const runs = [];
      for (const piece of line.pieces) {
        const key = [
          piece.segment.bold ? "b" : "",
          piece.segment.italic ? "i" : "",
          piece.segment.super ? "s" : "",
          piece.segment.emoji ? "e" : "",
          piece.segment.font || "",
          piece.segment.image || "",
          piece.size,
          piece.segment.link || "",
          piece.segment.underline ? "u" : ""
        ].join("|");
        const last = runs[runs.length - 1];
        if (last && last.key === key) {
          last.text += piece.text;
        } else {
          runs.push({ key, segment: piece.segment, size: piece.size, text: piece.text });
        }
      }
      let cursor = x;
      for (const run of runs) {
        const size = run.size;
        if (run.segment.image && icons?.[run.segment.image]) {
          const iconSize = size * 1.05;
          const topOffset = Math.max(0, (line.height - iconSize) / 2);
          page.drawImage(icons[run.segment.image], {
            x: cursor,
            y: PAGE_HEIGHT - (y + topOffset + iconSize),
            width: iconSize,
            height: iconSize
          });
          if (run.segment.link) {
            links.push({
              rect: [cursor, PAGE_HEIGHT - (y + line.height), cursor + iconSize, PAGE_HEIGHT - y],
              url: run.segment.link
            });
          }
          cursor += iconSize;
          continue;
        }
        const font = fontForSegment(fonts, run.segment);
        const runWidth = font.widthOfTextAtSize(run.text, size);
        const baseline = baselineTop - (run.segment.super ? size * 0.42 : 0);
        const color = run.segment.color || item.color || COLORS.body;
        if (run.segment.emoji && run.text.trim() === "📍" && icons?.pin) {
          const iconSize = size * 1.05;
          page.drawImage(icons.pin, {
            x: cursor,
            y: PAGE_HEIGHT - (y + iconSize),
            width: iconSize,
            height: iconSize
          });
          cursor += runWidth;
          continue;
        }
        page.drawText(run.text, {
          x: cursor,
          y: PAGE_HEIGHT - baseline,
          font,
          size,
          color
        });
        if (run.segment.underline) {
          const underlineY = PAGE_HEIGHT - (baselineTop + 2.5);
          page.drawLine({
            start: { x: cursor, y: underlineY },
            end: { x: cursor + runWidth, y: underlineY },
            thickness: 0.7,
            color
          });
        }
        if (run.segment.link) {
          links.push({
            rect: [cursor, PAGE_HEIGHT - (y + line.height), cursor + runWidth, PAGE_HEIGHT - y],
            url: run.segment.link
          });
        }
        cursor += runWidth;
      }
      y += line.height;
    });
    y += item.spaceAfter || 0;
  }
};

const heading = (
  fonts,
  label,
  { icon = null, rightColumn = false, color = COLORS.heading, size = 12.5, fontFamily = null } = {}
) => {
  return textItem(
    fonts,
    [{ text: label, bold: true, color }],
    {
      size,
      leading: 1.2,
      indent: icon ? 16 : 0,
      bulletText: icon,
      bulletFont: icon ? "emoji" : "regular",
      bulletColor: color,
      color,
      fontFamily,
      alignName: !rightColumn,
      spaceBefore: rightColumn ? 0 : 10,
      spaceAfter: 10,
      keepWithNext: true
    }
  );
};

const bullet = (
  fonts,
  text,
  { spaceAfter = 4, leading = 1.3, xOffset = 0, size = 10.2, fontFamily = null } = {}
) =>
  textItem(fonts, text, {
    size,
    leading,
    indent: 10,
    xOffset,
    fontFamily,
    bulletText: "•",
    bulletFont: "regular",
    spaceAfter
  });

const buildLeftItems = (fonts, resume) => {
  const items = [];
  const { header, labels } = resume;
  const palette = getPalette(resume);
  const headingRgb = hex(palette.heading);
  const fontsChoice = themeFonts(resume);
  const bodySize = themeNumber(resume, "bodySize", 10.2, 8, 14);
  const detailSize = themeNumber(resume, "detailSize", 9.2, 7, 12);
  const headingSize = themeNumber(resume, "headingSize", 12.5, 9, 20);
  const titleSize = themeNumber(resume, "titleSize", 14.5, 10, 24);

  items.push({
    kind: "name",
    text: header.name,
    spaceAfter: 4,
    color: headingRgb,
    fontKey: resume.theme?.nameFont === "oswald" ? "oswaldBold" : "display",
    baseSize: themeNumber(resume, "nameSize", 38, 18, 64)
  });
  const titleItem = textItem(fonts, header.title, {
    size: titleSize,
    leading: 1.18,
    spaceAfter: 14,
    alignName: true,
    fontFamily: fontsChoice.body
  });
  items.push(titleItem);

  const contact = (icon, segments, spaceAfter = 12) =>
    textItem(fonts, segments, {
      size: bodySize + 0.3,
      leading: 1.25,
      indent: 16,
      fontFamily: fontsChoice.body,
      bulletText: icon,
      bulletFont: "emoji",
      spaceAfter
    });

  if (header.phone) items.push(contact("📞", [{ text: header.phone }]));
  items.push(contact("📍", [{ text: header.location }]));
  items.push(
    contact(
      "✉",
      [{ text: header.email, color: headingRgb, underline: true, link: `mailto:${header.email}` }],
      20
    )
  );

  items.push(
    heading(fonts, labels.education, {
      icon: "📚",
      color: headingRgb,
      size: headingSize,
      fontFamily: fontsChoice.heading
    })
  );
  resume.education.forEach((entry, index) => {
    const segments = parseMarkup(entry.heading, { bold: true });
    if (entry.institution) segments.push({ text: `, ${entry.institution}` });
    items.push(
      textItem(fonts, segments, { size: bodySize, leading: 1.28, spaceAfter: 1, fontFamily: fontsChoice.body })
    );
    items.push(
      textItem(fonts, entry.detail, {
        size: detailSize,
        leading: 1.25,
        color: COLORS.muted,
        fontFamily: fontsChoice.body,
        spaceAfter: index === resume.education.length - 1 ? 16 : 11
      })
    );
  });

  items.push(
    heading(fonts, labels.technicalSkills, {
      icon: "💻",
      color: headingRgb,
      size: headingSize,
      fontFamily: fontsChoice.heading
    })
  );
  resume.technicalSkills.forEach((skill) =>
    items.push(bullet(fonts, skill, { spaceAfter: 3.5, xOffset: 4, size: bodySize, fontFamily: fontsChoice.body }))
  );

  items.push(
    heading(fonts, labels.achievements, {
      icon: "🏆",
      color: headingRgb,
      size: headingSize,
      fontFamily: fontsChoice.heading
    })
  );
  resume.achievements.forEach((item) =>
    items.push(bullet(fonts, item, { spaceAfter: 5, xOffset: 4, size: bodySize, fontFamily: fontsChoice.body }))
  );

  items.push(
    heading(fonts, labels.certifications, {
      icon: "🏅",
      color: headingRgb,
      size: headingSize,
      fontFamily: fontsChoice.heading
    })
  );
  resume.certifications.forEach((item) =>
    items.push(bullet(fonts, item, { spaceAfter: 5, xOffset: 4, size: bodySize, fontFamily: fontsChoice.body }))
  );

  return items;
};

const buildRightItems = (fonts, resume, variant = "digital") => {
  const items = [];
  const { header, labels } = resume;
  const palette = getPalette(resume);
  const headingRgb = hex(palette.heading);
  const fontsChoice = themeFonts(resume);
  const bodySize = themeNumber(resume, "bodySize", 10.2, 8, 14);
  const headingSize = themeNumber(resume, "headingSize", 12.5, 9, 20);
  const headingOpts = { rightColumn: true, color: headingRgb, size: headingSize, fontFamily: fontsChoice.heading };

  items.push(heading(fonts, labels.summary, headingOpts));
  items.push(
    textItem(fonts, resume.summary, {
      size: bodySize,
      leading: 1.5,
      spaceAfter: 12,
      keepWithNext: true,
      fontFamily: fontsChoice.body
    })
  );

  const normalizeLink = (value) => {
    const trimmed = String(value).trim();
    return /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };
  const displayUrl = (value) => normalizeLink(value).replace(/^https?:\/\//i, "");
  const socialLinks = [];
  if (header.githubUrl && String(header.githubUrl).trim()) {
    socialLinks.push({
      icon: "github",
      label: "GitHub",
      url: normalizeLink(header.githubUrl),
      displayUrl: displayUrl(header.githubUrl)
    });
  }
  if (header.linkedinUrl && String(header.linkedinUrl).trim()) {
    socialLinks.push({
      icon: "linkedin",
      label: "LinkedIn",
      url: normalizeLink(header.linkedinUrl),
      displayUrl: displayUrl(header.linkedinUrl)
    });
  }
  if (header.portfolioUrl && String(header.portfolioUrl).trim()) {
    socialLinks.push({
      icon: "briefcase",
      label: "Portfolio",
      url: normalizeLink(header.portfolioUrl),
      displayUrl: displayUrl(header.portfolioUrl)
    });
  }
  if (socialLinks.length) {
    const labelSize = bodySize + 0.6;
    items.push({
      kind: "socialBar",
      variant,
      links: socialLinks,
      labelSize,
      urlSize: 8.5,
      iconSize: labelSize * 1.05,
      fontFamily: fontsChoice.heading,
      bodyFamily: fontsChoice.body,
      color: headingRgb,
      spaceBefore: 6,
      spaceAfter: 12,
      keepWithNext: true
    });
  }

  items.push(heading(fonts, labels.highlights, headingOpts));
  resume.highlights.forEach((item) =>
    items.push(bullet(fonts, item, { spaceAfter: 10, leading: 1.55, size: bodySize, fontFamily: fontsChoice.body }))
  );

  const experienceHeading = heading(fonts, labels.experience, headingOpts);
  experienceHeading.pageBreakBefore = true;
  items.push(experienceHeading);
  resume.experience.forEach((entry, entryIndex) => {
    const segments = [
      { text: entry.role, bold: true },
      { text: ` in ${entry.company}` }
    ];
    if (entry.companyNote) segments.push({ text: ` ${entry.companyNote}` });
    segments.push({ text: ", " });
    segments.push({ text: "📍", emoji: true });
    segments.push({ text: entry.location });
    items.push(
      textItem(fonts, segments, {
        size: bodySize + 1.1,
        leading: 1.28,
        spaceBefore: entryIndex === 0 ? 2 : 12,
        spaceAfter: 1,
        keepWithNext: true,
        fontFamily: fontsChoice.body
      })
    );
    items.push(
      textItem(fonts, `(${entry.dateRange})`, {
        size: bodySize,
        leading: 1.28,
        spaceAfter: 5,
        fontFamily: fontsChoice.body
      })
    );
    entry.lines.forEach((line, lineIndex) => {
      items.push(
        textItem(fonts, line, {
          size: bodySize,
          leading: 1.42,
          spaceAfter: lineIndex === entry.lines.length - 1 ? 4 : 4,
          fontFamily: fontsChoice.body
        })
      );
    });
  });

  return items;
};

const applyExtraSections = (fonts, resume, leftItems, rightItems) => {
  const palette = getPalette(resume);
  const headingRgb = hex(palette.heading);
  const fontsChoice = themeFonts(resume);
  const bodySize = themeNumber(resume, "bodySize", 10.2, 8, 14);
  const headingSize = themeNumber(resume, "headingSize", 12.5, 9, 20);
  for (const section of resume.extraSections || []) {
    const target = section.column === "left" ? leftItems : rightItems;
    target.push(
      heading(fonts, String(section.title || "").toUpperCase(), {
        icon: null,
        rightColumn: section.column !== "left",
        color: headingRgb,
        size: headingSize,
        fontFamily: fontsChoice.heading
      })
    );
    const leftDetailOffset = section.column === "left" ? 4 : 0;
    for (const itemText of section.items || []) {
      if (section.bodyType === "paragraphs") {
        target.push(
          textItem(fonts, itemText, {
            size: bodySize,
            leading: 1.42,
            spaceAfter: 5,
            xOffset: leftDetailOffset,
            fontFamily: fontsChoice.body
          })
        );
      } else {
        target.push(
          bullet(fonts, itemText, {
            spaceAfter: 4,
            xOffset: leftDetailOffset,
            size: bodySize,
            fontFamily: fontsChoice.body
          })
        );
      }
    }
  }
};

export const buildResumePdf = async ({ root, contentDir, distDir }) => {
  const { fileName, resume } = await loadActiveResume(contentDir);

  const renderVariant = async (variant) => {
  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc, root);
  const embedIcon = async (file) =>
    doc.embedPng(await readFile(path.join(root, "assets", "icons", file)));
  const icons = {
    pin: await embedIcon("location-pin.png"),
    github: await embedIcon("github.png"),
    linkedin: await embedIcon("linkedin.png"),
    briefcase: await embedIcon("briefcase.png")
  };

  const leftItems = buildLeftItems(fonts, resume);
  const rightItems = buildRightItems(fonts, resume, variant);
  applyExtraSections(fonts, resume, leftItems, rightItems);

  const preparedLeft = leftItems.map((item) => prepareItem(fonts, item, LEFT.width));
  const preparedRight = rightItems.map((item) => prepareItem(fonts, item, RIGHT.width));
  const leftPages = paginate(preparedLeft);
  const rightPages = paginate(preparedRight);
  const pageCount = Math.max(leftPages.length, rightPages.length);

  if (pageCount > 2 && !(resume.extraSections || []).length) {
    console.warn(
      `Warning: résumé (${resume.templateName || fileName}) currently flows to ${pageCount} pages. Trim lines in the CMS Resume Templates section to return to two pages.`
    );
  }

  for (let index = 0; index < pageCount; index += 1) {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    page.drawRectangle({
      x: SIDEBAR.x,
      y: PAGE_HEIGHT - SIDEBAR.top - SIDEBAR.height,
      width: SIDEBAR.width,
      height: SIDEBAR.height,
      color: hex(getPalette(resume).sidebar)
    });
    const links = [];
    drawColumn(doc, page, fonts, leftPages[index] || [], LEFT, links, icons);
    drawColumn(doc, page, fonts, rightPages[index] || [], RIGHT, links, icons);
    addLinkRefs(doc, page, links);
  }

  doc.setTitle(
    variant === "print" ? `${resume.header.name} — Resume (Print)` : `${resume.header.name} — Resume`
  );
  doc.setAuthor(resume.header.name);
  doc.setSubject(`${resume.header.title} — ${resume.header.location}`);
  doc.setProducer("Ravi Roshan Portfolio build");

  const bytes = await doc.save();
  return { bytes, pageCount };
  };

  const digital = await renderVariant("digital");
  const print = await renderVariant("print");
  const selected = resume.header.showLinkUrls === true ? print : digital;
  await writeFile(path.join(distDir, "resume-digital.pdf"), digital.bytes);
  await writeFile(path.join(distDir, "resume-print.pdf"), print.bytes);
  await writeFile(path.join(distDir, "resume.pdf"), selected.bytes);
  return {
    fileName,
    templateName: resume.templateName || fileName,
    pageCount: selected.pageCount,
    bytes: selected.bytes.length
  };
};
