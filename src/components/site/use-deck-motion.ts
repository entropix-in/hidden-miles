import { useLayoutEffect, useRef, type RefObject } from "react";

const THROWN = "translate(-62%, -6%) rotate(-12deg)";
const FROSTED = { backgroundColor: "rgba(255, 255, 255, 0.5)", backdropFilter: "blur(10px)" };
const CLEAR = { backgroundColor: "rgb(255, 255, 255)", backdropFilter: "blur(0px)" };
const THROW = "review-throw";

type Snapshot = {
  depth: string;
  card: Keyframe;
  visible: boolean;
  children: Array<{ opacity: string; transform: string }>;
};

const read = (card: HTMLElement): Snapshot => {
  const style = getComputedStyle(card);
  return {
    depth: card.dataset.depth ?? "",
    visible: style.visibility !== "hidden",
    card: {
      transform: style.transform,
      opacity: style.opacity,
      backgroundColor: style.backgroundColor,
      backdropFilter: style.backdropFilter === "none" ? "blur(0px)" : style.backdropFilter,
    },
    children: [...card.children].map((child) => {
      const { opacity, transform } = getComputedStyle(child);
      return { opacity, transform };
    }),
  };
};

/** Script-made animations only: CSS ones (the words rising in) are left to CSS. */
const scripted = (element: Element) =>
  element.getAnimations().filter((animation) => !("animationName" in animation) && !("transitionProperty" in animation));

/**
 * Moves the cards of a review deck. Every move starts from where a card is right
 * now, so clicking again while cards are still in the air never makes one jump.
 * Call `capture` just before changing the front card.
 */
export function useDeckMotion(deck: RefObject<HTMLElement | null>, index: number) {
  const before = useRef<Snapshot[] | null>(null);
  const cards = () => [...(deck.current?.querySelectorAll<HTMLElement>(".review-card") ?? [])];

  function capture() {
    before.current = cards().map(read);
  }

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    cards().forEach((card, i) => {
      const was = from[i];
      const depth = card.dataset.depth ?? "";
      if (!was || was.depth === depth) return;
      const front = depth === "0";
      const leaving = was.depth === "0";
      const returning = front && card.dataset.move === "in";
      const flying = scripted(card).some((animation) => animation.id === THROW && animation.playState !== "finished");

      // A thrown card that is only sinking further back finishes its flight.
      if (flying && !front) return;
      scripted(card).forEach((animation) => animation.cancel());

      if (leaving && card.dataset.depth !== "0" && deck.current?.dataset.direction === "next") {
        card.animate(
          [
            { ...was.card, ...CLEAR, zIndex: 25, visibility: "visible", offset: 0 },
            { transform: THROWN, ...FROSTED, opacity: 1, zIndex: 25, visibility: "visible", offset: 0.45 },
            { zIndex: 1, opacity: 1, offset: 0.46 },
          ],
          { id: THROW, duration: 800, easing: "cubic-bezier(0.45, 0, 0.25, 1)" },
        );
      } else if (returning) {
        // From off the deck, unless it is still on screen on its way out.
        const start = flying || (was.visible && was.depth !== "3")
          ? was.card
          : { transform: THROWN, ...FROSTED, opacity: 0 };
        card.animate(
          [{ ...start, zIndex: 25, visibility: "visible" }, { ...CLEAR, opacity: 1, transform: "none", zIndex: 25 }],
          { duration: 650, easing: "cubic-bezier(0.22, 0.68, 0.28, 1)" },
        );
      } else if (was.visible || depth !== "3") {
        const to = getComputedStyle(card);
        card.animate(
          [
            { ...was.card, visibility: "visible" },
            { transform: to.transform, opacity: to.opacity, backgroundColor: to.backgroundColor, backdropFilter: "blur(0px)" },
          ],
          { duration: 650, easing: "cubic-bezier(0.34, 1.3, 0.5, 1)" },
        );
      }

      [...card.children].forEach((child, n) => {
        // A card sliding further back lets its words finish fading.
        if (front || leaving) scripted(child).forEach((animation) => animation.cancel());
        // Words still showing when a card comes back stay, rather than rising in afresh.
        if (front && Number(was.children[n].opacity) > 0) {
          child.animate([was.children[n], { opacity: 1, transform: "none" }], { duration: 750 });
        }
        if (!leaving) return;
        // The words stay on a card until it is out of the way.
        const thrown = deck.current?.dataset.direction === "next";
        child.animate(
          thrown
            ? [{ ...was.children[n], offset: 0 }, { opacity: 0.8, offset: 0.45 }, { opacity: 0, offset: 0.85 }, { opacity: 0, offset: 1 }]
            : [was.children[n], { opacity: 0 }],
          { duration: thrown ? 800 : 600, easing: "linear" },
        );
      });
    });
    // Runs when the front card changes; everything else is read from the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  return capture;
}
