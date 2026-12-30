/*!
 * buymeatokens website button. https://buymeatokens.com
 *
 *   <script src="https://buymeatokens.com/widget.js" data-user="yourname" async></script>
 *
 * data-mode      "floating" (default): a button in the corner of the page; "inline": the button where the tag is
 * data-theme     "dark" (default), "light", "iris", "lilac", "paper", "slate" or "mist"
 * data-position  "right" (default) or "left", for the floating button
 *
 * It only draws a link to your page. No cookies, no tracking, no requests to anyone.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script || !document.createElement("div").attachShadow) return;

  var user = (script.getAttribute("data-user") || "").trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38})$/.test(user)) {
    if (window.console) console.warn("[buymeatokens] Set data-user to your page name, e.g. data-user=\"yourname\".");
    return;
  }
  var origin;
  try {
    origin = new URL(script.src).origin;
  } catch (e) {
    return;
  }
  var inline = script.getAttribute("data-mode") === "inline";
  var left = script.getAttribute("data-position") === "left";
  if (!inline && document.querySelector("[data-buymeatokens-floating]")) return;

  // Other people's pages don't have the site's CSS, so its values are written out here: the README badge's colours, and
  // the size, focus ring and shadow of the site's main button and menus. tests/widget.test.ts fails when one differs.
  // [background, text, the coin's rim, the coin's ring, hairline]. The rim and ring differ where the button has their
  // colour, so the coin keeps its shape.
  var THEMES = {
    dark: ["#1c1c1e", "#ffffff", "#5b6cf2", "#cdd2fb", "rgba(255,255,255,.14)"],
    light: ["#ffffff", "#1c1c1e", "#5b6cf2", "#cdd2fb", "rgba(28,28,30,.14)"],
    iris: ["#5b6cf2", "#ffffff", "#4858cf", "#cdd2fb", "rgba(255,255,255,.2)"],
    lilac: ["#cdd2fb", "#1c1c1e", "#5b6cf2", "#ffffff", "rgba(28,28,30,.1)"],
    paper: ["#f5f5f7", "#1c1c1e", "#5b6cf2", "#cdd2fb", "rgba(28,28,30,.12)"],
    slate: ["#66666b", "#ffffff", "#5b6cf2", "#cdd2fb", "rgba(255,255,255,.16)"],
    mist: ["#eef0fe", "#1c1c1e", "#5b6cf2", "#cdd2fb", "rgba(91,108,242,.2)"],
  };
  var t = THEMES[script.getAttribute("data-theme")] || THEMES.dark;

  var host = document.createElement(inline ? "span" : "div");
  var root = host.attachShadow({ mode: "open" });
  var style = document.createElement("style");
  style.textContent =
    ":host{all:initial}" +
    (inline ? ":host{display:inline-block;vertical-align:middle}" : "") +
    "a{box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 24px 0 12px;" +
    "border-radius:999px;background:" + t[0] + ";color:" + t[1] + ";box-shadow:inset 0 0 0 1px " + t[4] + ";" +
    "font:600 14px/20px Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;" +
    "text-decoration:none;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;" +
    "transition:transform .18s ease,box-shadow .18s ease}" +
    "a:hover{transform:translateY(-1px)}" +
    "a:focus-visible{outline:2px solid #5465ee;outline-offset:2px}" +
    "svg{display:block;width:24px;height:24px;flex:none}" +
    (inline
      ? ""
      : ":host{position:fixed;z-index:2147483000;bottom:calc(20px + env(safe-area-inset-bottom,0px));" +
        (left ? "left" : "right") + ":20px}" +
        "a{box-shadow:inset 0 0 0 1px " + t[4] + ",0 20px 40px -20px rgba(28,28,30,.45)}" +
        // Phones: just the round mark, so the button doesn't cover the page. Narrow desktop windows keep the label.
        "@media (max-width:480px) and (hover:none) and (pointer:coarse){a{width:48px;padding:0;justify-content:center}span{display:none}}") +
    "@media (prefers-reduced-motion:reduce){a{transition:none}a:hover{transform:none}}";

  var link = document.createElement("a");
  // No noreferrer: the visit then counts under this site in the creator's Analytics.
  link.href = origin + "/" + user;
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-label", "Buy me AI tokens on buymeatokens");
  link.title = "Buy me AI tokens";

  // The logo: the token coin.
  // logo:start, written by `npm run logo` from src/lib/coin.ts
  var coinBox = "3.75 4.5 56.5 56.5";
  var coinShapes = [
    ["circle", { cx: 32, cy: 35, r: 26, fill: t[2] }],
    ["circle", { cx: 32, cy: 30.5, r: 26, fill: t[3] }],
    ["circle", { cx: 32, cy: 30.5, r: 20.5, fill: "#dfe3fd" }],
    ["path", { d: "M32 17.5C32.8 24.7 37.8 29.7 45 30.5C37.8 31.3 32.8 36.3 32 43.5C31.2 36.3 26.2 31.3 19 30.5C26.2 29.7 31.2 24.7 32 17.5Z", fill: "#1c1c1e" }],
  ];
  // logo:end
  var ns = "http://www.w3.org/2000/svg";
  var coin = document.createElementNS(ns, "svg");
  coin.setAttribute("viewBox", coinBox);
  coin.setAttribute("aria-hidden", "true");
  coinShapes.forEach(function (shape) {
    var el = document.createElementNS(ns, shape[0]);
    for (var name in shape[1]) el.setAttribute(name, shape[1][name]);
    coin.appendChild(el);
  });

  var label = document.createElement("span");
  label.textContent = "Buy me AI tokens";

  link.appendChild(coin);
  link.appendChild(label);
  root.appendChild(style);
  root.appendChild(link);

  if (inline) {
    script.parentNode.insertBefore(host, script.nextSibling);
  } else {
    host.setAttribute("data-buymeatokens-floating", "");
    var place = function () {
      document.body.appendChild(host);
    };
    if (document.body) place();
    else document.addEventListener("DOMContentLoaded", place);
  }
})();
