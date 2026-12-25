window.colloquiumFitDisplayMathIn = function(root) {
    var scope = root || document;
    scope.querySelectorAll(".katex-display").forEach(function(display) {
        display.style.fontSize = "";
        var katexNode = display.querySelector(".katex");
        if (!katexNode) return;

        var availableWidth = display.clientWidth;
        var contentWidth = katexNode.scrollWidth;
        if (!availableWidth || !contentWidth || contentWidth <= availableWidth) return;

        var scale = availableWidth / contentWidth;
        display.style.fontSize = (scale * 100) + "%";
    });
};

window.colloquiumFitCaptionedFiguresIn = function(root) {
    var scope = root || document;
    var selector = [
        ".slide-content > figure.colloquium-figure:first-child:last-child",
        ".colloquium-grid > .col > figure.colloquium-figure:first-child:last-child",
        ".colloquium-row > figure.colloquium-figure:first-child:last-child"
    ].join(", ");

    scope.querySelectorAll(selector).forEach(function(figure) {
        var img = figure.querySelector("img");
        var caption = figure.querySelector("figcaption");
        if (!img || !caption) return;

        // Authors can take over layout entirely (e.g. absolutely positioned
        // full-height figures); leave those untouched.
        if (window.getComputedStyle(figure).position === "absolute") return;

        var container = figure.parentElement;
        if (!container) return;

        figure.style.width = "";
        img.style.width = "";
        img.style.height = "";
        img.style.maxWidth = "";
        img.style.maxHeight = "";

        var naturalWidth = img.naturalWidth || 0;
        var naturalHeight = img.naturalHeight || 0;
        if (!naturalWidth || !naturalHeight) {
            img.addEventListener("load", function() {
                window.colloquiumFitCaptionedFiguresIn(scope);
            }, { once: true });
            return;
        }

        var availableWidth = container.clientWidth;
        // The caption sits below the image inside the figure: reserve its
        // height (plus the figure's own gap) so the scaled image + caption
        // fit the cell together instead of the caption overflowing onto
        // whatever sits below (usually the footer).
        var captionHeight = caption.offsetHeight || 0;
        var figureStyle = window.getComputedStyle(figure);
        var figureGap = parseFloat(figureStyle.rowGap || figureStyle.gap) || 0;
        var availableHeight = container.clientHeight - captionHeight - figureGap;
        if (!availableWidth || availableHeight <= 0) return;

        var scale = Math.min(
            availableWidth / naturalWidth,
            availableHeight / naturalHeight
        );
        if (!isFinite(scale) || scale <= 0) return;

        var renderWidth = Math.max(1, Math.floor(naturalWidth * scale));
        var renderHeight = Math.max(1, Math.floor(naturalHeight * scale));

        figure.style.width = renderWidth + "px";
        img.style.width = renderWidth + "px";
        img.style.height = renderHeight + "px";
        img.style.maxWidth = "none";
        img.style.maxHeight = "none";
    });
};

// Render KaTeX math elements and highlight code after deferred scripts load
window.addEventListener("load", function() {
    if (typeof katex !== "undefined") {
        var mathEls = document.querySelectorAll(".math");
        if (mathEls.length > 0) {
            // Temporarily show all slides so KaTeX can measure container
            // dimensions for delimiter sizing (e.g. tall parentheses)
            var mathSlides = document.querySelectorAll(".slide");
            var mathOrigDisplay = [];
            var mathOrigVisibility = [];
            mathSlides.forEach(function(s) {
                mathOrigDisplay.push(s.style.display);
                mathOrigVisibility.push(s.style.visibility);
                s.style.display = s.classList.contains("img-tall-right") ? "grid" : "flex";
                if (!s.classList.contains("active")) {
                    s.style.visibility = "hidden";
                }
            });

            mathEls.forEach(function(el) {
                var displayMode = el.tagName === "DIV";
                katex.render(el.textContent, el, {
                    displayMode: displayMode,
                    throwOnError: false
                });
            });
            window.colloquiumFitDisplayMathIn(document);

            // Restore original slide display and visibility
            mathSlides.forEach(function(s, i) {
                s.style.display = mathOrigDisplay[i];
                s.style.visibility = mathOrigVisibility[i];
            });
        }

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function() {
                window.colloquiumFitDisplayMathIn(document);
                window.colloquiumFitCaptionedFiguresIn(document);
            });
        }
    }
    if (typeof hljs !== "undefined") {
        hljs.highlightAll();
    }
    window.colloquiumFitCaptionedFiguresIn(document);
    // Initialize Chart.js charts — temporarily show all slides so canvases
    // have dimensions, render charts, capture static print images, then restore.
    if (typeof Chart !== "undefined") {
        var chartCanvases = document.querySelectorAll("[data-chart-config]");
        if (chartCanvases.length > 0) {
            // Make all slides visible so Chart.js can measure canvas size
            // Use visibility:hidden to avoid a visual flash
            var slides = document.querySelectorAll(".slide");
            var origDisplay = [];
            slides.forEach(function(s) {
                origDisplay.push(s.style.display);
                s.style.display = s.classList.contains("img-tall-right") ? "grid" : "flex";
                if (!s.classList.contains("active")) {
                    s.style.visibility = "hidden";
                }
            });

            chartCanvases.forEach(function(canvas) {
                try {
                    var config = JSON.parse(canvas.getAttribute("data-chart-config"));
                    // Convert tick prefix/suffix strings into real callbacks
                    var scales = config.options && config.options.scales;
                    if (scales) {
                        Object.keys(scales).forEach(function(axis) {
                            var ticks = scales[axis].ticks;
                            if (!ticks) return;
                            var pre = ticks.prefix || "";
                            var suf = ticks.suffix || "";
                            if (pre || suf) {
                                delete ticks.prefix;
                                delete ticks.suffix;
                                ticks.callback = function(v) { return pre + v + suf; };
                            }
                        });
                    }
                    new Chart(canvas, config);
                } catch(e) {
                    var slideEl = canvas.closest(".slide");
                    var slideNum = slideEl ? (slideEl.getAttribute("data-index") || "?") : "?";
                    var chartId = canvas.id || "unknown";
                    console.error(
                        "Colloquium: failed to render chart '" + chartId +
                        "' on slide " + (parseInt(slideNum, 10) + 1) + ": " + e.message
                    );
                }
            });

            // After a frame, capture each chart as a static image for print,
            // then always restore slide visibility (even if chart rendering failed).
            requestAnimationFrame(function() {
                chartCanvases.forEach(function(canvas) {
                    try {
                        var img = document.createElement("img");
                        img.src = canvas.toDataURL("image/png");
                        img.className = "colloquium-chart-print";
                        canvas.parentNode.insertBefore(img, canvas.nextSibling);
                    } catch(e) {}
                });
                // Restore original slide visibility
                slides.forEach(function(s, i) {
                    s.style.display = origDisplay[i];
                    s.style.visibility = "";
                });
            });
        }
    }
});
