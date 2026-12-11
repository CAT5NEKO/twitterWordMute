import { Window } from "happy-dom";

export function installDomEnvironment(html = "") {
  const window = new Window({
    url: "https://x.com/home",
  });

  window.document.body.innerHTML = html;

  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Element = window.Element;
  globalThis.Node = window.Node;
  globalThis.MutationObserver = window.MutationObserver;
  globalThis.requestAnimationFrame = (callback) =>
    setTimeout(callback, 0);
  globalThis.cancelAnimationFrame = (handle) =>
    clearTimeout(handle);

  return window;
}
