(function () {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const header = document.querySelector("[data-header]");
  const progress = document.querySelector("[data-scroll-progress]");
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const menuToggle = document.querySelector("[data-menu-toggle]");
  const primaryNav = document.getElementById("primary-nav");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Theme ---------------------------------------------------------------- */

  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("portfolio-v2-theme", theme);
    } catch (error) {
      /* Storage can be unavailable in private contexts. */
    }
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#080a0d" : "#f2f0e7");
    }
    if (themeToggle) {
      themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
      );
    }
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
    setTheme(root.getAttribute("data-theme") === "light" ? "light" : "dark");
  }

  /* Header, scroll progress, and active section --------------------------- */

  const navLinks = Array.from(document.querySelectorAll(".primary-nav a"));
  const navSections = navLinks
    .map(function (link) {
      const target = link.getAttribute("href");
      return target && target.startsWith("#") ? document.querySelector(target) : null;
    })
    .filter(Boolean);

  let frame = 0;

  function updateScrollUI() {
    frame = 0;
    const y = window.scrollY;
    if (header) header.classList.toggle("is-scrolled", y > 18);

    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(y / max, 1) : 0;
      progress.style.width = (ratio * 100).toFixed(2) + "%";
    }

    const marker = y + window.innerHeight * 0.34;
    let activeId = "";
    navSections.forEach(function (section) {
      if (section.offsetTop <= marker) activeId = section.id;
    });

    navLinks.forEach(function (link) {
      if (link.getAttribute("href") === "#" + activeId) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function requestScrollUpdate() {
    if (!frame) frame = window.requestAnimationFrame(updateScrollUI);
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);
  updateScrollUI();

  /* Mobile navigation ---------------------------------------------------- */

  const mobileQuery = window.matchMedia("(max-width: 980px)");
  let navReturnFocus = null;

  function navIsOpen() {
    return body.classList.contains("nav-open");
  }

  function syncNavInert() {
    if (!primaryNav) return;
    if (mobileQuery.matches && !navIsOpen()) {
      primaryNav.setAttribute("inert", "");
    } else {
      primaryNav.removeAttribute("inert");
    }
  }

  function openNav() {
    if (!menuToggle || !primaryNav) return;
    navReturnFocus = document.activeElement;
    body.classList.add("nav-open");
    primaryNav.removeAttribute("inert");
    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Close menu");
    const firstLink = primaryNav.querySelector("a");
    if (firstLink) {
      window.setTimeout(function () {
        firstLink.focus({ preventScroll: true });
      }, 250);
    }
  }

  function closeNav(restoreFocus) {
    if (!menuToggle || !primaryNav) return;
    body.classList.remove("nav-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
    syncNavInert();
    if (restoreFocus && navReturnFocus instanceof HTMLElement) {
      navReturnFocus.focus({ preventScroll: true });
    }
    navReturnFocus = null;
  }

  if (menuToggle) {
    menuToggle.addEventListener("click", function () {
      if (navIsOpen()) closeNav(true);
      else openNav();
    });
  }

  navLinks.forEach(function (link) {
    link.addEventListener("click", function (event) {
      if (!navIsOpen()) return;

      const href = link.getAttribute("href");
      const target = href && href.startsWith("#") ? document.querySelector(href) : null;
      closeNav(false);

      if (!target) return;
      event.preventDefault();
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState(null, "", href);
      }
      target.scrollIntoView({
        behavior: reduceMotion.matches ? "auto" : "smooth",
        block: "start"
      });
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && navIsOpen()) closeNav(true);
  });

  function handleMobileChange() {
    if (!mobileQuery.matches && navIsOpen()) closeNav(false);
    syncNavInert();
  }

  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", handleMobileChange);
  } else if (typeof mobileQuery.addListener === "function") {
    mobileQuery.addListener(handleMobileChange);
  }

  syncNavInert();

  /* Reveal on scroll ----------------------------------------------------- */

  const revealItems = document.querySelectorAll("[data-reveal]");

  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (item) {
      item.classList.add("is-visible");
    });
  } else {
    const revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  }

  /* Work filters --------------------------------------------------------- */

  const filters = Array.from(document.querySelectorAll("[data-filter]"));
  const workItems = Array.from(document.querySelectorAll("[data-work-list] [data-tags]"));
  const workCount = document.querySelector("[data-work-count]");
  const filterStatus = document.querySelector("[data-filter-status]");
  const workEmpty = document.querySelector("[data-work-empty]");
  const filterReset = document.querySelector("[data-filter-reset]");

  function itemMatchesFilter(item, name) {
    if (name === "all") return true;
    const tags = (item.getAttribute("data-tags") || "").split(/\s+/);
    return tags.indexOf(name) !== -1;
  }

  function countMatches(name) {
    return workItems.reduce(function (total, item) {
      return total + (itemMatchesFilter(item, name) ? 1 : 0);
    }, 0);
  }

  function syncFilterCounts() {
    filters.forEach(function (button) {
      const count = button.querySelector("[data-filter-count]");
      if (!count) return;
      const name = button.getAttribute("data-filter") || "all";
      count.textContent = String(countMatches(name)).padStart(2, "0");
    });
  }

  function applyFilter(name) {
    let visible = 0;

    workItems.forEach(function (item) {
      const show = itemMatchesFilter(item, name);
      item.hidden = !show;
      if (show) visible += 1;
    });

    filters.forEach(function (button) {
      const active = button.getAttribute("data-filter") === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (workCount) {
      workCount.textContent = visible + (visible === 1 ? " engagement" : " engagements");
    }

    if (workEmpty) {
      workEmpty.hidden = visible !== 0;
    }

    if (filterStatus) {
      filterStatus.textContent =
        visible + (visible === 1 ? " engagement" : " engagements") + " shown.";
    }
  }

  filters.forEach(function (button) {
    button.addEventListener("click", function () {
      applyFilter(button.getAttribute("data-filter") || "all");
    });
  });

  if (filterReset) {
    filterReset.addEventListener("click", function () {
      applyFilter("all");
      const allButton = filters.find(function (button) {
        return button.getAttribute("data-filter") === "all";
      });
      if (allButton) allButton.focus();
    });
  }

  syncFilterCounts();
  applyFilter("all");

  /* Case study dialogs --------------------------------------------------- */

  const dialogTriggers = document.querySelectorAll("[data-dialog-open]");
  const dialogs = Array.from(document.querySelectorAll("dialog.case-dialog"));

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  dialogTriggers.forEach(function (trigger) {
    trigger.addEventListener("click", function () {
      const id = trigger.getAttribute("data-dialog-open");
      const dialog = id ? document.getElementById(id) : null;
      if (dialog && typeof dialog.showModal === "function") {
        dialog.showModal();
        body.classList.add("dialog-open");
      }
    });
  });

  dialogs.forEach(function (dialog) {
    dialog.querySelectorAll("[data-dialog-close]").forEach(function (button) {
      button.addEventListener("click", function () {
        closeDialog(dialog);
      });
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog(dialog);
    });

    dialog.addEventListener("close", function () {
      if (!document.querySelector("dialog.case-dialog[open]")) {
        body.classList.remove("dialog-open");
      }
    });
  });

  /* Contact form --------------------------------------------------------- */

  const contactForm = document.querySelector("[data-contact-form]");
  const formStatus = document.querySelector("[data-form-status]");

  if (contactForm) {
    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!contactForm.reportValidity()) return;

      const data = new FormData(contactForm);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const message = String(data.get("message") || "").trim();
      const recipient = contactForm.getAttribute("data-contact-email") || "roshan.rv27@gmail.com";
      const prefix = contactForm.getAttribute("data-contact-subject") || "";
      const subject = prefix ? prefix + " — " + name : name;
      const bodyText =
        "Hi Ravi,\n\n" + message + "\n\nFrom: " + name + " <" + email + ">";
      const href =
        "mailto:" +
        recipient +
        "?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(bodyText);

      if (formStatus) {
        formStatus.textContent =
          contactForm.getAttribute("data-form-message") ||
          "Opening your email app with the brief ready to send…";
      }

      window.location.href = href;
    });
  }

  /* Footer year ---------------------------------------------------------- */

  document.querySelectorAll("[data-year]").forEach(function (node) {
    node.textContent = String(new Date().getFullYear());
  });
})();
