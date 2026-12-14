(() => {
  const palettePath = "/assets/data/color-palette.json";
  const mobileViewport = window.matchMedia("(max-width: 575px)");

  const initializePublicationFigures = () => {
    const pictures = [...document.querySelectorAll(".publications .abbr figure picture")];
    if (!pictures.length) return;

    const updateLinks = () => {
      pictures.forEach((picture) => {
        if (!mobileViewport.matches) {
          picture.closest(".publication-figure-link")?.replaceWith(picture);
          return;
        }

        const figureImage = picture.querySelector("img");
        if (!figureImage || picture.closest("a")) return;
        const link = document.createElement("a");
        const title = picture.closest(".row")?.querySelector(".title")?.textContent.trim();
        link.className = "publication-figure-link";
        link.href = figureImage.src;
        link.target = "_blank";
        link.rel = "noopener";
        link.title = "Open full-size figure";
        link.setAttribute("aria-label", `Open full-size figure${title ? `: ${title}` : ""}`);
        picture.before(link);
        link.append(picture);
      });
    };

    updateLinks();
    mobileViewport.addEventListener("change", updateLinks);
  };

  const initializeSearch = () => {
    const moduleUrl = document.querySelector("script[data-search-module]")?.dataset.searchModule;
    const button = document.querySelector("#search-toggle");
    const search = document.querySelector("ninja-keys");
    if (!moduleUrl || !button || !search) return;

    // Once upgraded, al_search handles both the button and the keyboard shortcut.
    const preload = () => {
      const hints = document.getElementById("search-preloads");
      if (hints) document.head.append(hints.content);
      return import(moduleUrl);
    };
    const warmUp = () => preload().catch(() => {});
    const open = async () => {
      if (search.open || button.hasAttribute("aria-busy")) return;
      button.setAttribute("aria-busy", "true");
      try {
        await preload();
        await search.updateComplete;
        window.openSearchModal();
      } catch {
        button.title = "Search could not load. Reload the page to try again.";
      } finally {
        button.removeAttribute("aria-busy");
      }
    };
    button.addEventListener("pointerenter", warmUp, { once: true });
    button.addEventListener("focus", warmUp, { once: true });
    button.addEventListener("click", open);
    document.addEventListener("keydown", (event) => {
      if (search.open || event.isComposing || event.altKey || event.shiftKey) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        open();
      }
    });
  };

  const initializeHeader = () => {
    const navbar = document.querySelector("#navbar");
    if (!navbar) return;

    const updateHeight = () => document.documentElement.style.setProperty("--site-header-height", `${navbar.getBoundingClientRect().height}px`);
    new ResizeObserver(updateHeight).observe(navbar);
    updateHeight();

    const navScroller = navbar.querySelector(".navbar-collapse-main");
    const navContainer = navbar.querySelector(".container");
    const createScrollButton = (direction, label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `mobile-nav-scroll-button mobile-nav-scroll-button--${direction}`;
      button.setAttribute("aria-label", label);
      button.hidden = true;
      button.addEventListener("click", () =>
        navScroller.scrollBy({
          left: (direction === "right" ? 1 : -1) * navScroller.clientWidth * 0.7,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        })
      );
      navContainer.append(button);
      return button;
    };
    const previousButton = createScrollButton("left", "Show previous tabs");
    const nextButton = createScrollButton("right", "Show next tabs");
    const updateScrollHints = () => {
      const canScroll = mobileViewport.matches && navScroller.scrollWidth > navScroller.clientWidth + 1;
      previousButton.hidden = !canScroll || navScroller.scrollLeft <= 4;
      nextButton.hidden = !canScroll || navScroller.scrollLeft >= navScroller.scrollWidth - navScroller.clientWidth - 4;
    };
    const revealActiveTab = () => {
      if (!mobileViewport.matches) {
        updateScrollHints();
        return;
      }
      const activeTab = navScroller.querySelector(".nav-item.active > .nav-link");
      if (activeTab) {
        const scrollerBounds = navScroller.getBoundingClientRect();
        const activeBounds = activeTab.getBoundingClientRect();
        if (activeBounds.left < scrollerBounds.left + 24 || activeBounds.right > scrollerBounds.right - 24) {
          navScroller.scrollLeft += activeBounds.left - scrollerBounds.left - (navScroller.clientWidth - activeBounds.width) / 2;
        }
      }
      updateScrollHints();
    };
    navScroller.addEventListener("scroll", updateScrollHints, { passive: true });
    window.addEventListener("resize", updateScrollHints, { passive: true });
    mobileViewport.addEventListener("change", revealActiveTab);
    window.requestAnimationFrame(revealActiveTab);
    document.fonts?.ready.then(revealActiveTab);
  };

  const isValidAccent = (accent) => accent && typeof accent.name === "string" && /^#[0-9a-f]{6}$/i.test(accent.hex);

  const applyAccent = (accent) => {
    [document.documentElement, document.body].forEach((element) => {
      element.style.setProperty("--global-hover-color", accent.hex);
      element.style.setProperty("--global-theme-color", accent.hex);
    });
    document.documentElement.classList.add("random-accent-active");
  };

  const initializeRandomAccent = () => {
    const button = document.querySelector("#random-color-toggle");
    if (!button) return;

    const updateButtonLabel = (accent) => {
      const label = `Accent color: ${accent.name} (${accent.hex}). Choose another random accent color`;
      button.title = label;
      button.setAttribute("aria-label", label);
      button.style.setProperty("--selected-accent", accent.hex);
    };

    let currentAccent = null;

    const paletteRequest = window
      .fetch(palettePath)
      .then((response) => {
        if (!response.ok) throw new Error(`Palette request failed: ${response.status}`);
        return response.json();
      })
      .then((palette) => palette.filter(isValidAccent));

    button.addEventListener("click", async () => {
      try {
        const palette = await paletteRequest;
        if (!palette.length) return;

        const currentHex = currentAccent?.hex;
        const choices = palette.length > 1 ? palette.filter(({ hex }) => hex.toLowerCase() !== currentHex?.toLowerCase()) : palette;
        const accent = choices[Math.floor(Math.random() * choices.length)];
        applyAccent(accent);
        currentAccent = accent;
        updateButtonLabel(accent);
        button.classList.remove("is-spinning");
        window.requestAnimationFrame(() => button.classList.add("is-spinning"));
      } catch {
        button.title = "Accent colors are temporarily unavailable";
      }
    });

    button.addEventListener("animationend", () => button.classList.remove("is-spinning"));
  };

  const initializeSidebarHighlight = (toc, sections) => {
    if (!toc) return;

    if (mobileViewport.matches && !toc.querySelector(".is-active-link")) {
      const firstLink = toc.querySelector(".toc-link");
      firstLink?.classList.add("is-active-link");
      firstLink?.parentElement.classList.add("is-active-li");
    }

    const linksByHash = new Map([...toc.querySelectorAll(".toc-link")].map((link) => [new URL(link.href).hash, link]));
    const entries = sections.map(({ hash, target }) => ({ target, link: linksByHash.get(hash) })).filter((entry) => entry.link);
    if (!entries.length) return;

    let activeEntry = entries.find((entry) => entry.link.classList.contains("is-active-link")) || entries[0];
    const activate = (entry) => {
      if (entry === activeEntry) return;

      activeEntry.link.classList.remove("is-active-link");
      activeEntry.link.parentElement.classList.remove("is-active-li");
      entry.link.classList.add("is-active-link");
      entry.link.parentElement.classList.add("is-active-li");
      activeEntry = entry;
    };

    let selectedEntry = null;
    entries.forEach((entry) => {
      entry.link.addEventListener("click", () => {
        selectedEntry = entry;
        activate(entry);
      });
    });
    const resumeScrollTracking = () => (selectedEntry = null);
    window.addEventListener("wheel", resumeScrollTracking, { passive: true });
    window.addEventListener("touchstart", resumeScrollTracking, { passive: true });
    window.addEventListener("pointerdown", resumeScrollTracking, { passive: true });
    window.addEventListener("keydown", resumeScrollTracking);

    const hashEntry = entries.find((entry) => new URL(entry.link.href).hash === window.location.hash);
    if (hashEntry) activate(hashEntry);

    window.addEventListener(
      "scroll",
      () => {
        if (selectedEntry) {
          activate(selectedEntry);
          return;
        }

        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1) {
          activate(entries.at(-1));
          return;
        }

        const headerHeight = mobileViewport.matches ? document.querySelector("#navbar").getBoundingClientRect().height : 96;
        const nextEntry = entries.reduce(
          (current, entry) => (entry.target.getBoundingClientRect().top <= headerHeight + 24 ? entry : current),
          entries[0]
        );
        activate(nextEntry);
      },
      { passive: true }
    );
  };

  const initializePublications = () => {
    if (!document.querySelector(".publications-content-marker")) return;

    const toc = document.querySelector("#toc-sidebar");
    const years = [...document.querySelectorAll(".publications h2.bibliography")];
    if (!toc || !years.length) return;

    years.forEach((year) => {
      const link = toc.querySelector(`a[href="#${year.id}"]`);
      if (!link) return;

      link.addEventListener("click", (event) => {
        event.preventDefault();
        window.history.replaceState(null, "", window.location.pathname + window.location.search + link.hash);
        year.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    initializeSidebarHighlight(
      toc,
      years.map((year) => ({ hash: `#${year.id}`, target: year }))
    );
  };

  const initializeSectionNavigation = (markerSelector, headingSelector, resolveTarget) => {
    if (!document.querySelector(markerSelector)) return;

    const toc = document.querySelector("#toc-sidebar");
    if (!toc) return;

    const sections = [...document.querySelectorAll(headingSelector)]
      .map((heading) => ({ hash: `#${heading.id}`, target: resolveTarget(heading) }))
      .filter(({ target }) => target);
    const sectionTargets = Object.fromEntries(sections.map(({ hash, target }) => [hash, target]));

    toc.querySelectorAll("a").forEach((link) => {
      const target = sectionTargets[new URL(link.href).hash];
      if (!target) return;

      link.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          window.history.replaceState(null, "", window.location.pathname + window.location.search + link.hash);
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        },
        true
      );
    });
    initializeSidebarHighlight(toc, sections);
  };

  const prepareDemoVideo = (video) => {
    if (video.dataset.poster) {
      video.poster = video.dataset.poster;
      delete video.dataset.poster;
    }
    video.preload = "metadata";
  };

  const initializeDemoLoading = () => {
    const videos = document.querySelectorAll(".misc-demo-local-video");
    if (!videos.length) return;
    if (!("IntersectionObserver" in window)) {
      videos.forEach(prepareDemoVideo);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          prepareDemoVideo(entry.target);
        }
      },
      { rootMargin: "240px 0px" }
    );
    videos.forEach((video) => observer.observe(video));
  };

  const initializeLocalDemoPlayers = () => {
    document.querySelectorAll(".misc-demo-local-player").forEach((player) => {
      const video = player.querySelector("video");
      const playButton = player.querySelector(".misc-demo-local-play");
      if (!video || !playButton) return;

      playButton.addEventListener("click", () => {
        prepareDemoVideo(video);
        video.play();
      });
      video.addEventListener("play", () => player.classList.add("is-playing"));
      video.addEventListener("pause", () => player.classList.remove("is-playing"));
      video.addEventListener("ended", () => player.classList.remove("is-playing"));
    });
  };

  const initialize = () => {
    initializePublicationFigures();
    initializeRandomAccent();
    initializeSearch();
    initializeHeader();
    initializePublications();
    initializeSectionNavigation(".experience-content-marker", "article .cv > h2[id]", (heading) => heading.nextElementSibling);
    initializeSectionNavigation(".miscellaneous-content-marker", "article h2[id]", (heading) =>
      heading.nextElementSibling?.querySelector(".misc-project-card, .misc-demo-card")
    );
    initializeDemoLoading();
    initializeLocalDemoPlayers();
  };

  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
