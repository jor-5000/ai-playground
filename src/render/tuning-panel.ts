import { asTree, fieldFor, type Field, type Tunables } from "../tuning/schema";
import type { Resolved } from "../tuning/store";
import { countLeaves, getAt, leaves, removeAt, setAt, type Leaf, type Path, type Tree } from "../tuning/tree";

// The debug tuning panel: a drawer generated from the tunable values. Every field shows its
// value, marks it when it differs from the default, and can be reset. Changes go out as the
// whole new set of overrides; the game decides what applies now and what on restart.

export interface TuningHandlers {
  /** The player changed something: `overrides` is the complete new set. */
  onChange(overrides: Tree): void;
  /** Restart the scenario so restart-only changes apply. */
  onRestart(): void;
}

interface Row {
  readonly path: Path;
  readonly field: Field;
  readonly el: HTMLElement;
  readonly input: HTMLInputElement | HTMLSelectElement | null;
  readonly shown: HTMLElement | null;
  readonly note: HTMLElement;
}

/** The panel's sections: a title, and the branches of the tunables tree it shows. */
const SECTIONS: readonly { readonly title: string; readonly paths: readonly Path[]; readonly note?: string }[] = [
  { title: "Movement", paths: [["rules", "movement"], ["display"]], note: "AP per round is under Units and This scenario." },
  { title: "Combat", paths: [["rules", "combat"]] },
  { title: "Weapons", paths: [["rules", "weapons"]] },
  { title: "Units by kind", paths: [["rules", "kinds"]], note: "Enemies use these; so does the party unless set below." },
  { title: "Items", paths: [["rules", "inventory"], ["rules", "items"]] },
  { title: "Enemy AI", paths: [["rules", "ai"]] },
  { title: "This scenario", paths: [["scenario", "party"], ["scenario", "pool"]] },
];

const KIND_TITLES: Readonly<Record<string, string>> = { human: "Human", dog: "Dog" };

const fmt = (v: Leaf): string => (v === null ? "—" : String(v));

export class TuningPanel {
  private readonly body: HTMLElement;
  private readonly fields: HTMLElement;
  private readonly json: HTMLTextAreaElement;
  private readonly jsonError: HTMLElement;
  private readonly notice: HTMLElement;
  private readonly count: HTMLElement;
  private readonly restart: HTMLButtonElement;
  private readonly resetAll: HTMLButtonElement;
  private readonly tabs: HTMLElement;
  private rows: Row[] = [];
  private resolved: Resolved | null = null;
  private resetArmedUntil = 0;
  private tab: "fields" | "json" = "fields";

  constructor(
    private readonly root: HTMLElement,
    private readonly button: HTMLButtonElement,
    private readonly handlers: TuningHandlers,
  ) {
    root.innerHTML = `
      <div class="tune-head">
        <strong>Tuning</strong><span class="tune-count"></span>
        <span class="tune-tabs">
          <button type="button" data-tab="fields" class="on">Fields</button><button type="button" data-tab="json">JSON</button>
        </span>
        <button type="button" class="tune-close" title="Close (\`)">×</button>
      </div>
      <div class="tune-notice" hidden></div>
      <div class="tune-body">
        <div class="tune-fields"></div>
        <div class="tune-json" hidden>
          <p class="tune-hint">Only the changed values. Edit or paste, then Apply.</p>
          <textarea spellcheck="false" rows="16"></textarea>
          <div class="tune-json-error"></div>
          <button type="button" class="tune-json-apply">Apply</button>
        </div>
      </div>
      <div class="tune-foot">
        <button type="button" class="tune-reset-all">Reset all</button>
        <button type="button" class="tune-restart">Restart scenario</button>
      </div>`;
    const q = <T extends HTMLElement>(sel: string): T => root.querySelector<T>(sel)!;
    this.body = q(".tune-body");
    this.fields = q(".tune-fields");
    this.json = q("textarea");
    this.jsonError = q(".tune-json-error");
    this.notice = q(".tune-notice");
    this.count = q(".tune-count");
    this.restart = q(".tune-restart");
    this.resetAll = q(".tune-reset-all");
    this.tabs = q(".tune-tabs");

    button.addEventListener("click", () => this.toggle());
    q(".tune-close").addEventListener("click", () => this.toggle(false));
    this.restart.addEventListener("click", () => handlers.onRestart());
    this.resetAll.addEventListener("click", () => this.onResetAll());
    q(".tune-json-apply").addEventListener("click", () => this.applyJson());
    this.tabs.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).dataset["tab"];
      if (t === "fields" || t === "json") this.showTab(t);
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(open = !this.isOpen): void {
    this.root.hidden = !open;
    this.button.classList.toggle("on", open);
    if (open && this.tab === "json") this.fillJson();
  }

  /** Keeps the panel clear of the combat panel at the bottom of the screen (CSS px). */
  setBottom(px: number): void {
    const v = `${Math.max(0, Math.round(px))}px`;
    if (this.root.style.bottom !== v) this.root.style.bottom = v;
  }

  /** Shows a message at the top of the panel (e.g. stored settings that were ignored). */
  showNotice(lines: readonly string[]): void {
    this.notice.hidden = lines.length === 0;
    this.notice.textContent = lines.join("\n");
  }

  /**
   * Shows `resolved`. `applied` is what the running scenario started with: fields that only
   * apply on restart and differ from it are flagged as waiting for a restart.
   */
  update(resolved: Resolved, applied: Tunables, names: Readonly<Record<string, string>>): void {
    const first = this.resolved === null;
    this.resolved = resolved;
    if (first) this.build(resolved, names);

    const values = asTree(resolved.values);
    const defaults = asTree(resolved.defaults);
    const was = asTree(applied);
    let pending = 0;
    for (const row of this.rows) {
      const v = getAt(values, row.path) as Leaf;
      const d = getAt(defaults, row.path) as Leaf;
      const changed = v !== d;
      const waiting = row.field.restart === true && v !== (getAt(was, row.path) as Leaf);
      if (waiting) pending++;
      row.el.classList.toggle("changed", changed);
      row.el.classList.toggle("waiting", waiting);
      row.note.textContent = waiting ? "on restart" : changed ? `default ${fmt(d)}` : "";
      if (row.input && document.activeElement !== row.input) this.setInput(row.input, v);
      if (row.shown) row.shown.textContent = fmt(v);
      row.input?.classList.remove("bad");
    }
    const n = countLeaves(resolved.overrides);
    this.count.textContent = n > 0 ? ` · ${n} changed` : "";
    this.button.textContent = n > 0 ? `Tune · ${n}` : "Tune";
    this.button.classList.toggle("tuned", n > 0);
    this.restart.textContent = pending > 0 ? `Restart to apply ${pending}` : "Restart scenario";
    this.restart.classList.toggle("pending", pending > 0);
    if (this.tab === "json" && document.activeElement !== this.json) this.fillJson();
  }

  private build(resolved: Resolved, names: Readonly<Record<string, string>>): void {
    const values = asTree(resolved.values);
    this.fields.innerHTML = "";
    this.rows = [];
    for (const section of SECTIONS) {
      const box = document.createElement("details");
      box.open = true;
      box.innerHTML = `<summary>${section.title}</summary>`;
      if (section.note) box.insertAdjacentHTML("beforeend", `<p class="tune-hint">${section.note}</p>`);
      for (const branch of section.paths) {
        const sub = getAt(values, branch);
        if (sub === undefined || sub === null || typeof sub !== "object") continue;
        if (branch[1] === "pool") box.insertAdjacentHTML("beforeend", "<h4>Starting pool</h4>");
        let group = "";
        for (const { path: rel } of leaves(sub)) {
          const path = [...branch, ...rel];
          if (rel[rel.length - 1] === "name") continue; // the heading shows it
          // A heading per weapon, kind or party member.
          if (rel.length > 1 && rel[0] !== group) {
            group = rel[0]!;
            box.insertAdjacentHTML("beforeend", `<h4>${this.groupTitle(branch, group, values, names)}</h4>`);
          }
          box.append(this.row(path));
        }
      }
      this.fields.append(box);
    }
  }

  private groupTitle(branch: Path, key: string, values: Tree, names: Readonly<Record<string, string>>): string {
    if (branch[1] === "weapons" || branch[1] === "items") return String(getAt(values, ["rules", branch[1], key, "name"]) ?? key);
    if (branch[1] === "kinds") return KIND_TITLES[key] ?? key;
    if (branch[1] === "party") return names[key] ?? key;
    return key;
  }

  private row(path: Path): HTMLElement {
    const field = fieldFor(path);
    const el = document.createElement("label");
    el.className = "tune-row";
    el.dataset["path"] = path.join(".");
    if (field.hint) el.title = field.hint;
    el.innerHTML = `<span class="tune-label">${field.label}${field.restart ? ' <i title="Applies when the scenario restarts">⟳</i>' : ""}</span>`;
    let input: HTMLInputElement | HTMLSelectElement | null = null;
    let shown: HTMLElement | null = null;
    switch (field.kind) {
      case "fixed":
        shown = document.createElement("span");
        shown.className = "tune-fixed";
        el.append(shown);
        break;
      case "bool": {
        const i = document.createElement("input");
        i.type = "checkbox";
        input = i;
        break;
      }
      case "choice": {
        const s = document.createElement("select");
        for (const o of field.options ?? []) s.add(new Option(fmt(o), o ?? ""));
        input = s;
        break;
      }
      case "int":
      case "number": {
        const i = document.createElement("input");
        i.type = "number";
        if (field.min !== undefined) i.min = String(field.min);
        if (field.max !== undefined) i.max = String(field.max);
        i.step = String(field.step ?? (field.kind === "int" ? 1 : "any"));
        input = i;
        break;
      }
    }
    if (input) {
      el.append(input);
      input.addEventListener("change", () => this.commit(path, field, input!));
    }
    const note = document.createElement("span");
    note.className = "tune-note";
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "tune-reset";
    reset.textContent = "↺";
    reset.title = "Reset to default";
    reset.addEventListener("click", (e) => {
      e.preventDefault();
      this.change(path, undefined);
    });
    el.append(reset, note);
    this.rows.push({ path, field, el, input, shown, note });
    return el;
  }

  private setInput(input: HTMLInputElement | HTMLSelectElement, v: Leaf): void {
    if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = v === true;
    else input.value = v === null ? "" : String(v);
  }

  private commit(path: Path, field: Field, input: HTMLInputElement | HTMLSelectElement): void {
    let v: Leaf;
    if (field.kind === "bool") v = (input as HTMLInputElement).checked;
    else if (field.kind === "choice") v = input.value === "" ? null : input.value;
    else {
      v = input.value.trim() === "" ? NaN : Number(input.value);
      const ok = Number.isFinite(v) &&
        (field.kind !== "int" || Number.isInteger(v)) &&
        (field.min === undefined || v >= field.min) &&
        (field.max === undefined || v <= field.max);
      if (!ok) {
        input.classList.add("bad");
        input.title = `${field.min ?? "…"} to ${field.max ?? "…"}${field.kind === "int" ? ", whole numbers" : ""}`;
        return;
      }
    }
    input.classList.remove("bad");
    input.removeAttribute("title");
    this.change(path, v);
  }

  /** Sets (or with undefined, resets) one value and sends out the new overrides. */
  private change(path: Path, v: Leaf | undefined): void {
    if (!this.resolved) return;
    const d = getAt(asTree(this.resolved.defaults), path);
    const overrides = v === undefined || v === d
      ? removeAt(this.resolved.overrides, path)
      : setAt(this.resolved.overrides, path, v);
    this.handlers.onChange(overrides);
  }

  private onResetAll(): void {
    const now = performance.now();
    if (now > this.resetArmedUntil) {
      // Two clicks, so a stray one doesn't lose a tuned setup.
      this.resetArmedUntil = now + 3000;
      this.resetAll.textContent = "Click again to reset all";
      setTimeout(() => {
        if (performance.now() >= this.resetArmedUntil) this.resetAll.textContent = "Reset all";
      }, 3100);
      return;
    }
    this.resetArmedUntil = 0;
    this.resetAll.textContent = "Reset all";
    this.handlers.onChange({});
  }

  private showTab(tab: "fields" | "json"): void {
    this.tab = tab;
    for (const b of this.tabs.querySelectorAll<HTMLElement>("button")) b.classList.toggle("on", b.dataset["tab"] === tab);
    this.fields.hidden = tab !== "fields";
    this.body.querySelector<HTMLElement>(".tune-json")!.hidden = tab !== "json";
    if (tab === "json") this.fillJson();
  }

  private fillJson(): void {
    this.json.value = JSON.stringify(this.resolved?.overrides ?? {}, null, 2);
    this.jsonError.textContent = "";
  }

  private applyJson(): void {
    let data: unknown;
    try {
      data = JSON.parse(this.json.value.trim() === "" ? "{}" : this.json.value);
    } catch (e) {
      this.jsonError.textContent = `Not valid JSON: ${(e as Error).message}`;
      return;
    }
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      this.jsonError.textContent = "Expected an object, e.g. { \"rules\": { ... } }";
      return;
    }
    this.jsonError.textContent = "";
    this.handlers.onChange(data as Tree);
    this.fillJson();
  }
}
