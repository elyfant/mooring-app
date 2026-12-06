/** Rasterize a live SVG DOM node to a PNG data URL, for embedding in the PDF
 * report — @react-pdf/renderer can't draw an arbitrary DOM `<svg>` tree
 * itself (it only understands its own `<Svg>`/`<Path>` primitives), so the
 * schematic's own rendered markup is captured as an image instead of being
 * redrawn from scratch in a second renderer.
 *
 * `scale` oversamples the raster (the on-screen SVG is sized for a browser
 * panel, not print) so the embedded image stays crisp in the PDF.
 */
export async function svgNodeToPngDataUrl(
	svg: SVGSVGElement,
	scale = 3,
): Promise<{ dataUrl: string; width: number; height: number }> {
	const width = svg.viewBox.baseVal.width || svg.clientWidth;
	const height = svg.viewBox.baseVal.height || svg.clientHeight;

	const serialized = new XMLSerializer().serializeToString(svg);
	const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

	const img = new Image();
	img.src = svgDataUrl;
	await new Promise<void>((resolve, reject) => {
		img.onload = () => resolve();
		img.onerror = () =>
			reject(new Error("could not rasterize the schematic SVG"));
	});

	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("canvas 2d context unavailable");
	// the schematic has no transparent-background assumption baked in, but a
	// PDF page is always white — paint it explicitly so a dark-mode render
	// doesn't carry a transparent (effectively black-on-print) background
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

	return { dataUrl: canvas.toDataURL("image/png"), width, height };
}
