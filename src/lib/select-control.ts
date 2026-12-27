export function readSelectValue(control: Element | null): string {
  if (!(control instanceof HTMLElement)) return "";
  return control.dataset.value ?? control.dataset.defaultValue ?? "";
}

export function setSelectValue(control: Element | null, value: string): void {
  if (!(control instanceof Element)) return;
  control.dispatchEvent(new CustomEvent("select:set", { detail: { value } }));
}
