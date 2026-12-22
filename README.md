# Raising Children

A zero-dependency static reader on how to raise children toward high self-efficacy and high self-esteem. The site is generated from the wiki in `research/wiki/`: idea pages, expert profiles, practice essays, and source notes. Research findings and opinion are marked apart. Roy Masters is covered from his own published counsel, including where his approach is distinctive or contested.

Live site: [https://acolyer13.github.io/raising-children/](https://acolyer13.github.io/raising-children/)

## Local build

```bash
node scripts/build.js
```

That command parses the wiki markdown, writes an allowlisted `_site/` directory, and fails if entries are empty, required profile fields are missing, or internal wiki links are broken.

Open `_site/index.html` through any static file server. Hash routes such as `#/person/roy-masters` work on GitHub Pages without extra rewrite rules.

GitHub Pages for this repository should publish from the `gh-pages` branch, which the Pages workflow updates after a successful build on `main`. Pull requests run the same build without deploying. A new repository may not have Pages enabled yet; the pull-request build does not try to create a Pages site.

## What the reader includes

- A start page that moves from the two ideas to practice
- Profiles of researchers and counselors, including Albert Bandura and Roy Masters
- Practice pages on mastery, praise, limits, ages, and when to seek help
- Instant client-side search across ideas, people, and sources
- Deep links of the form `https://acolyer13.github.io/raising-children/#/person/roy-masters`

This is guidance for parents, not clinical diagnosis.
