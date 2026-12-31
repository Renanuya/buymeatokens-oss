import { run, type Chrome, type Send } from "../scripts/lib/chrome";

/** Someone using the site: finds things by what they see, and clicks and types with a real mouse and keyboard. */
export class Visitor {
  private constructor(private readonly send: Send) {}

  static async arrive(chrome: Chrome): Promise<Visitor> {
    const send = await chrome.newTab();
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    // Several visitors are on the site at once; each tab acts as if it were in front.
    await send("Emulation.setFocusEmulationEnabled", { enabled: true });
    return new Visitor(send);
  }

  async open(url: string) {
    await this.send("Page.navigate", { url });
  }

  /** Where the tab is, or tried to go: the providers' own sites can't be reached from the test. */
  async url(): Promise<URL> {
    const { currentIndex, entries } = await this.send<{ currentIndex: number; entries: { url: string }[] }>("Page.getNavigationHistory");
    return new URL(entries[currentIndex].url);
  }

  /** Tries again until `look` finds something, because pages change while they load. */
  async wait<T>(what: string, look: () => Promise<T | null | undefined | false>): Promise<T> {
    let last: unknown;
    for (const until = Date.now() + 15_000; Date.now() < until; ) {
      try {
        const found = await look();
        if (found) return found;
        last = undefined;
      } catch (error) {
        last = error; // the page went away in the middle of the question
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const page = await run<string>(this.send, "return document.body.innerText").catch(() => "");
    throw new Error(`Never saw ${what} at ${(await this.url()).href}${last ? ` (${last})` : ""}. The page says:\n${page}`);
  }

  sees(text: string) {
    return this.wait(`"${text}"`, () => run<boolean>(this.send, "return document.body.innerText.replace(/\\s+/g, ' ').includes(values.text)", { text }));
  }

  arrives(path: string) {
    return this.wait(`the address ${path}`, async () => ((await this.url()).pathname === path ? this.url() : null));
  }

  /** The middle of the element `find` returns, once it is on top, enabled, still, and React listens to it. */
  private place(what: string, find: string, values: Record<string, string>) {
    return this.wait(what, () =>
      run<{ x: number; y: number } | null>(
        this.send,
        `const found = (() => { ${find} })();
        if (!found || found.disabled || document.readyState !== "complete") return null;
        if (document.querySelector("script[src*='/_next/']") && !Object.keys(found).some((key) => key.startsWith("__reactFiber$"))) return null;
        found.scrollIntoView({ block: "center", behavior: "instant" });
        const before = found.getBoundingClientRect();
        await new Promise((resolve) => setTimeout(resolve, 50));
        const box = found.getBoundingClientRect();
        if (box.top !== before.top || box.left !== before.left || !box.width) return null;
        const x = box.left + box.width / 2, y = box.top + box.height / 2;
        const top = document.elementFromPoint(x, y);
        return top && (found.contains(top) || top.contains(found) && top.closest("label")) ? { x, y } : null;`,
        values,
      ),
    );
  }

  private async press(at: { x: number; y: number }) {
    const mouse = { ...at, button: "left", clickCount: 1 };
    await this.send("Input.dispatchMouseEvent", { ...mouse, type: "mousePressed" });
    await this.send("Input.dispatchMouseEvent", { ...mouse, type: "mouseReleased" });
  }

  /** Presses the button or link called `name`, or whose first line is that. */
  async click(name: string) {
    await this.press(await this.place(`the button "${name}"`, `
      return [...document.querySelectorAll("button, a[href]")].find((element) =>
        element.checkVisibility() && element.getAttribute("aria-hidden") !== "true" && !element.closest("[inert]") &&
        (element.getAttribute("aria-label") ?? element.innerText).trim().split("\\n")[0].trim() === values.name);`, { name }));
  }

  /** Picks the option or ticks the box that `selector` finds. The input itself can be hidden, so it presses the label. */
  async tick(selector: string) {
    await this.press(await this.place(selector, "const input = document.querySelector(values.selector); return input?.checkVisibility() && input.offsetWidth > 1 ? input : input?.closest('label');", { selector }));
  }

  /** Replaces what is in the field with this label. */
  async type(label: string, value: string) {
    await this.press(await this.place(`the field "${label}"`, `
      const name = [...document.querySelectorAll("label")].find((element) => element.innerText.trim() === values.label && !element.closest("[inert]"));
      return name?.control;`, { label }));
    await run(this.send, "document.activeElement.select()");
    await this.send("Input.insertText", { text: value });
  }
}
