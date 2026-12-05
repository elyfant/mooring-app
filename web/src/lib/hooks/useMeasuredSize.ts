"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Tracks an element's rendered content-box size via ResizeObserver, so a
 * responsive SVG can compute its own viewBox from real pixel dimensions
 * instead of a hardcoded design size. `{ width: 0, height: 0 }` until the
 * first observation lands after mount.
 *
 * Uses a callback ref (not a plain `useRef` + mount-only effect) because the
 * measured box can first appear on a LATER render than the component's own
 * mount — e.g. an early-return "nothing to show yet" branch rendering before
 * the real content does. A mount-only effect would attach to a still-null
 * ref and never retry once the box actually exists.
 */
export function useMeasuredSize<T extends HTMLElement>() {
	const [node, setNode] = useState<T | null>(null);
	const ref = useCallback((el: T | null) => setNode(el), []);
	const [size, setSize] = useState({ width: 0, height: 0 });

	useEffect(() => {
		if (!node) return;
		const ro = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			setSize({ width, height });
		});
		ro.observe(node);
		return () => ro.disconnect();
	}, [node]);

	return { ref, size };
}
