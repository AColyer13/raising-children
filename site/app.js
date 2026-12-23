(function () {
  "use strict";

  var data = window.GUIDE_DATA;
  var main = document.getElementById("main");
  var searchInput = document.getElementById("search-input");
  var searchPanel = document.getElementById("search-panel");
  var header = document.querySelector(".site-header");
  var navToggle = document.querySelector(".nav-toggle");

  var state = {
    query: "",
    field: "all",
  };

  function clip(text, limit) {
    var value = String(text || "");
    if (value.length <= limit) return value;
    return value.slice(0, limit - 1).replace(/\s+\S*$/, "") + "…";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pageBySlug(slug) {
    return data.pages[slug] || null;
  }

  function personBySlug(slug) {
    for (var i = 0; i < data.people.length; i += 1) {
      if (data.people[i].slug === slug) return data.people[i];
    }
    return null;
  }

  function parseHash() {
    var raw = (location.hash || "#/").replace(/^#/, "");
    if (!raw || raw === "/" || raw === "main") return { name: "home" };
    var parts = raw.replace(/^\//, "").split("/");
    return { name: parts[0] || "home", slug: parts[1] ? decodeURIComponent(parts[1]) : "" };
  }

  function setNav(name) {
    var links = document.querySelectorAll(".site-nav a");
    for (var i = 0; i < links.length; i += 1) {
      var current = links[i].getAttribute("data-nav") === name;
      if (current) links[i].setAttribute("aria-current", "page");
      else links[i].removeAttribute("aria-current");
    }
  }

  function badge(tone, label) {
    return '<span class="badge ' + escapeHtml(tone || "plain") + '">' + escapeHtml(label) + "</span>";
  }

  function statusBadge(page) {
    return badge(page.statusTone, page.badgeLabel || page.evidenceStatus || "Guide entry");
  }

  function filteredPeople() {
    return data.people.filter(function (person) {
      if (state.field !== "all" && person.field !== state.field) return false;
      if (state.query) {
        var hay = (
          person.name +
          " " +
          person.title +
          " " +
          person.summary +
          " " +
          person.lifespan +
          " " +
          person.field +
          " " +
          person.region +
          " " +
          person.knownFor
        ).toLowerCase();
        if (hay.indexOf(state.query) === -1) return false;
      }
      return true;
    });
  }

  function stat(value, label) {
    return '<div class="stat"><b>' + escapeHtml(String(value)) + "</b><span>" + escapeHtml(label) + "</span></div>";
  }

  function renderHome() {
    setNav("home");
    var start = pageBySlug("start-here");
    var efficacy = pageBySlug("self-efficacy");
    var esteem = pageBySlug("self-esteem");
    var masters = personBySlug("roy-masters");

    main.innerHTML =
      '<section class="hero">' +
      "<div>" +
      '<p class="kicker">A guide for parents</p>' +
      "<h1>Raising children with high self-efficacy and high self-esteem</h1>" +
      '<p class="lede">Self-efficacy is the belief that one can do what a task requires. Self-esteem is a judgment of one’s worth. This reader moves from those ideas and the people who taught them to practical guidance, and it marks where research ends and opinion begins.</p>' +
      "</div>" +
      '<div class="stat-grid">' +
      stat(data.stats.people, "Experts") +
      stat(data.stats.concepts, "Ideas") +
      stat(data.stats.syntheses, "Practice pages") +
      stat(data.stats.sources, "Source notes") +
      "</div>" +
      "</section>" +
      '<p class="note">This is guidance for parents, not a clinical diagnosis. If a child is in danger, or if worry, mood, or behavior has become severe, seek qualified professional help.</p>' +
      '<div class="path-grid">' +
      pathCard("#/page/start-here", "Start here", start ? start.summary : "How to use this guide.") +
      pathCard("#/page/self-efficacy", "Self-efficacy", efficacy ? efficacy.summary : "Belief in one’s capability.") +
      pathCard("#/page/self-esteem", "Self-esteem", esteem ? esteem.summary : "A sense of worth.") +
      "</div>" +
      "<h2 class=\"section-title\">A path through the guide</h2>" +
      '<div class="card-list">' +
      card("#/page/how-they-differ", "How efficacy and esteem differ") +
      card("#/page/what-raising-both-involves", "What raising both actually involves") +
      card("#/page/what-actually-works", "What the evidence supports") +
      card("#/person/roy-masters", masters ? "Roy Masters on attention and self-command" : "Roy Masters") +
      card("#/page/everyday-practice", "Everyday practice") +
      card("#/page/when-to-seek-help", "When to seek help") +
      "</div>";
  }

  function pathCard(href, title, summary) {
    return (
      '<a class="path-card" href="' +
      href +
      '"><h2>' +
      escapeHtml(title) +
      "</h2><p>" +
      escapeHtml(clip(summary, 180)) +
      "</p></a>"
    );
  }

  function card(href, title) {
    var slug = href.split("/").pop();
    var page = pageBySlug(slug);
    return (
      '<a class="card" href="' +
      href +
      '"><h2>' +
      escapeHtml(title) +
      "</h2><p>" +
      escapeHtml(page ? page.summary : "") +
      "</p></a>"
    );
  }

  function relatedList(slugs, emptyLabel) {
    if (!slugs || !slugs.length) return "<p>" + escapeHtml(emptyLabel) + "</p>";
    return (
      "<ul>" +
      slugs
        .map(function (slug) {
          var page = pageBySlug(slug);
          var href = page && page.isPerson ? "#/person/" + slug : "#/page/" + slug;
          var label = page ? page.name : slug;
          return '<li><a href="' + href + '">' + escapeHtml(label) + "</a></li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function renderClaims(claims) {
    if (!claims || !claims.length) return "";
    return (
      "<h2>Key claims</h2>" +
      '<p class="note">Each claim names the kind of evidence behind it. Opinion and counsel are not treated as experimental findings.</p>' +
      claims
        .map(function (claim) {
          return (
            '<article class="claim">' +
            "<h3>Claim " +
            escapeHtml(claim.id) +
            (claim.status ? " · " + escapeHtml(claim.status) : "") +
            "</h3>" +
            "<p>" +
            claim.claimHtml +
            "</p>" +
            (claim.locator ? "<p><strong>Locator.</strong> " + claim.locatorHtml + "</p>" : "") +
            (claim.sourceHtml
              ? "<p><strong>Source.</strong> " + claim.sourceHtml + "</p>"
              : claim.source
                ? "<p><strong>Source.</strong> " + escapeHtml(claim.source) + "</p>"
                : "") +
            (claim.note ? "<p><strong>Note.</strong> " + claim.noteHtml + "</p>" : "") +
            "</article>"
          );
        })
        .join("")
    );
  }

  function neighborPeople(slug) {
    var index = -1;
    for (var i = 0; i < data.people.length; i += 1) {
      if (data.people[i].slug === slug) index = i;
    }
    return {
      prev: index > 0 ? data.people[index - 1] : null,
      next: index >= 0 && index < data.people.length - 1 ? data.people[index + 1] : null,
    };
  }

  function renderPerson(slug) {
    var page = pageBySlug(slug);
    var person = personBySlug(slug);
    if (!page || !person) {
      renderMissing(slug);
      return;
    }
    setNav("people");
    var neighbors = neighborPeople(slug);
    document.title = person.name + " · Raising Children";
    main.innerHTML =
      '<article class="profile">' +
      '<aside class="facts">' +
      "<h2>Key facts</h2>" +
      "<dl>" +
      "<dt>Name</dt><dd>" +
      escapeHtml(person.name) +
      "</dd>" +
      "<dt>Lifespan</dt><dd>" +
      escapeHtml(person.lifespan) +
      "</dd>" +
      "<dt>Field</dt><dd>" +
      escapeHtml(person.field) +
      "</dd>" +
      "<dt>Known for</dt><dd>" +
      escapeHtml(person.knownFor) +
      "</dd>" +
      "<dt>Evidence</dt><dd>" +
      statusBadge(page) +
      "</dd>" +
      "</dl>" +
      "<h2>Related people</h2>" +
      relatedList(person.relatedPeople, "No related person is linked from this page.") +
      "<h2>Ideas</h2>" +
      relatedList(person.relatedConcepts, "No idea page is linked from this page.") +
      "<h2>Practice</h2>" +
      relatedList(person.relatedSyntheses, "No practice page is linked from this page.") +
      "<h2>Sources</h2>" +
      relatedList(person.relatedSources, "No source page is linked from this page.") +
      "</aside>" +
      '<div class="reader">' +
      '<p class="kicker">Expert profile</p>' +
      "<h1>" +
      escapeHtml(person.name) +
      "</h1>" +
      '<p class="meta-line">' +
      escapeHtml(person.lifespan) +
      " · " +
      escapeHtml(person.field) +
      "</p>" +
      '<div class="prose">' +
      page.html +
      "</div>" +
      renderClaims(page.claims) +
      '<div class="pager">' +
      (neighbors.prev
        ? '<a href="#/person/' + neighbors.prev.slug + '">← ' + escapeHtml(neighbors.prev.name) + "</a>"
        : "<span></span>") +
      (neighbors.next
        ? '<a href="#/person/' + neighbors.next.slug + '">' + escapeHtml(neighbors.next.name) + " →</a>"
        : "<span></span>") +
      "</div>" +
      "</div>" +
      "</article>";
  }

  function renderWikiPage(slug) {
    var page = pageBySlug(slug);
    if (!page) {
      renderMissing(slug);
      return;
    }
    if (page.isPerson) {
      location.hash = "#/person/" + slug;
      return;
    }
    var navName =
      page.folder === "concepts"
        ? "ideas"
        : page.folder === "syntheses"
          ? "practice"
          : page.folder === "sources"
            ? "sources"
            : "about";
    setNav(navName);
    document.title = page.name + " · Raising Children";
    main.innerHTML =
      '<article class="reader">' +
      '<p class="kicker">' +
      escapeHtml(page.kind) +
      "</p>" +
      "<h1>" +
      escapeHtml(page.title || page.name) +
      "</h1>" +
      "<p>" +
      statusBadge(page) +
      "</p>" +
      renderClaims(page.claims) +
      '<div class="prose">' +
      page.html +
      "</div>" +
      "</article>";
  }

  function renderPeople() {
    setNav("people");
    var people = filteredPeople();
    var fieldOptions = ['<option value="all">All fields</option>']
      .concat(
        data.fields.map(function (field) {
          return (
            '<option value="' +
            escapeHtml(field) +
            '"' +
            (state.field === field ? " selected" : "") +
            ">" +
            escapeHtml(field) +
            "</option>"
          );
        })
      )
      .join("");

    document.title = "People · Raising Children";
    main.innerHTML =
      '<p class="kicker">Experts and researchers</p>' +
      '<h1 class="page-title">People</h1>' +
      '<p class="lede">Psychologists, parenting researchers, and counselors whose work bears on efficacy, esteem, discipline, and resilience. Roy Masters is included as a distinctive and contested voice.</p>' +
      '<div class="toolbar" id="filters">' +
      '<select id="field-filter" aria-label="Filter by field">' +
      fieldOptions +
      "</select>" +
      "</div>" +
      '<p class="kicker">' +
      people.length +
      " entries</p>" +
      '<div class="people-list">' +
      (people.length
        ? people.map(renderPersonItem).join("")
        : '<p class="empty">No expert matches these filters.</p>') +
      "</div>";

    var field = document.getElementById("field-filter");
    if (field) {
      field.addEventListener("change", function () {
        state.field = field.value;
        renderPeople();
      });
    }
  }

  function renderPersonItem(person) {
    return (
      '<a class="person-item" href="#/person/' +
      encodeURIComponent(person.slug) +
      '">' +
      '<div class="year-col">' +
      escapeHtml(person.lifespan) +
      "</div>" +
      "<div><h2>" +
      escapeHtml(person.name) +
      "</h2><p>" +
      escapeHtml(clip(person.summary, 210)) +
      '</p><span class="field-line">' +
      escapeHtml(person.field) +
      "</span></div>" +
      "<div>" +
      badge("tradition", person.field) +
      statusBadge(person) +
      "</div>" +
      "</a>"
    );
  }

  function renderCollection(kind) {
    var map = {
      ideas: {
        nav: "ideas",
        title: "Ideas",
        lede: "The concepts a parent needs before choosing a practice: efficacy, esteem, praise, autonomy, discipline, and resilience.",
        items: data.concepts,
      },
      practice: {
        nav: "practice",
        title: "Practice",
        lede: "Pages that turn the ideas and the people into guidance a parent can use, with evidence marked apart from opinion.",
        items: data.syntheses,
      },
      sources: {
        nav: "sources",
        title: "Sources",
        lede: "Papers, books, public reports, and Roy Masters’s own writings cited by this guide.",
        items: data.sources,
      },
    };
    var view = map[kind];
    setNav(view.nav);
    document.title = view.title + " · Raising Children";
    main.innerHTML =
      '<p class="kicker">Wiki section</p>' +
      '<h1 class="page-title">' +
      escapeHtml(view.title) +
      "</h1>" +
      '<p class="lede">' +
      escapeHtml(view.lede) +
      "</p>" +
      '<div class="card-list">' +
      view.items
        .map(function (item) {
          return (
            '<a class="card" href="#/page/' +
            item.slug +
            '"><h2>' +
            escapeHtml(item.name) +
            "</h2><p>" +
            escapeHtml(item.summary) +
            "</p></a>"
          );
        })
        .join("") +
      "</div>";
  }

  function renderAbout() {
    setNav("about");
    document.title = "About · Raising Children";
    main.innerHTML =
      '<article class="reader about-card">' +
      '<p class="kicker">About this reader</p>' +
      "<h1>How to read the guide</h1>" +
      "<p>This static site is generated from the research wiki in the repository. It is written for parents who want children with high self-efficacy and high self-esteem. It is guidance, not a clinical manual.</p>" +
      "<h2>Coverage</h2>" +
      "<p>The wiki currently holds " +
      data.stats.people +
      " expert profiles, " +
      data.stats.concepts +
      " idea pages, " +
      data.stats.syntheses +
      " practice pages, and " +
      data.stats.sources +
      " source notes. Roy Masters is covered from his own published counsel, with his distinctive and contested claims marked as such.</p>" +
      "<h2>Deep links</h2>" +
      "<p>Each profile has a hash route such as <code>#/person/roy-masters</code>, which GitHub Pages can serve without rewrite rules.</p>" +
      '<p><a href="#/page/index">Open the wiki index</a> · <a href="#/practice">Browse the practice pages</a></p>' +
      "</article>";
  }

  function renderMissing(slug) {
    setNav("home");
    document.title = "Not found · Raising Children";
    main.innerHTML =
      '<article class="reader"><h1>Page not found</h1><p>No wiki entry matches <code>' +
      escapeHtml(slug || "") +
      '</code>.</p><p><a href="#/">Return to the start</a></p></article>';
  }

  function renderSearchResults(query) {
    var q = query.trim().toLowerCase();
    if (!q) {
      searchPanel.hidden = true;
      searchPanel.innerHTML = "";
      return;
    }
    var hits = [];
    Object.keys(data.pages).forEach(function (slug) {
      var page = data.pages[slug];
      if (page.searchText.indexOf(q) !== -1 || page.name.toLowerCase().indexOf(q) !== -1) {
        hits.push(page);
      }
    });
    hits.sort(function (a, b) {
      var aName = a.name.toLowerCase();
      var bName = b.name.toLowerCase();
      var aPersonName = a.isPerson && aName.indexOf(q) !== -1;
      var bPersonName = b.isPerson && bName.indexOf(q) !== -1;
      if (aPersonName !== bPersonName) return aPersonName ? -1 : 1;
      var aExact = aName === q || aName.indexOf(q) === 0;
      var bExact = bName === q || bName.indexOf(q) === 0;
      if (aExact !== bExact) return aExact ? -1 : 1;
      var aInName = aName.indexOf(q) !== -1;
      var bInName = bName.indexOf(q) !== -1;
      if (aInName !== bInName) return aInName ? -1 : 1;
      if (a.isPerson !== b.isPerson) return a.isPerson ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    hits = hits.slice(0, 12);
    searchPanel.hidden = false;
    searchPanel.innerHTML =
      '<div class="panel-card">' +
      (hits.length
        ? hits
            .map(function (page) {
              var href = page.isPerson ? "#/person/" + page.slug : "#/page/" + page.slug;
              return (
                '<a class="search-hit" href="' +
                href +
                '"><strong>' +
                escapeHtml(page.name) +
                "</strong><span>" +
                escapeHtml(page.summary || page.title) +
                "</span></a>"
              );
            })
            .join("")
        : '<p class="empty">No wiki page matches that search.</p>') +
      "</div>";
  }

  function render() {
    var route = parseHash();
    header.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    searchPanel.hidden = true;
    if (route.name === "home") {
      document.title = "Raising Children";
      renderHome();
    } else if (route.name === "person") {
      renderPerson(route.slug);
    } else if (route.name === "page") {
      renderWikiPage(route.slug);
    } else if (route.name === "people") {
      renderPeople();
    } else if (route.name === "ideas" || route.name === "practice" || route.name === "sources") {
      renderCollection(route.name);
    } else if (route.name === "about") {
      renderAbout();
    } else {
      renderMissing(route.name);
    }
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  if (!data || !data.pages) {
    main.innerHTML = "<p>The site data failed to load.</p>";
    return;
  }

  document.getElementById("skip-link").addEventListener("click", function (event) {
    event.preventDefault();
    main.focus();
  });

  navToggle.addEventListener("click", function () {
    var open = header.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  document.getElementById("search-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var first = searchPanel.querySelector(".search-hit");
    if (first) {
      location.hash = first.getAttribute("href").replace(/^#/, "");
      searchPanel.hidden = true;
    }
  });

  searchInput.addEventListener("input", function () {
    state.query = searchInput.value.trim().toLowerCase();
    renderSearchResults(searchInput.value);
    if (parseHash().name === "people") renderPeople();
  });

  searchPanel.addEventListener("click", function () {
    searchPanel.hidden = true;
  });

  window.addEventListener("hashchange", render);
  render();
})();
