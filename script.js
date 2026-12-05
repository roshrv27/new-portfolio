(function () {
  "use strict";

  var root = document.documentElement;
  var header = document.querySelector("[data-header]");
  var themeToggle = document.querySelector("[data-theme-toggle]");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var progressBar = document.querySelector("[data-scroll-progress]");
  var navToggle = document.querySelector("[data-nav-toggle]");
  var navMenu = document.querySelector("[data-nav-menu]");
  var navScrim = document.querySelector("[data-nav-scrim]");
  var desktopQuery = window.matchMedia("(min-width: 901px)");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var menuOpen = false;

  /* ---------- Theme ---------- */
  function syncThemeUI() {
    var isDark = root.getAttribute("data-theme") === "dark";
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
      themeToggle.setAttribute("title", isDark ? "Switch to light theme" : "Switch to dark theme");
    }
    if (themeMeta) {
      themeMeta.setAttribute("content", isDark ? "#171018" : "#fdf7ef");
    }
  }

  syncThemeUI();

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("portfolio-theme", next);
      } catch (error) {}
      syncThemeUI();
    });
  }

  /* ---------- Mobile navigation ---------- */
  function setMenu(open, shouldFocus) {
    var next = Boolean(open && !desktopQuery.matches);
    menuOpen = next;
    if (navMenu) navMenu.classList.toggle("is-open", next);
    if (header) header.classList.toggle("menu-open", next);
    document.body.classList.toggle("menu-locked", next);
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", String(next));
      navToggle.setAttribute("aria-label", next ? "Close menu" : "Open menu");
    }
    if (navScrim) navScrim.hidden = !next;

    if (next && shouldFocus && navMenu) {
      var firstLink = navMenu.querySelector("a");
      if (firstLink) firstLink.focus();
    }
  }

  if (navToggle && navMenu) {
    navToggle.addEventListener("click", function () {
      setMenu(!menuOpen, !menuOpen);
    });

    navMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (menuOpen) {
          setMenu(false, false);
          if (navToggle) navToggle.focus({ preventScroll: true });
        }
      });
    });
  }

  if (navScrim) {
    navScrim.addEventListener("click", function () {
      setMenu(false, false);
      if (navToggle) navToggle.focus({ preventScroll: true });
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && menuOpen) {
      setMenu(false, false);
      if (navToggle) navToggle.focus({ preventScroll: true });
    }
  });

  function handleDesktopChange() {
    if (desktopQuery.matches && menuOpen) setMenu(false, false);
  }

  if (typeof desktopQuery.addEventListener === "function") {
    desktopQuery.addEventListener("change", handleDesktopChange);
  } else if (typeof desktopQuery.addListener === "function") {
    desktopQuery.addListener(handleDesktopChange);
  }

  /* ---------- Scroll state, progress & active nav ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-link"));
  var navSections = navLinks
    .map(function (link) {
      var href = link.getAttribute("href");
      return { link: link, section: href ? document.querySelector(href) : null };
    })
    .filter(function (item) {
      return item.section;
    });

  function getHeaderHeight() {
    return header ? header.getBoundingClientRect().height : 0;
  }

  function updateActiveNav() {
    var scrollY = window.scrollY || window.pageYOffset;
    var marker = scrollY + getHeaderHeight() + 110;
    var current = null;

    navSections.forEach(function (item) {
      var top = item.section.getBoundingClientRect().top + scrollY;
      if (top <= marker) current = item;
    });

    var bottomReached = window.innerHeight + scrollY >= document.documentElement.scrollHeight - 6;
    if (bottomReached && navSections.length) current = navSections[navSections.length - 1];

    navLinks.forEach(function (link) {
      var active = Boolean(current && current.link === link);
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  var scrollTicking = false;

  function updateScrollUI() {
    var scrollY = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("is-scrolled", scrollY > 8);

    if (progressBar) {
      var scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = scrollHeight > 0 ? Math.min(Math.max(scrollY / scrollHeight, 0), 1) : 0;
      progressBar.style.width = (ratio * 100).toFixed(2) + "%";
    }

    updateActiveNav();
    scrollTicking = false;
  }

  function requestScrollUI() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollUI);
    }
  }

  window.addEventListener("scroll", requestScrollUI, { passive: true });
  window.addEventListener("resize", requestScrollUI);
  updateScrollUI();

  /* ---------- Reveal on scroll ---------- */
  var revealElements = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));

  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    revealElements.forEach(function (element) {
      revealObserver.observe(element);
    });
  } else {
    revealElements.forEach(function (element) {
      element.classList.add("is-visible");
    });
  }

  /* ---------- Local clock (IST) ---------- */
  var clock = document.querySelector("[data-clock]");
  if (clock) {
    var formatter;
    try {
      formatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    } catch (error) {
      formatter = null;
    }

    var tickClock = function () {
      if (formatter) {
        clock.textContent = formatter.format(new Date());
      } else {
        clock.textContent = new Date().toLocaleTimeString();
      }
    };

    tickClock();
    window.setInterval(tickClock, 30000);
  }

  /* ---------- Project filters ---------- */
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll(".filter"));
  var projectCards = Array.prototype.slice.call(document.querySelectorAll(".project"));
  var projectGrid = document.querySelector("[data-project-grid]");
  var filterStatus = document.querySelector("[data-filter-status]");

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var filter = button.getAttribute("data-filter") || "all";
      var shown = 0;

      filterButtons.forEach(function (item) {
        var active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });

      projectCards.forEach(function (card) {
        var matches = filter === "all" || card.getAttribute("data-category") === filter;
        card.classList.toggle("is-filtered-out", !matches);
        if (matches) shown += 1;
      });

      if (projectGrid) {
        projectGrid.classList.remove("is-filtering");
        void projectGrid.offsetWidth;
        projectGrid.classList.add("is-filtering");
      }

      if (filterStatus) {
        var label = button.textContent ? button.textContent.trim() : "projects";
        filterStatus.textContent = "Showing " + shown + " " + (shown === 1 ? "project" : "projects") + " in " + label + ".";
      }
    });
  });

  /* ---------- Project dialogs ---------- */
  var projectData = {
    sentinel: {
      kicker: "Automation · Framework",
      initial: "S",
      art: "linear-gradient(135deg, #2b1831 0%, #6b2f47 55%, #d95a3f 100%)",
      title: "Sentinel",
      tagline: "A hybrid smoke suite built for trust at speed.",
      description:
        "Sentinel is a maintainable smoke-testing layer built with Taiko and JavaScript. It grew from a proof of concept into a reusable safety net for teams that needed fast, dependable feedback before every release.",
      role: "Automation lead",
      context: "Enterprise QA teams",
      stack: "Taiko · JavaScript · Node.js · CI/CD",
      highlights: [
        "Designed a hybrid framework that balanced scripted flows with reusable utilities.",
        "Turned a smoke-test proof of concept into a repeatable pre-release safety check.",
        "Kept the suite readable so new team members could contribute without fear."
      ]
    },
    pulse: {
      kicker: "Automation · API",
      initial: "P",
      art: "linear-gradient(135deg, #f6c177 0%, #e5675c 55%, #9e3f5e 100%)",
      title: "Pulse",
      tagline: "API-first automation for a fast-moving automotive program.",
      description:
        "Pulse is a Python and FastAPI test-service layer for a US automotive platform. It gave a four-person automation team a faster, more stable way to validate APIs and keep a complex release cycle moving.",
      role: "Automation lead · 4 engineers",
      context: "US automotive program",
      stack: "Python · FastAPI · REST APIs · Jenkins",
      highlights: [
        "Built and maintained Python and FastAPI automation services for critical workflows.",
        "Defined framework standards that improved scalability and maintainability.",
        "Partnered across functions so releases arrived with fewer surprises."
      ]
    },
    ledger: {
      kicker: "Leadership · Banking",
      initial: "L",
      art: "linear-gradient(135deg, #f2a13c 0%, #d95a3f 50%, #5e2a4c 100%)",
      title: "Ledger",
      tagline: "Quality strategy and a six-person squad behind a banking platform.",
      description:
        "Ledger is the story of leading quality for a banking and finance program: defining strategy, shaping frameworks and building a six-person automation team that could own delivery with confidence.",
      role: "Automation lead · 6 engineers",
      context: "SEI · banking & finance",
      stack: "Python · FastAPI · CI/CD · Git",
      highlights: [
        "Led a cross-functional automation team across a complex financial platform.",
        "Owned test planning, risk identification and mitigation for the program.",
        "Hired, mentored and upskilled engineers to strengthen the QA competency."
      ]
    },
    compass: {
      kicker: "AI · Exploration",
      initial: "C",
      art: "linear-gradient(135deg, #1b1224 0%, #5d2c56 55%, #f2a13c 100%)",
      title: "Compass",
      tagline: "Exploring how AI can make quality engineering sharper.",
      description:
        "Compass is an ongoing learning lab. I'm studying the Claude Certified Architect Foundations and Professional curriculum while experimenting with practical ways AI can support requirement analysis, test design and everyday QA workflows.",
      role: "Explorer & builder",
      context: "Personal learning track",
      stack: "Claude · LLM workflows · Prompt design",
      highlights: [
        "Studying the Claude Certified Architect Foundations & Professional curriculum — in progress.",
        "Experimenting with LLM-assisted test design and requirement analysis.",
        "Building small prototypes to understand where AI genuinely helps quality work."
      ]
    }
  };

  var dialog = document.querySelector("[data-project-dialog]");

  if (dialog) {
    var dialogKicker = dialog.querySelector("[data-dialog-kicker]");
    var dialogTitle = dialog.querySelector("[data-dialog-title]");
    var dialogTagline = dialog.querySelector("[data-dialog-tagline]");
    var dialogDescription = dialog.querySelector("[data-dialog-description]");
    var dialogRole = dialog.querySelector("[data-dialog-role]");
    var dialogContext = dialog.querySelector("[data-dialog-context]");
    var dialogStack = dialog.querySelector("[data-dialog-stack]");
    var dialogHighlights = dialog.querySelector("[data-dialog-highlights]");
    var dialogInitial = dialog.querySelector("[data-dialog-initial]");
    var dialogArt = dialog.querySelector("[data-dialog-art]");
    var lastTrigger = null;

    var openProject = function (key, trigger) {
      var data = projectData[key];
      if (!data) return;

      lastTrigger = trigger || null;
      if (dialogKicker) dialogKicker.textContent = data.kicker;
      if (dialogTitle) dialogTitle.textContent = data.title;
      if (dialogTagline) dialogTagline.textContent = data.tagline;
      if (dialogDescription) dialogDescription.textContent = data.description;
      if (dialogRole) dialogRole.textContent = data.role;
      if (dialogContext) dialogContext.textContent = data.context;
      if (dialogStack) dialogStack.textContent = data.stack;
      if (dialogInitial) dialogInitial.textContent = data.initial;
      if (dialogArt) dialogArt.style.setProperty("--dialog-art", data.art);
      if (dialogHighlights) {
        dialogHighlights.innerHTML = "";
        data.highlights.forEach(function (highlight) {
          var li = document.createElement("li");
          li.textContent = highlight;
          dialogHighlights.appendChild(li);
        });
      }

      document.body.classList.add("dialog-open");

      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    };

    document.querySelectorAll("[data-project-open]").forEach(function (button) {
      button.addEventListener("click", function () {
        openProject(button.getAttribute("data-project-open"), button);
      });
    });

    dialog.querySelectorAll("[data-dialog-close]").forEach(function (button) {
      button.addEventListener("click", function () {
        dialog.close();
      });
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });

    var dialogContact = dialog.querySelector("[data-dialog-contact]");
    if (dialogContact) {
      dialogContact.addEventListener("click", function () {
        dialog.close();
      });
    }

    dialog.addEventListener("close", function () {
      document.body.classList.remove("dialog-open");
      if (lastTrigger) lastTrigger.focus({ preventScroll: true });
    });
  }

  /* ---------- Contact form ---------- */
  var contactForm = document.querySelector("[data-contact-form]");
  var formStatus = document.querySelector("[data-form-status]");

  if (contactForm) {
    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      var formData = new FormData(contactForm);
      var name = String(formData.get("name") || "").trim();
      var email = String(formData.get("email") || "").trim();
      var message = String(formData.get("message") || "").trim();
      var subject = "Project note from " + name + " — portfolio";
      var body = "Hi Ravi,\n\n" + message + "\n\n— " + name + "\n" + email;
      var mailto =
        "mailto:roshan.rv27@gmail.com?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);

      if (formStatus) {
        formStatus.textContent =
          "Opening your email app… If nothing happens, email roshan.rv27@gmail.com directly.";
      }

      window.location.href = mailto;
    });
  }

  /* ---------- Footer year ---------- */
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
})();
