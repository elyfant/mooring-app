import type { AnchorMaterial } from "./types";

/** Fraction of an anchor's dry (air) weight it still carries once submerged —
 * `1 - water_density / material_density`. Mirrors submoor's own
 * `AnchorHoldModel.lead_fraction` / `railway_iron_fraction` (constants.py)
 * exactly, so a design built here and one sized by the submoor CLI agree. */
export const ANCHOR_MATERIALS: Record<
	AnchorMaterial,
	{ label: string; wetFraction: number }
> = {
	lead: { label: "Lead", wetFraction: 0.91 },
	railway_iron: { label: "Railway iron (scrap)", wetFraction: 0.87 },
};

export function wetFromAirMass(
	airMassKg: number,
	material: AnchorMaterial,
): number {
	return airMassKg * ANCHOR_MATERIALS[material].wetFraction;
}
