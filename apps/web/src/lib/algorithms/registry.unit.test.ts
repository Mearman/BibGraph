/**
 * Unit tests for the algorithm registry: coverage of the full thesis roster, correct family marking (novel vs baseline), and that every exploration entry carries a runnable graphwise implementation.
 */

import { describe, expect, it } from "vitest";

import { algorithmById, ALGORITHMS, algorithmsByStage } from "./registry";

const EXPLORATION_IDS = [
	"standard-bfs",
	"frontier-balanced",
	"dome",
	"edge",
	"pipe",
	"sage",
	"reach",
	"maze",
	"hae",
];

const SELECTION_IDS = [
	"random",
	"high-degree",
	"diverse-degree",
	"eigenvector",
	"grasp",
	"stride",
	"spine",
	"crisp",
	"brisk",
];

describe("algorithm registry", () => {
	it("covers the full exploration roster with families marked", () => {
		const exploration = algorithmsByStage("exploration");
		expect(exploration.map((a) => a.id)).toEqual(EXPLORATION_IDS);
		const novel = exploration.filter((a) => a.family === "novel").map((a) => a.id);
		expect(novel).toEqual(["dome", "edge", "pipe", "sage", "reach", "maze", "hae"]);
	});

	it("covers the full seed-selection roster with families marked", () => {
		const selection = algorithmsByStage("seed-selection");
		expect(selection.map((a) => a.id)).toEqual(SELECTION_IDS);
		const baselines = selection.filter((a) => a.family === "baseline").map((a) => a.id);
		expect(baselines).toEqual(["random", "high-degree", "diverse-degree", "eigenvector"]);
	});

	it("exposes the ranking roster and unique ids across the registry", () => {
		expect(algorithmById("parse-structural")?.family).toBe("novel");
		expect(algorithmById("path-katz")?.family).toBe("baseline");
		const ids = ALGORITHMS.map((a) => a.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("describes DOME, PIPE and HAE as their graphwise priority functions behave", () => {
		// graphwise 1.12.4: DOME's priority is the degree itself and the lowest value is expanded first; PIPE's is degree / (1 + path potential), where path potential counts neighbours already visited by another seed's frontier; HAE generalises EDGE with a type mapper and reduces to DOME on a homogeneous graph.
		expect(algorithmById("dome")?.description).toMatch(/lowest-degree/);
		expect(algorithmById("dome")?.description).not.toMatch(/highest/);
		expect(algorithmById("pipe")?.description).toMatch(/other seeds' frontiers/);
		expect(algorithmById("hae")?.description).toMatch(/EDGE/);
		expect(algorithmById("hae")?.description).toMatch(/DOME/);
	});

	it("gives every exploration entry a runnable implementation and a description", () => {
		for (const spec of algorithmsByStage("exploration")) {
			expect(typeof spec.run).toBe("function");
			expect(spec.description.length).toBeGreaterThan(0);
		}
	});

	it("gives every ranking entry a runnable ranker", () => {
		for (const spec of algorithmsByStage("ranking")) {
			expect(typeof spec.rank).toBe("function");
		}
	});
});
