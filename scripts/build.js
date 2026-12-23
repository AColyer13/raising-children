#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const WIKI = path.join(ROOT, "research", "wiki");
const SITE_SRC = path.join(ROOT, "site");
const OUT = path.join(ROOT, "_site");

const ALLOWLIST = new Set([
  ".nojekyll",
  "index.html",
  "styles.css",
  "app.js",
  "data.js",
  "favicon.svg",
]);

const FORBIDDEN_NAMES = [
  "findings.tsv",
  "findings-log.md",
  "log.md",
  "program.md",
  "prepare.py",
  "train.py",
  "results.tsv",
  "AGENTS.md",
  "CLAUDE.md",
  "research-brief.md",
];

const REQUIRED_PERSON_FIELDS = [
  "Lifespan",
  "Birth year",
  "Field",
  "Known for",
];

function fail(message) {
  console.error("BUILD ERROR: " + message);
  process.exitCode = 1;
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function rmDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function listMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => path.join(dir, name));
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function titleCase(word) {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function displayNameFromSlug(slug) {
  return slug
    .split("-")
    .map((part) => titleCase(part))
    .join(" ");
}

function parseYear(value) {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  if (/^living$/i.test(text) || /^unknown$/i.test(text)) return null;
  const match = text.match(/-?\d+/);
  return match ? Number(match[0]) : null;
}

function parseMeta(lines) {
  const meta = {};
  let i = 0;
  if (lines[0] && lines[0].startsWith("# ")) i = 1;
  while (i < lines.length && lines[i].trim() === "") i += 1;
  while (i < lines.length) {
    const line = lines[i];
    const match = line.match(/^- ([^:]+):\s*(.*)$/);
    if (!match) break;
    meta[match[1].trim()] = match[2].trim();
    i += 1;
  }
  return { meta, bodyStart: i };
}

function extractWikiLinks(text) {
  const links = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let match;
  while ((match = re.exec(text))) links.push(match[1].trim());
  return links;
}

function stripMarkdown(text) {
  return String(text)
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^#+\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inlineMarkdown(text, ctx) {
  const codes = [];
  let out = String(text).replace(/`([^`]+)`/g, (_, code) => {
    const token = "%%CODE" + codes.length + "%%";
    codes.push("<code>" + escapeHtml(code) + "</code>");
    return token;
  });

  out = escapeHtml(out);

  out = out.replace(/\[\[([^\]]+)\]\]/g, (_, slug) => {
    const clean = slug.trim();
    ctx.links.add(clean);
    const href = ctx.hrefFor(clean);
    const label = ctx.labelFor(clean);
    return '<a href="' + href + '">' + escapeHtml(label) + "</a>";
  });

  out = out.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (_, label, url) => {
    return (
      '<a href="' +
      escapeHtml(url) +
      '" rel="noopener noreferrer">' +
      label +
      "</a>"
    );
  });

  out = out.replace(/(^|[\s(])((https?:\/\/)[^\s<]+)/g, (_, pre, url) => {
    const clean = url.replace(/[),.;]+$/, "");
    const trail = url.slice(clean.length);
    return (
      pre +
      '<a href="' +
      clean +
      '" rel="noopener noreferrer">' +
      clean +
      "</a>" +
      trail
    );
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  codes.forEach((html, i) => {
    out = out.replace("%%CODE" + i + "%%", html);
  });
  return out;
}

function isTableDivider(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|")) row = row.slice(0, -1);
  return row.split("|").map((cell) => cell.trim());
}

function mdToHtml(markdown, ctx) {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let i = 0;

  function flushParagraph(buf) {
    if (!buf.length) return;
    html.push("<p>" + inlineMarkdown(buf.join(" "), ctx) + "</p>");
    buf.length = 0;
  }

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      html.push(
        "<h" +
          level +
          ">" +
          inlineMarkdown(heading[2], ctx) +
          "</h" +
          level +
          ">"
      );
      i += 1;
      continue;
    }

    if (line.trim().startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      html.push('<div class="table-wrap"><table><thead><tr>');
      headers.forEach((cell) => {
        html.push("<th>" + inlineMarkdown(cell, ctx) + "</th>");
      });
      html.push("</tr></thead><tbody>");
      rows.forEach((row) => {
        html.push("<tr>");
        row.forEach((cell) => {
          html.push("<td>" + inlineMarkdown(cell, ctx) + "</td>");
        });
        html.push("</tr>");
      });
      html.push("</tbody></table></div>");
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      html.push("<ul>");
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        html.push(
          "<li>" + inlineMarkdown(lines[i].replace(/^\s*[-*]\s+/, ""), ctx) + "</li>"
        );
        i += 1;
      }
      html.push("</ul>");
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      html.push(
        "<blockquote><p>" + inlineMarkdown(quote.join(" "), ctx) + "</p></blockquote>"
      );
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !(lines[i].trim().startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    flushParagraph(para);
  }

  return html.join("\n");
}

function parseClaims(body) {
  const claims = [];
  const parts = body.split(/^### Claim /m);
  if (parts.length < 2) return claims;
  for (let i = 1; i < parts.length; i += 1) {
    const block = parts[i];
    const idMatch = block.match(/^(\d+)/);
    const status = (block.match(/^- Status:\s*(.+)$/m) || [])[1] || "";
    const locator = (block.match(/^- Locator:\s*(.+)$/m) || [])[1] || "";
    const source = (block.match(/^- Source:\s*(.+)$/m) || [])[1] || "";
    const claimMatch = block.match(/- Claim:\s*\n+>\s*([\s\S]*?)(?:\n+- Note:|\n+### |\n+## |$)/);
    const noteMatch = block.match(/- Note:\s*\n+>\s*([\s\S]*?)(?:\n+### |\n+## |$)/);
    claims.push({
      id: idMatch ? idMatch[1] : String(i),
      status: status.replace(/`/g, "").trim(),
      locator: locator.replace(/`/g, "").trim(),
      source: source.replace(/`/g, "").trim(),
      claim: claimMatch ? claimMatch[1].replace(/^>\s?/gm, "").trim() : "",
      note: noteMatch ? noteMatch[1].replace(/^>\s?/gm, "").trim() : "",
    });
  }
  return claims;
}

function unique(values) {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function stripProfileSections(body) {
  return String(body)
    .replace(/\n## Key claims[\s\S]*?(?=\n## Related\b|$)/, "\n")
    .replace(/\n## Related\b[\s\S]*$/, "\n")
    .trim();
}

function badgeLabel(status) {
  const text = String(status || "");
  if (/living/i.test(text)) return "Living figure";
  if (/opinion|counsel|teaching/i.test(text) && /research|evidence/i.test(text)) {
    return "Evidence and opinion";
  }
  if (/contest/i.test(text)) return "Contested";
  if (/opinion|counsel|teaching|essay/i.test(text)) return "Opinion or counsel";
  if (/research|evidence|empirical|study|review/i.test(text)) return "Research";
  if (/primary/i.test(text)) return "Primary source";
  return "Guide entry";
}

function firstProse(body) {
  const chunks = body
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const fallback = [];
  for (const chunk of chunks) {
    if (chunk.startsWith("#")) continue;
    if (chunk.startsWith("- ")) continue;
    if (chunk.startsWith(">")) continue;
    const plain = stripMarkdown(chunk);
    if (plain.length <= 40) continue;
    fallback.push(plain);
    break;
  }
  const chosen = fallback[0] || stripMarkdown(body);
  return chosen.length > 280 ? chosen.slice(0, 277).replace(/\s+\S*$/, "") + "…" : chosen;
}

function statusTone(status) {
  const text = String(status || "");
  if (/opinion|counsel|teaching/i.test(text) && /research|evidence/i.test(text)) return "mixed";
  if (/opinion|counsel|teaching|essay/i.test(text)) return "legacy";
  if (/contest/i.test(text)) return "contested";
  if (/research|evidence|empirical|study|review|primary/i.test(text)) return "keep";
  return "plain";
}

function walkFiles(dir, acc) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function yearsLabel(meta, birthYear, deathYear) {
  if (meta.Lifespan) return meta.Lifespan;
  if (birthYear != null && deathYear != null) return birthYear + "–" + deathYear;
  if (birthYear != null) return String(birthYear) + "–";
  return "Dates uncertain";
}

function build() {
  const errors = [];
  const pages = {};

  const sources = [
    { dir: path.join(WIKI, "entities"), folder: "entities" },
    { dir: path.join(WIKI, "concepts"), folder: "concepts" },
    { dir: path.join(WIKI, "sources"), folder: "sources" },
    { dir: path.join(WIKI, "syntheses"), folder: "syntheses" },
  ];

  const indexPath = path.join(WIKI, "index.md");
  if (fs.existsSync(indexPath)) {
    sources.push({ dir: null, folder: "index", file: indexPath, slug: "index" });
  }

  const files = [];
  for (const source of sources) {
    if (source.file) {
      files.push(source);
    } else {
      for (const file of listMarkdown(source.dir)) {
        files.push({
          file,
          folder: source.folder,
          slug: path.basename(file, ".md"),
        });
      }
    }
  }

  if (!files.length) {
    errors.push("No wiki markdown files were found.");
  }

  const slugSet = new Set(files.map((item) => item.slug));

  function hrefFor(slug) {
    if (pages[slug] && pages[slug].isPerson) return "#/person/" + slug;
    return "#/page/" + slug;
  }

  function labelFor(slug) {
    if (pages[slug]) return pages[slug].name;
    if (slugSet.has(slug)) return displayNameFromSlug(slug);
    return slug;
  }

  for (const item of files) {
    const raw = read(item.file);
    const lines = raw.replace(/\r\n/g, "\n").split("\n");
    const title = (lines[0] || "").replace(/^#\s+/, "").trim();
    const parsed = parseMeta(lines);
    const body = lines.slice(parsed.bodyStart).join("\n").trim();
    const kind = parsed.meta.Kind || (item.folder === "index" ? "index" : item.folder.replace(/s$/, ""));
    const isPerson = item.folder === "entities";
    const name = parsed.meta["Display name"] || title || displayNameFromSlug(item.slug);

    pages[item.slug] = {
      slug: item.slug,
      folder: item.folder,
      kind,
      title,
      name,
      isPerson,
      evidenceStatus: parsed.meta["Evidence status"] || "",
      badgeLabel: badgeLabel(parsed.meta["Evidence status"] || ""),
      statusTone: statusTone(parsed.meta["Evidence status"] || ""),
      rawMeta: parsed.meta,
      body,
      claims: parseClaims(body),
      wikiLinks: extractWikiLinks(raw),
      summary: firstProse(body),
    };
  }

  const ctx = {
    links: new Set(),
    hrefFor,
    labelFor,
  };

  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    const htmlBody = page.isPerson ? stripProfileSections(page.body) : page.body;
    page.html = mdToHtml(htmlBody, ctx);
    page.summaryHtml = inlineMarkdown(page.summary, ctx);
    page.claims = page.claims.map((claim) => ({
      ...claim,
      claimHtml: inlineMarkdown(claim.claim, ctx),
      noteHtml: inlineMarkdown(claim.note, ctx),
      locatorHtml: inlineMarkdown(claim.locator, ctx),
      sourceHtml: inlineMarkdown(claim.source, ctx),
    }));
    page.searchText = stripMarkdown(
      [
        page.name,
        page.title,
        page.summary,
        page.body,
        page.evidenceStatus,
        page.rawMeta.Field,
        page.rawMeta.Region,
        page.rawMeta["Known for"],
        page.rawMeta.Lifespan,
      ].join(" ")
    ).toLowerCase();
  }

  const people = [];

  for (const slug of Object.keys(pages).sort()) {
    const page = pages[slug];
    if (page.folder !== "entities") continue;
    const meta = page.rawMeta;
    const birthYear = parseYear(meta["Birth year"]);
    const deathYear = parseYear(meta["Death year"]);
    const sortYear = birthYear != null ? birthYear : deathYear != null ? deathYear : 9999;
    const record = {
      slug,
      name: page.name,
      title: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      badgeLabel: page.badgeLabel,
      statusTone: page.statusTone,
      lifespan: yearsLabel(meta, birthYear, deathYear),
      birthYear,
      deathYear,
      sortYear,
      field: meta.Field || "",
      region: meta.Region || "",
      knownFor: meta["Known for"] || "",
      relatedPeople: unique(page.wikiLinks.filter((link) => pages[link] && pages[link].isPerson)),
      relatedSyntheses: unique(page.wikiLinks.filter((link) => pages[link] && pages[link].folder === "syntheses")),
      relatedSources: unique(page.wikiLinks.filter((link) => pages[link] && pages[link].folder === "sources")),
      relatedConcepts: unique(page.wikiLinks.filter((link) => pages[link] && pages[link].folder === "concepts")),
    };
    page.profile = record;
    people.push(record);
  }

  people.sort((a, b) => a.sortYear - b.sortYear || a.name.localeCompare(b.name));

  const concepts = Object.values(pages)
    .filter((page) => page.folder === "concepts")
    .map((page) => ({
      slug: page.slug,
      name: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      statusTone: page.statusTone,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const syntheses = Object.values(pages)
    .filter((page) => page.folder === "syntheses")
    .map((page) => ({
      slug: page.slug,
      name: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      statusTone: page.statusTone,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sourcePages = Object.values(pages)
    .filter((page) => page.folder === "sources")
    .map((page) => ({
      slug: page.slug,
      name: page.title,
      summary: page.summary,
      evidenceStatus: page.evidenceStatus,
      statusTone: page.statusTone,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const publicPages = {};
  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    publicPages[slug] = {
      slug: page.slug,
      folder: page.folder,
      kind: page.kind,
      title: page.title,
      name: page.name,
      isPerson: page.isPerson,
      evidenceStatus: page.evidenceStatus,
      badgeLabel: page.badgeLabel,
      statusTone: page.statusTone,
      summary: page.summary,
      summaryHtml: page.summaryHtml,
      html: page.html,
      claims: page.claims,
      wikiLinks: page.wikiLinks,
      searchText: page.searchText,
      profile: page.profile || null,
    };
  }

  const fields = [];
  const seenFields = new Set();
  for (const person of people) {
    if (person.field && !seenFields.has(person.field)) {
      seenFields.add(person.field);
      fields.push(person.field);
    }
  }
  fields.sort((a, b) => a.localeCompare(b));

  const data = {
    site: {
      title: "Raising Children",
      subtitle: "Self-efficacy and self-esteem",
      liveUrl: "https://acolyer13.github.io/raising-children/",
    },
    stats: {
      people: people.length,
      concepts: concepts.length,
      syntheses: syntheses.length,
      sources: sourcePages.length,
      pages: Object.keys(publicPages).length,
      fields: fields.length,
    },
    people,
    fields,
    concepts,
    syntheses,
    sources: sourcePages,
    pages: publicPages,
  };

  if (!people.length) errors.push("Parsed people entries are empty.");
  if (people.length < 8) errors.push("Expected at least 8 people entries, found " + people.length + ".");
  if (!concepts.length) errors.push("Parsed concept entries are empty.");
  if (!syntheses.length) errors.push("Parsed synthesis entries are empty.");
  if (!sourcePages.length) errors.push("Parsed source entries are empty.");
  if (!pages["roy-masters"]) errors.push("Roy Masters must be covered as an expert.");
  if (!pages["self-efficacy"]) errors.push("The self-efficacy concept page is missing.");
  if (!pages["self-esteem"]) errors.push("The self-esteem concept page is missing.");
  if (!pages["start-here"]) errors.push("The start-here practice page is missing.");

  for (const slug of Object.keys(pages)) {
    const page = pages[slug];
    if (!page.title) errors.push("Entry " + slug + " has an empty title.");
    if (!page.html || !stripMarkdown(page.body)) {
      errors.push("Entry " + slug + " parsed to an empty body.");
    }
    if (page.isPerson) {
      if (!page.summary) errors.push("Person entry " + slug + " has an empty summary.");
      for (const field of REQUIRED_PERSON_FIELDS) {
        if (!page.rawMeta[field]) {
          errors.push("Person entry " + slug + " is missing required field: " + field);
        }
      }
    }
  }

  const unresolved = [];
  for (const slug of Object.keys(pages)) {
    for (const link of pages[slug].wikiLinks) {
      if (!slugSet.has(link)) {
        unresolved.push(slug + " -> [[" + link + "]]");
      }
    }
  }
  if (unresolved.length) {
    errors.push("Unresolved wiki links:\n  " + unresolved.slice(0, 40).join("\n  "));
  }

  for (const slug of ctx.links) {
    if (!slugSet.has(slug)) {
      errors.push("Rendered link target is missing: " + slug);
    }
  }

  rmDir(OUT);
  ensureDir(OUT);

  const requiredSrc = ["index.html", "styles.css", "app.js", "favicon.svg"];
  for (const name of requiredSrc) {
    const from = path.join(SITE_SRC, name);
    if (!fs.existsSync(from)) errors.push("Missing site source file: site/" + name);
    else fs.copyFileSync(from, path.join(OUT, name));
  }

  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
  const payload = JSON.stringify(data).replace(/</g, "\\u003c");
  fs.writeFileSync(path.join(OUT, "data.js"), "window.GUIDE_DATA = " + payload + ";\n");

  const indexHtml = fs.existsSync(path.join(OUT, "index.html"))
    ? read(path.join(OUT, "index.html"))
    : "";
  if (indexHtml) {
    if (!indexHtml.includes('href="./styles.css"')) {
      errors.push("index.html must load styles with a relative ./ path.");
    }
    if (!indexHtml.includes('src="./app.js"') || !indexHtml.includes('src="./data.js"')) {
      errors.push("index.html must load scripts with relative ./ paths.");
    }
    if (/(?:href|src)="\//.test(indexHtml)) {
      errors.push("index.html contains a root-absolute path.");
    }
  }

  if (!fs.existsSync(path.join(OUT, ".nojekyll"))) {
    errors.push("_site/.nojekyll is missing.");
  }

  const emitted = walkFiles(OUT, []);
  for (const file of emitted) {
    const rel = path.relative(OUT, file).split(path.sep).join("/");
    if (!ALLOWLIST.has(rel)) {
      errors.push("Disallowed file in _site/: " + rel);
    }
    const base = path.basename(file);
    if (FORBIDDEN_NAMES.includes(base)) {
      errors.push("Internal lab/log file leaked into _site/: " + rel);
    }
  }

  for (const name of ALLOWLIST) {
    if (!fs.existsSync(path.join(OUT, name))) {
      errors.push("Allowlisted file missing from _site/: " + name);
    }
  }

  if (fs.existsSync(path.join(OUT, "data.js"))) {
    const dataJs = read(path.join(OUT, "data.js"));
    if (!dataJs.startsWith("window.GUIDE_DATA = ")) {
      errors.push("data.js did not serialize.");
    }
    if (/"pages":\{\}/.test(dataJs)) {
      errors.push("data.js contains an empty pages object.");
    }
  }

  const leftover = [];
  for (const slug of Object.keys(publicPages)) {
    const html = publicPages[slug].html;
    if (/\[\[[^\]]+\]\]/.test(html)) leftover.push(slug + " still contains wiki brackets");
    if (/(^|\n)#{1,4}\s/.test(html)) leftover.push(slug + " still contains markdown headings");
  }
  if (leftover.length) {
    errors.push("Raw markdown leaked into HTML:\n  " + leftover.slice(0, 12).join("\n  "));
  }

  const hashHrefs = [];
  const htmlBlob = Object.values(publicPages)
    .map((page) => page.html)
    .join("\n");
  const hrefRe = /href="#\/(person|page)\/([^"]+)"/g;
  let hrefMatch;
  while ((hrefMatch = hrefRe.exec(htmlBlob))) {
    hashHrefs.push(hrefMatch[2]);
  }
  for (const slug of hashHrefs) {
    if (!slugSet.has(slug)) {
      errors.push("Broken internal hash link: " + slug);
    }
  }

  if (errors.length) {
    errors.forEach((message) => fail(message));
    console.error("Validation failed with " + errors.length + " error(s).");
    process.exit(1);
  }

  console.log(
    "Built _site/ with " +
      data.stats.pages +
      " pages, " +
      data.stats.people +
      " people, " +
      data.stats.syntheses +
      " practice pages."
  );
  console.log("Validation passed.");
}

build();
