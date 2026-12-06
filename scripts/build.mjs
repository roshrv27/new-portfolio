import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Mustache from "mustache";
import { imageSize } from "image-size";
import { buildResumePdf } from "./resume.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const CONTENT = path.join(ROOT, "content");
const SOURCE = path.join(ROOT, "src");
const FILTER_IDS = ["all", "cloud", "ai", "leadership"];

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entities[character];
  });

const inline = (value) =>
  escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");

Mustache.escape = escapeHtml;

const readJson = async (name) => {
  const file = path.join(CONTENT, name);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`Could not read content/${name}: ${error.message}`);
  }
};

const pad = (number) => String(number).padStart(2, "0");

const slugify = (value, fallback) => {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
};

const inspectImage = async (publicPath, label) => {
  if (!publicPath || /^https?:\/\//i.test(publicPath)) {
    throw new Error(`${label} must be a local image path.`);
  }

  const normalizedPath = publicPath.startsWith("/") ? publicPath : `/${publicPath}`;
  const file = path.join(ROOT, normalizedPath.replace(/^\/+/, ""));

  if (!file.startsWith(ROOT + path.sep)) {
    throw new Error(`${label} must stay inside the repository.`);
  }

  let dimensions;
  try {
    dimensions = imageSize(await readFile(file));
  } catch (error) {
    throw new Error(`${label} could not be read: ${error.message}`);
  }

  if (!dimensions.width || !dimensions.height) {
    throw new Error(`${label} has no readable image dimensions.`);
  }

  return {
    file,
    path: normalizedPath,
    width: dimensions.width,
    height: dimensions.height,
    type: dimensions.type
  };
};

const imageMimeTypes = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp"
};

const mimeTypeFor = (image, label) => {
  const type = imageMimeTypes[image.type];
  if (!type) {
    throw new Error(`${label} must be a JPEG, PNG, WebP, AVIF, GIF or SVG image.`);
  }
  return type;
};

const [site, home, about, capabilities, work, experience, contact] = await Promise.all([
  readJson("site.json"),
  readJson("home.json"),
  readJson("about.json"),
  readJson("capabilities.json"),
  readJson("work.json"),
  readJson("experience.json"),
  readJson("contact.json")
]);

if (!site.url.endsWith("/")) {
  throw new Error("content/site.json: url must end with a trailing slash.");
}

site.seo = { ...site.seo };

home.ledeHtml = inline(home.lede);

about.story = about.story.map((paragraph, index) => ({
  textHtml: inline(paragraph),
  isLead: index === 0
}));
about.quoteHtml = inline(about.quote);
about.operatingModel.steps = about.operatingModel.steps.map((step, index) => ({
  ...step,
  index: pad(index + 1)
}));

capabilities.items = capabilities.items.map((item, index) => ({
  ...item,
  index: pad(index + 1),
  delay: index % 2 === 1 ? 60 : 0
}));

const seenSlugs = new Set();
work.items = work.items.map((item, index) => {
  item.filters = Array.isArray(item.filters) ? item.filters : [];
  const invalidFilters = item.filters.filter(
    (filter) => !FILTER_IDS.includes(filter) || filter === "all"
  );
  if (invalidFilters.length > 0) {
    throw new Error(
      `content/work.json: "${item.title}" has unknown filters: ${invalidFilters.join(", ")}`
    );
  }

  const slug = slugify(item.title, `work-${index + 1}`);
  if (seenSlugs.has(slug)) {
    throw new Error(`content/work.json: duplicate work title or slug "${slug}".`);
  }
  seenSlugs.add(slug);

  return {
    ...item,
    slug,
    index: pad(index + 1),
    caseNumber: pad(index + 1),
    revealDelay: index === 0 ? 0 : index * 60,
    filterTags: item.filters.join(" "),
    dialog: {
      ...item.dialog,
      situationHtml: inline(item.dialog.situation),
      changesHtml: item.dialog.changes.map(inline),
      outcomeHtml: inline(item.dialog.outcome)
    }
  };
});

const filterCount = (name) =>
  work.items.filter((item) => name === "all" || item.filters.includes(name)).length;

work.filters = FILTER_IDS.map((id) => {
  const active = id === "all";
  return {
    id,
    label: work.filterLabels[id],
    count: pad(filterCount(id)),
    active,
    pressed: String(active)
  };
});
work.totalLabel = `${work.items.length} ${work.items.length === 1 ? "engagement" : "engagements"}`;

experience.roles = experience.roles.map((role) => ({
  ...role,
  current: Boolean(role.current),
  highlightsHtml: role.highlights.map(inline),
  hasSkills: Array.isArray(role.skills) && role.skills.length > 0,
  skillsAriaLabel: role.current ? "Current role skills" : "Role skills"
}));
experience.resumeHref = "/resume.pdf";

contact.meta = contact.meta.map((item) => ({
  ...item,
  url: item.url || "",
  linkLabel: item.linkLabel || item.value
}));

const portrait = await inspectImage(home.portrait.image, "Portrait image");
const social = await inspectImage(site.seo.ogImage, "Social image");

home.portrait.image = portrait.path;
home.portrait.width = portrait.width;
home.portrait.height = portrait.height;

site.seo.ogImage = social.path;
site.seo.ogImageUrl = new URL(social.path, site.url).href;
site.seo.ogImageWidth = social.width;
site.seo.ogImageHeight = social.height;
site.seo.ogImageType = mimeTypeFor(social, "Social image");

if (social.width / social.height < 1.8 || social.width / social.height > 2) {
  console.warn(
    `Warning: the social image is ${social.width}×${social.height}; 1200×630 is recommended.`
  );
}

const view = {
  site,
  seo: site.seo,
  home,
  about,
  capabilities,
  work,
  experience,
  contact,
  year: new Date().getFullYear()
};

const template = await readFile(path.join(SOURCE, "index.html"), "utf8");
const partialDirectory = path.join(SOURCE, "partials");
const partialFiles = await readdir(partialDirectory);
const partials = Object.fromEntries(
  await Promise.all(
    partialFiles
      .filter((file) => file.endsWith(".mustache"))
      .map(async (file) => [
        path.basename(file, ".mustache"),
        await readFile(path.join(partialDirectory, file), "utf8")
      ])
  )
);

const html = Mustache.render(template, view, partials);

if (/\{\{[^}]+\}\}/.test(html)) {
  throw new Error("Build output still contains unresolved template tags.");
}

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const staticFiles = [
  "404.html",
  "styles.css",
  "script.js",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml",
  "_headers"
];

await Promise.all([
  writeFile(path.join(DIST, "index.html"), html),
  ...staticFiles.map((file) => cp(path.join(ROOT, file), path.join(DIST, file))),
  cp(path.join(ROOT, "admin"), path.join(DIST, "admin"), { recursive: true }),
  cp(path.join(ROOT, "media"), path.join(DIST, "media"), { recursive: true })
]);

const legacyAliases = [];
if (["jpg", "jpeg"].includes(portrait.type)) {
  legacyAliases.push(cp(portrait.file, path.join(DIST, "portrait.jpg")));
}
if (["jpg", "jpeg"].includes(social.type)) {
  legacyAliases.push(cp(social.file, path.join(DIST, "og-image.jpg")));
}
await Promise.all(legacyAliases);

const resume = await buildResumePdf({ root: ROOT, contentDir: CONTENT, distDir: DIST });

console.log(
  `Built dist/ with ${work.items.length} work items, ${experience.roles.length} roles and ${capabilities.items.length} capabilities. ` +
    `Résumé: ${resume.templateName} (${resume.pageCount} page${resume.pageCount === 1 ? "" : "s"}).`
);
