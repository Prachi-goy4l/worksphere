import { useLayoutEffect } from "react";

// Adds / removes classes on <body> (the old layout.js toggled body classes).
export default function useBodyClass(classMap) {
    const key = JSON.stringify(classMap);
    useLayoutEffect(() => {
        const names = Object.keys(classMap).filter((name) => classMap[name]);
        names.forEach((name) => document.body.classList.add(name));
        return () => names.forEach((name) => document.body.classList.remove(name));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
}
