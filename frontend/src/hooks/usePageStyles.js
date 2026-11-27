import { useLayoutEffect } from "react";

// The original site loaded a different set of stylesheets on every HTML page.
// To keep the cascade (and therefore the UI) identical, each React page injects
// exactly the stylesheets its HTML page used, in the same order, and removes
// them again when the page unmounts.
export default function usePageStyles(cssTexts) {
    useLayoutEffect(() => {
        const elements = cssTexts.map((css) => {
            const style = document.createElement("style");
            style.setAttribute("data-page-css", "true");
            style.textContent = css;
            document.head.appendChild(style);
            return style;
        });
        return () => elements.forEach((style) => style.remove());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}
