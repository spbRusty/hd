/* ============================================================
   Дизайн Человека · архив realfaq.org
   Навигация, тема, каталог, поиск, лайтбокс
   ============================================================ */

(function () {
  "use strict";

  var SITE = "/hd/";
  var root = document.documentElement;

  /* ---------------------------------------------------------- theme */

  var themeToggle = document.querySelector("[data-theme-toggle]");

  function storedTheme() {
    try {
      return localStorage.getItem("hd-theme");
    } catch (error) {
      return null;
    }
  }

  function setTheme(theme, persist) {
    root.setAttribute("data-theme", theme);
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"
      );
    }
    if (persist) {
      try {
        localStorage.setItem("hd-theme", theme);
      } catch (error) {
        /* localStorage может быть недоступен */
      }
    }
  }

  setTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light", false);

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next, true);
    });
  }

  if (!storedTheme() && window.matchMedia) {
    var media = window.matchMedia("(prefers-color-scheme: dark)");
    var onScheme = function (event) {
      if (!storedTheme()) {
        setTheme(event.matches ? "dark" : "light", false);
      }
    };
    if (media.addEventListener) {
      media.addEventListener("change", onScheme);
    } else if (media.addListener) {
      media.addListener(onScheme);
    }
  }

  /* ---------------------------------------------------------- mobile nav */

  var navToggle = document.querySelector("[data-nav-toggle]");

  function closeNav() {
    document.body.classList.remove("nav-open");
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", "false");
    }
  }

  if (navToggle) {
    navToggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll("#site-nav a").forEach(function (link) {
    link.addEventListener("click", closeNav);
  });

  /* ---------------------------------------------------------- search */

  var overlay = document.getElementById("search-overlay");
  var searchInput = document.getElementById("search-input");
  var searchResults = document.getElementById("search-results");
  var searchStatus = document.getElementById("search-status");
  var searchModule = null;
  var searchLoading = null;
  var searchToken = 0;
  var searchTimer = null;
  var lastFocus = null;
  var searchOpen = false;

  function isMac() {
    return /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
  }

  document.querySelectorAll(".search-open__kbd").forEach(function (kbd) {
    kbd.textContent = isMac() ? "⌘K" : "Ctrl K";
  });

  function searchHint() {
    if (!searchResults) {
      return;
    }
    searchResults.innerHTML =
      '<div class="search-hint">' +
      '<p class="search-hint__title">Полнотекстовый поиск</p>' +
      "<p>Введите слово или фразу. Поиск идёт по всем сообщениям архива, " +
      "включая цитаты, списки и подписи к изображениям.</p>" +
      '<p class="search-hint__keys"><kbd>' +
      (isMac() ? "⌘" : "Ctrl") +
      "</kbd> <kbd>K</kbd> — открыть · <kbd>Esc</kbd> — закрыть</p>" +
      "</div>";
  }

  function firstValue(value) {
    return Array.isArray(value) ? value[0] : value || "";
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadSearch() {
    if (searchModule) {
      return Promise.resolve(searchModule);
    }
    if (searchLoading) {
      return searchLoading;
    }

    searchLoading = import(SITE + "pagefind/pagefind.js")
      .then(function (module) {
        searchModule = module;
        if (module.options) {
          return module.options({ baseUrl: SITE }).then(function () {
            return module;
          });
        }
        return module;
      })
      .catch(function (error) {
        searchLoading = null;
        throw error;
      });

    return searchLoading;
  }

  function setSearchStatus(text) {
    if (searchStatus) {
      searchStatus.textContent = text || "";
    }
  }

  function renderSearch(items, query) {
    if (!searchResults) {
      return;
    }

    if (!items.length) {
      searchResults.innerHTML =
        '<div class="search-empty">По запросу «' +
        escapeHtml(query) +
        "» ничего не нашлось. Попробуйте более короткое слово или проверьте написание.</div>";
      return;
    }

    var html = "";
    items.forEach(function (item) {
      var meta = item.meta || {};
      var title = firstValue(meta.title) || "Тема архива";
      var category = firstValue(meta.category);
      var url = item.url || "#";
      var excerpt = item.excerpt || "";
      var partMatch = url.match(/\/p(\d+)\.html/);

      html +=
        '<a class="search-result" href="' +
        escapeHtml(url) +
        '">' +
        (category
          ? '<span class="search-result__cat">' + escapeHtml(category) + "</span>"
          : "") +
        '<span class="search-result__title">' +
        escapeHtml(title) +
        "</span>" +
        '<span class="search-result__excerpt">' +
        excerpt +
        "</span>" +
        '<span class="search-result__meta">' +
        (partMatch ? "часть " + escapeHtml(partMatch[1]) : "первая часть") +
        "</span>" +
        "</a>";
    });

    searchResults.innerHTML = html;
  }

  function runSearch(query) {
    if (!searchInput || !searchResults) {
      return;
    }

    var text = (query || "").trim();

    if (!text) {
      searchHint();
      setSearchStatus("");
      return;
    }

    var token = ++searchToken;
    setSearchStatus("Ищу…");

    loadSearch()
      .then(function (module) {
        return module.search(text);
      })
      .then(function (search) {
        if (token !== searchToken) {
          return;
        }

        var slice = (search.results || []).slice(0, 48);
        return Promise.all(
          slice.map(function (result) {
            return result.data();
          })
        ).then(function (items) {
          if (token !== searchToken) {
            return;
          }

          var seen = Object.create(null);
          var unique = [];

          items.forEach(function (item) {
            var match = (item.url || "").match(/\/thread\/(\d+)\//);
            var key = match ? match[1] : item.url;
            if (seen[key]) {
              return;
            }
            seen[key] = true;
            unique.push(item);
          });

          unique = unique.slice(0, 24);
          renderSearch(unique, text);
          setSearchStatus(
            unique.length
              ? "Найдено: " + unique.length + (search.results.length > 24 ? "+" : "")
              : "Ничего не найдено"
          );
        });
      })
      .catch(function () {
        if (token !== searchToken) {
          return;
        }
        if (searchResults) {
          searchResults.innerHTML =
            '<div class="search-empty">Поиск не загрузился. ' +
            "Возможно, индекс ещё не собран или страница открыта локально без сервера.</div>";
        }
        setSearchStatus("Ошибка поиска");
      });
  }

  function openSearch() {
    if (!overlay || searchOpen) {
      return;
    }

    searchOpen = true;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("search-open");

    if (searchInput) {
      window.setTimeout(function () {
        searchInput.focus();
        var value = (searchInput.value || "").trim();
        if (value) {
          runSearch(value);
        } else {
          searchHint();
        }
      }, 20);
    }
  }

  function closeSearch() {
    if (!overlay || !searchOpen) {
      return;
    }

    searchOpen = false;
    overlay.hidden = true;
    document.body.classList.remove("search-open");
    setSearchStatus("");

    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
    }
  }

  document.querySelectorAll("[data-search-open]").forEach(function (button) {
    button.addEventListener("click", openSearch);
  });

  document.querySelectorAll("[data-search-close]").forEach(function (element) {
    element.addEventListener("click", closeSearch);
  });

  if (searchInput) {
    searchInput.addEventListener("input", function () {
      window.clearTimeout(searchTimer);
      var value = searchInput.value;
      searchTimer = window.setTimeout(function () {
        runSearch(value);
      }, 160);
    });

    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && searchResults) {
        var first = searchResults.querySelector(".search-result");
        if (first) {
          event.preventDefault();
          first.click();
        }
      }
    });
  }

  if (searchResults) {
    searchResults.addEventListener("click", function (event) {
      if (event.target.closest("a.search-result")) {
        closeSearch();
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var typing =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
      return;
    }

    if (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      openSearch();
      return;
    }

    if (event.key === "Escape") {
      if (searchOpen) {
        closeSearch();
      }
      closeNav();
      closeLightbox();
    }

    if (event.key === "Tab" && searchOpen && overlay) {
      var focusable = overlay.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) {
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ---------------------------------------------------------- catalog */

  var catalog = document.getElementById("catalog-list");

  if (catalog) {
    var rows = Array.prototype.slice.call(
      catalog.querySelectorAll(".thread-row")
    );
    var chips = Array.prototype.slice.call(
      document.querySelectorAll("#catalog-cats .chip")
    );
    var catalogQuery = document.getElementById("catalog-q");
    var catalogSort = document.getElementById("catalog-sort");
    var catalogCount = document.getElementById("catalog-count");
    var catalogEmpty = document.getElementById("catalog-empty");
    var catalogPagination = document.getElementById("catalog-pagination");
    var catalogReset = document.getElementById("catalog-reset");
    var params = new URLSearchParams(window.location.search);
    var PER_PAGE = 30;
    var state = {
      query: params.get("q") || "",
      cat: params.get("cat") || "",
      sort: params.get("sort") || "last",
      page: Math.max(1, parseInt(params.get("page") || "1", 10) || 1)
    };

    if (catalogQuery) {
      catalogQuery.value = state.query;
    }
    if (catalogSort && ["last", "posts", "title", "old"].indexOf(state.sort) >= 0) {
      catalogSort.value = state.sort;
    } else {
      state.sort = "last";
    }

    function timeValue(row) {
      var value = Date.parse(row.dataset.last || "");
      return isNaN(value) ? 0 : value;
    }

    function sortRows() {
      var sorted = rows.slice();

      sorted.sort(function (a, b) {
        var byDate;
        var byPosts;

        if (state.sort === "title") {
          return (a.dataset.title || "").localeCompare(
            b.dataset.title || "",
            "ru",
            { sensitivity: "base", numeric: true }
          );
        }

        if (state.sort === "posts") {
          byPosts = (parseInt(b.dataset.posts || "0", 10) || 0) -
            (parseInt(a.dataset.posts || "0", 10) || 0);
          if (byPosts !== 0) {
            return byPosts;
          }
          return timeValue(b) - timeValue(a);
        }

        byDate = timeValue(b) - timeValue(a);
        if (state.sort === "old") {
          byDate = timeValue(a) - timeValue(b);
          if (!timeValue(a)) {
            return 1;
          }
          if (!timeValue(b)) {
            return -1;
          }
        }

        if (byDate !== 0) {
          return byDate;
        }
        return (parseInt(b.dataset.posts || "0", 10) || 0) -
          (parseInt(a.dataset.posts || "0", 10) || 0);
      });

      sorted.forEach(function (row) {
        catalog.appendChild(row);
      });
    }

    function matches(row) {
      if (state.cat && row.dataset.cat !== state.cat) {
        return false;
      }
      if (state.query) {
        var haystack = (row.textContent || "").toLowerCase();
        if (haystack.indexOf(state.query.toLowerCase()) < 0) {
          return false;
        }
      }
      return true;
    }

    function pageList(current, total) {
      var pages = { 1: true, total: true };
      var start = Math.max(2, current - 2);
      var end = Math.min(total - 1, current + 2);
      for (var page = start; page <= end; page += 1) {
        pages[page] = true;
      }
      return Object.keys(pages)
        .map(Number)
        .sort(function (a, b) {
          return a - b;
        });
    }

    function renderPagination(totalPages) {
      if (!catalogPagination) {
        return;
      }

      catalogPagination.innerHTML = "";

      if (totalPages <= 1) {
        return;
      }

      function button(label, page, options) {
        options = options || {};
        var element = document.createElement("button");
        element.type = "button";
        element.className = "pagination__button";
        element.textContent = label;
        if (options.current) {
          element.classList.add("is-active");
          element.setAttribute("aria-current", "page");
        }
        if (options.disabled) {
          element.disabled = true;
        } else {
          element.addEventListener("click", function () {
            state.page = page;
            render();
            var anchor = document.getElementById("all-threads");
            if (anchor) {
              anchor.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          });
        }
        catalogPagination.appendChild(element);
      }

      button("←", state.page - 1, { disabled: state.page <= 1 });

      var pages = pageList(state.page, totalPages);
      var previous = 0;

      pages.forEach(function (page) {
        if (previous && page - previous > 1) {
          var gap = document.createElement("span");
          gap.className = "pagination__ellipsis";
          gap.textContent = "…";
          catalogPagination.appendChild(gap);
        }
        button(String(page), page, { current: page === state.page });
        previous = page;
      });

      button("→", state.page + 1, { disabled: state.page >= totalPages });
    }

    function syncUrl() {
      var url = new URL(window.location.href);

      if (state.query) {
        url.searchParams.set("q", state.query);
      } else {
        url.searchParams.delete("q");
      }
      if (state.cat) {
        url.searchParams.set("cat", state.cat);
      } else {
        url.searchParams.delete("cat");
      }
      if (state.sort && state.sort !== "last") {
        url.searchParams.set("sort", state.sort);
      } else {
        url.searchParams.delete("sort");
      }
      if (state.page > 1) {
        url.searchParams.set("page", String(state.page));
      } else {
        url.searchParams.delete("page");
      }

      window.history.replaceState(null, "", url.toString());
    }

    function render() {
      sortRows();

      var visible = rows.filter(matches);
      var totalPages = Math.max(1, Math.ceil(visible.length / PER_PAGE));

      if (state.page > totalPages) {
        state.page = totalPages;
      }
      if (state.page < 1) {
        state.page = 1;
      }

      rows.forEach(function (row) {
        row.hidden = true;
      });

      var start = (state.page - 1) * PER_PAGE;
      visible.slice(start, start + PER_PAGE).forEach(function (row) {
        row.hidden = false;
      });

      if (catalogCount) {
        if (!visible.length) {
          catalogCount.textContent = "Ничего не найдено";
        } else {
          var first = start + 1;
          var last = Math.min(start + PER_PAGE, visible.length);
          catalogCount.textContent =
            "Показано " +
            first.toLocaleString("ru-RU") +
            "–" +
            last.toLocaleString("ru-RU") +
            " из " +
            visible.length.toLocaleString("ru-RU");
        }
      }

      if (catalogEmpty) {
        catalogEmpty.hidden = visible.length > 0;
      }

      chips.forEach(function (chip) {
        chip.classList.toggle("is-active", (chip.dataset.cat || "") === state.cat);
      });

      renderPagination(totalPages);
      syncUrl();
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.cat = chip.dataset.cat || "";
        state.page = 1;
        render();
      });
    });

    if (catalogQuery) {
      var catalogTimer = null;
      catalogQuery.addEventListener("input", function () {
        window.clearTimeout(catalogTimer);
        catalogTimer = window.setTimeout(function () {
          state.query = catalogQuery.value.trim();
          state.page = 1;
          render();
        }, 140);
      });
    }

    if (catalogSort) {
      catalogSort.addEventListener("change", function () {
        state.sort = catalogSort.value;
        state.page = 1;
        render();
      });
    }

    if (catalogReset) {
      catalogReset.addEventListener("click", function () {
        state.query = "";
        state.cat = "";
        state.sort = "last";
        state.page = 1;
        if (catalogQuery) {
          catalogQuery.value = "";
        }
        if (catalogSort) {
          catalogSort.value = "last";
        }
        render();
      });
    }

    render();
  }

  /* ---------------------------------------------------------- part select */

  document.querySelectorAll("[data-part-select]").forEach(function (select) {
    select.addEventListener("change", function () {
      if (select.value) {
        window.location.href = select.value;
      }
    });
  });

  /* ---------------------------------------------------------- lightbox */

  var lightbox = document.getElementById("lightbox");
  var lightboxImage = document.getElementById("lightbox-image");
  var lightboxCaption = document.getElementById("lightbox-caption");
  var lightboxClose = document.querySelector("[data-lightbox-close]");
  var lightboxPrev = document.querySelector("[data-lightbox-prev]");
  var lightboxNext = document.querySelector("[data-lightbox-next]");
  var postImages = Array.prototype.slice.call(
    document.querySelectorAll(".post__body img.post-image")
  );
  var lightboxIndex = 0;
  var lightboxTrigger = null;

  function updateLightbox() {
    if (!lightboxImage || !postImages.length) {
      return;
    }
    var source = postImages[lightboxIndex];
    lightboxImage.src = source.currentSrc || source.src;
    lightboxImage.alt = source.alt || "";
    if (lightboxCaption) {
      lightboxCaption.textContent = source.alt || "";
    }
  }

  function openLightbox(index, trigger) {
    if (!lightbox || !postImages.length) {
      return;
    }
    lightboxIndex = index;
    lightboxTrigger = trigger || null;
    updateLightbox();
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
    if (lightboxClose) {
      lightboxClose.focus();
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) {
      return;
    }
    lightbox.hidden = true;
    document.body.classList.remove("lightbox-open");
    if (lightboxTrigger && typeof lightboxTrigger.focus === "function") {
      lightboxTrigger.focus();
    }
  }

  function stepLightbox(direction) {
    if (!postImages.length) {
      return;
    }
    lightboxIndex =
      (lightboxIndex + direction + postImages.length) % postImages.length;
    updateLightbox();
  }

  if (lightbox) {
    document.addEventListener("click", function (event) {
      var image = event.target.closest(".post__body img.post-image");
      if (image) {
        event.preventDefault();
        openLightbox(postImages.indexOf(image), image);
      }
    });

    if (lightboxClose) {
      lightboxClose.addEventListener("click", closeLightbox);
    }
    if (lightboxPrev) {
      lightboxPrev.addEventListener("click", function () {
        stepLightbox(-1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener("click", function () {
        stepLightbox(1);
      });
    }

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (lightbox.hidden) {
        return;
      }
      if (event.key === "ArrowLeft") {
        stepLightbox(-1);
      } else if (event.key === "ArrowRight") {
        stepLightbox(1);
      }
    });
  }

  /* ---------------------------------------------------------- broken images */

  document.addEventListener(
    "error",
    function (event) {
      var target = event.target;
      if (!(target instanceof HTMLImageElement)) {
        return;
      }
      if (target.dataset.failed) {
        return;
      }
      target.dataset.failed = "1";

      if (target.id === "lightbox-image") {
        if (lightboxCaption) {
          lightboxCaption.textContent = "Изображение недоступно";
        }
        return;
      }

      if (target.classList.contains("post-image")) {
        var fallback = document.createElement("span");
        fallback.className = "img-fallback";
        fallback.textContent = "Изображение недоступно";
        target.replaceWith(fallback);
      } else {
        target.style.display = "none";
      }
    },
    true
  );

  /* ---------------------------------------------------------- reading progress */

  var threadBody = document.querySelector(".thread-body");

  if (threadBody) {
    var progress = document.createElement("div");
    progress.className = "reading-progress";
    document.body.appendChild(progress);
    var progressTick = false;

    var updateProgress = function () {
      progressTick = false;
      var rect = threadBody.getBoundingClientRect();
      var total = threadBody.offsetHeight - window.innerHeight;
      var current = Math.min(Math.max(-rect.top, 0), Math.max(total, 0));
      var percent = total > 0 ? (current / total) * 100 : 0;
      progress.style.width = Math.max(0, Math.min(100, percent)) + "%";
    };

    window.addEventListener(
      "scroll",
      function () {
        if (!progressTick) {
          progressTick = true;
          window.requestAnimationFrame(updateProgress);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", updateProgress, { passive: true });
    updateProgress();
  }
})();
