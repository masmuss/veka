import {
  createSelect as createBaseSelect,
  type SelectController,
  type SelectOptions,
} from "@data-slot/select";

const SCROLL_STEP = 24;
const CONTINUOUS_SCROLL_DELAY = 80;
const SCROLL_OVERFLOW_THRESHOLD = 1;

interface SelectElements {
  trigger: HTMLElement;
  content: HTMLElement;
  viewport: HTMLElement;
  scrollUpButton: HTMLElement | null;
  scrollDownButton: HTMLElement | null;
}

interface ScrollButtonOptions {
  element: HTMLElement;
  delta: number;
  startScroll: (delta: number) => void;
  stopScroll: () => void;
  scrollBy: (delta: number) => void;
  onEnd: () => void;
}

interface ScrollState {
  viewport: HTMLElement;
  content: HTMLElement;
  scrollUpButton: HTMLElement | null;
  scrollDownButton: HTMLElement | null;
}

function findPart(root: ParentNode, slot: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
}

function resolveViewport(content: HTMLElement): HTMLElement {
  const viewport = findPart(content, "select-viewport");
  if (viewport) return viewport;
  return content;
}

function findSelectElements(root: Element): SelectElements | null {
  const trigger = findPart(root, "select-trigger");
  const content = findPart(root, "select-content");
  if (!trigger) return null;
  if (!content) return null;

  return {
    trigger,
    content,
    viewport: resolveViewport(content),
    scrollUpButton: findPart(content, "select-scroll-up-button"),
    scrollDownButton: findPart(content, "select-scroll-down-button"),
  };
}

function createPointerEndHandler(
  stop: () => void,
  update: () => void,
): () => void {
  return () => {
    stop();
    update();
  };
}

function toggleHidden(element: HTMLElement, hidden: boolean) {
  if (hidden) {
    element.setAttribute("hidden", "");
    return;
  }
  element.removeAttribute("hidden");
}

function setScrollButtonState(element: HTMLElement | null, enabled: boolean) {
  if (!element) return;

  toggleHidden(element, !enabled);
  if (enabled) {
    element.removeAttribute("data-disabled");
    return;
  }
  element.setAttribute("data-disabled", "");
}

function updateSizeVars(trigger: HTMLElement, content: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const availableHeight = Math.max(window.innerHeight - 16, rect.height);

  content.style.setProperty("--select-trigger-width", `${rect.width}px`);
  content.style.setProperty("--select-trigger-height", `${rect.height}px`);
  content.style.setProperty(
    "--select-content-available-height",
    `${availableHeight}px`,
  );
}

function isContentOpen(content: HTMLElement): boolean {
  if (content.dataset.state === "open") return true;
  return content.hasAttribute("data-open");
}

function hasVerticalOverflow(viewport: HTMLElement): boolean {
  const overflow = viewport.scrollHeight - viewport.clientHeight;
  return overflow > SCROLL_OVERFLOW_THRESHOLD;
}

function canScrollUp(viewport: HTMLElement, overflow: boolean): boolean {
  return overflow && viewport.scrollTop > 1;
}

function canScrollDown(viewport: HTMLElement, overflow: boolean): boolean {
  return (
    overflow &&
    viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 1
  );
}

function updateScrollButtons(state: ScrollState) {
  const { content, viewport, scrollUpButton, scrollDownButton } = state;
  const isOpen = isContentOpen(content);
  const overflow = hasVerticalOverflow(viewport);

  setScrollButtonState(
    scrollUpButton,
    isOpen && canScrollUp(viewport, overflow),
  );
  setScrollButtonState(
    scrollDownButton,
    isOpen && canScrollDown(viewport, overflow),
  );
}

function attachScrollButton({
  element,
  delta,
  startScroll,
  stopScroll,
  scrollBy,
  onEnd,
}: ScrollButtonOptions): () => void {
  const onPointerDown = (event: PointerEvent) => {
    event.preventDefault();
    startScroll(delta);
  };
  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    scrollBy(delta);
  };
  const onPointerEnd = createPointerEndHandler(stopScroll, onEnd);

  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("click", onClick);
  element.addEventListener("pointerup", onPointerEnd);
  element.addEventListener("pointerleave", onPointerEnd);
  element.addEventListener("pointercancel", onPointerEnd);

  return () => {
    element.removeEventListener("pointerdown", onPointerDown);
    element.removeEventListener("click", onClick);
    element.removeEventListener("pointerup", onPointerEnd);
    element.removeEventListener("pointerleave", onPointerEnd);
    element.removeEventListener("pointercancel", onPointerEnd);
  };
}

function observeLayout(
  elements: SelectElements,
  scheduleUpdate: () => void,
): () => void {
  const { trigger, content, viewport } = elements;
  const resizeObserver = new ResizeObserver(scheduleUpdate);
  resizeObserver.observe(trigger);
  resizeObserver.observe(content);
  resizeObserver.observe(viewport);

  const mutationObserver = new MutationObserver(scheduleUpdate);
  mutationObserver.observe(content, {
    attributes: true,
    attributeFilter: ["data-state", "data-open", "data-closed", "hidden"],
    childList: true,
    subtree: true,
  });

  return () => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
  };
}

export function createSelect(
  root: Element,
  options?: SelectOptions,
): SelectController {
  const controller = createBaseSelect(root, options);
  const elements = findSelectElements(root);
  if (!elements) return controller;

  const { trigger, content, viewport } = elements;
  let scrollTimer: number | null = null;
  let animationFrame = 0;

  const stopContinuousScroll = () => {
    if (scrollTimer === null) return;
    window.clearInterval(scrollTimer);
    scrollTimer = null;
  };

  const scrollViewport = (delta: number) => {
    viewport.scrollBy({ top: delta, behavior: "auto" });
  };

  const startContinuousScroll = (delta: number) => {
    stopContinuousScroll();
    scrollViewport(delta);
    scrollTimer = window.setInterval(() => {
      scrollViewport(delta);
    }, CONTINUOUS_SCROLL_DELAY);
  };

  const refreshLayout = () => {
    updateSizeVars(trigger, content);
    updateScrollButtons({
      content,
      viewport,
      scrollUpButton: elements.scrollUpButton,
      scrollDownButton: elements.scrollDownButton,
    });
  };

  const scheduleUpdate = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(() => {
      animationFrame = 0;
      refreshLayout();
    });
  };

  const handleOpenChange = () => {
    scheduleUpdate();
    requestAnimationFrame(scheduleUpdate);
  };

  const cleanupScrollUp = elements.scrollUpButton
    ? attachScrollButton({
        element: elements.scrollUpButton,
        delta: -SCROLL_STEP,
        startScroll: startContinuousScroll,
        stopScroll: stopContinuousScroll,
        scrollBy: scrollViewport,
        onEnd: scheduleUpdate,
      })
    : () => {};

  const cleanupScrollDown = elements.scrollDownButton
    ? attachScrollButton({
        element: elements.scrollDownButton,
        delta: SCROLL_STEP,
        startScroll: startContinuousScroll,
        stopScroll: stopContinuousScroll,
        scrollBy: scrollViewport,
        onEnd: scheduleUpdate,
      })
    : () => {};

  const handleViewportScroll = () => {
    updateScrollButtons({
      content,
      viewport,
      scrollUpButton: elements.scrollUpButton,
      scrollDownButton: elements.scrollDownButton,
    });
  };
  const disconnectObservers = observeLayout(elements, scheduleUpdate);

  viewport.addEventListener("scroll", handleViewportScroll);
  root.addEventListener("select:open-change", handleOpenChange);
  window.addEventListener("resize", scheduleUpdate);
  scheduleUpdate();

  return {
    get value() {
      return controller.value;
    },
    get isOpen() {
      return controller.isOpen;
    },
    select(value: string) {
      controller.select(value);
      scheduleUpdate();
    },
    open() {
      controller.open();
      handleOpenChange();
    },
    close() {
      controller.close();
      handleOpenChange();
    },
    destroy() {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      stopContinuousScroll();
      cleanupScrollUp();
      cleanupScrollDown();
      disconnectObservers();
      viewport.removeEventListener("scroll", handleViewportScroll);
      root.removeEventListener("select:open-change", handleOpenChange);
      window.removeEventListener("resize", scheduleUpdate);
      controller.destroy();
    },
  };
}
