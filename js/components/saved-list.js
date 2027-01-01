/** Name box, Save button and list of saved items, used inside the preset and session dialogs. */
class SavedList extends HTMLElement {
  connectedCallback() {
    const form = this.querySelector("form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = form.elements.title.value.trim();
      if (!name) return;
      form.reset();
      this.dispatchEvent(new CustomEvent("saved:save", { detail: name }));
    });
  }

  show(items) {
    const rows = items.map((item) => {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = item.name; // textContent, so a name can never become markup
      row.append(name);
      for (const [verb, type] of [["Load", "saved:load"], ["Delete", "saved:delete"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = verb;
        button.setAttribute("aria-label", `${verb} ${item.name}`);
        button.addEventListener("click", () => this.dispatchEvent(new CustomEvent(type, { detail: item })));
        row.append(" ", button);
      }
      return row;
    });
    this.querySelector("ul").replaceChildren(...rows);
    this.querySelector("[data-part=empty]").hidden = items.length > 0;
  }
}
customElements.define("saved-list", SavedList);
