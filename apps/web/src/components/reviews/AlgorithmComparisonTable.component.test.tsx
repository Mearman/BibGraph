// @vitest-environment jsdom

/**
 * Component tests for the algorithm comparison table: each stage table is titled and labelled, measured values render with a bar and plain evidence, rows sort by value or name, the family filter narrows the roster, the in-use row is marked with aria-current, read-only stages are explained, the status column has a hidden header, names are row headers, and codenames wait for the technical toggle.
 */

import "@testing-library/jest-dom";

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ComparisonRow } from "@/lib/algorithms/algorithm-comparison";
import type { AlgorithmStage } from "@/lib/algorithms/registry";

import { AlgorithmComparisonTable, type StagePanel } from "./AlgorithmComparisonTable";

const EXPLORATION_EVIDENCE = "recovered 2 of 3 held-out seeds within a budget of 32 works";
const RANKING_EVIDENCE = "recovered 3 of 3 held-out seeds in the top 8 candidates";

const explorationRows: readonly ComparisonRow[] = [
	{
		algorithmId: "dome",
		label: "DOME",
		family: "novel",
		stage: "exploration",
		description: "Expands the lowest-degree candidate next, leaving hubs until later.",
		value: 2,
		evidence: EXPLORATION_EVIDENCE,
		chosen: true,
	},
	{
		algorithmId: "standard-bfs",
		label: "standard-bfs",
		family: "baseline",
		stage: "exploration",
		description: "Expands evenly outward from every seed in turn.",
		value: 3,
		evidence: EXPLORATION_EVIDENCE,
		chosen: false,
	},
];

const rankingRows: readonly ComparisonRow[] = [
	{
		algorithmId: "association",
		label: "association",
		family: "novel",
		stage: "ranking",
		description: "Scores paths by structural association.",
		value: 3,
		evidence: RANKING_EVIDENCE,
		chosen: true,
	},
];

const stages = (overrides: Partial<Record<AlgorithmStage, StagePanel>> = {}): Record<AlgorithmStage, StagePanel> => ({
	exploration: { kind: "ready", rows: explorationRows },
	"seed-selection": { kind: "ready", rows: [] },
	ranking: { kind: "ready", rows: rankingRows },
	...overrides,
});

const renderTable = (props: Partial<Parameters<typeof AlgorithmComparisonTable>[0]> = {}) => {
	const onChoose = vi.fn<(stage: AlgorithmStage, algorithmId: string) => void>();
	render(
		<MantineProvider>
			<AlgorithmComparisonTable
				stages={stages()}
				inUse={{ exploration: "dome", "seed-selection": null, ranking: null }}
				onChoose={onChoose}
				readOnlyStages={["seed-selection"]}
				showTechnical={false}
				{...props}
			/>
		</MantineProvider>,
	);
	return { onChoose };
};

const explorationRegion = () => screen.getByRole("region", { name: "Exploration" });

describe("AlgorithmComparisonTable", () => {
	it("ties each table to its stage title and shows the plain description first, the codename only on the technical toggle", () => {
		const { onChoose } = renderTable();
		const exploration = explorationRegion();
		expect(exploration.querySelector("table")).toHaveAttribute("aria-labelledby", "algorithm-stage-exploration");
		expect(within(exploration).getByText("Expands the lowest-degree candidate next, leaving hubs until later.")).toBeInTheDocument();
		expect(within(exploration).queryByText("DOME")).not.toBeInTheDocument();
		renderTable({ onChoose, showTechnical: true });
		expect(screen.getByText("DOME")).toBeInTheDocument();
	});

	it("shows measured values with a bar and the evidence in reviewer words", () => {
		renderTable();
		const exploration = explorationRegion();
		expect(within(exploration).getAllByText("3")).not.toHaveLength(0);
		expect(within(exploration).getByText("2")).toBeInTheDocument();
		expect(exploration.querySelectorAll(".mantine-Progress-root")).not.toHaveLength(0);
		expect(
			within(exploration).getAllByText("Found 2 of 3 works we hid from it, exploring up to 32 works"),
		).not.toHaveLength(0);
		const ranking = screen.getByRole("region", { name: "Ranking" });
		expect(within(ranking).getAllByText("Found 3 of 3 works we hid from it in the first 8 results")).not.toHaveLength(0);
	});

	it("sorts by measured value when the header is pressed", () => {
		renderTable();
		const exploration = explorationRegion();
		const valueHeader = within(exploration).getByText("Measured on this review (higher finds more of the hidden works)");
		const firstBefore = within(exploration).getAllByRole("row")[1];
		expect(within(firstBefore).getByText("Expands evenly outward from every seed in turn.")).toBeInTheDocument();
		fireEvent.click(valueHeader);
		const firstAfter = within(exploration).getAllByRole("row")[1];
		expect(within(firstAfter).getByText("Expands the lowest-degree candidate next, leaving hubs until later.")).toBeInTheDocument();
	});

	it("filters by family", () => {
		renderTable();
		fireEvent.click(screen.getByRole("radio", { name: "Baseline" }));
		const exploration = explorationRegion();
		expect(within(exploration).getByText("baseline")).toBeInTheDocument();
		expect(within(exploration).queryByText("novel")).not.toBeInTheDocument();
	});

	it("marks the in-use row and wires the override", () => {
		const { onChoose } = renderTable();
		const exploration = explorationRegion();
		const inUseRow = within(exploration).getByText("in use").closest("tr");
		expect(inUseRow).toHaveAttribute("aria-current", "true");
		// Plain language first: with the technical toggle off, the action names the algorithm by its description.
		fireEvent.click(
			within(exploration).getByRole("button", { name: "Use Expands evenly outward from every seed in turn." }),
		);
		expect(onChoose).toHaveBeenCalledWith("exploration", "standard-bfs");
	});

	it("names the override button by codename only on the technical toggle", () => {
		const { onChoose } = renderTable({ showTechnical: true });
		const exploration = explorationRegion();
		expect(
			within(exploration).queryByRole("button", { name: "Use Expands evenly outward from every seed in turn." }),
		).not.toBeInTheDocument();
		fireEvent.click(within(exploration).getByRole("button", { name: "Use standard-bfs" }));
		expect(onChoose).toHaveBeenCalledWith("exploration", "standard-bfs");
	});

	it("explains a read-only stage and offers no switch there", () => {
		renderTable();
		const seedSelection = screen.getByRole("region", { name: "Seed selection" });
		expect(
			within(seedSelection).getByText("You supplied your own starting works, so this is for comparison only."),
		).toBeInTheDocument();
		expect(within(seedSelection).queryByRole("button", { name: /^Use / })).not.toBeInTheDocument();
	});

	it("says which direction is better in each stage's measured-value header", () => {
		renderTable();
		expect(
			within(explorationRegion()).getByText("Measured on this review (higher finds more of the hidden works)"),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "Seed selection" })).getByText(
				"Measured on this review (higher reaches more works one step away)",
			),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "Ranking" })).getByText(
				"Measured on this review (higher finds the hidden works sooner)",
			),
		).toBeInTheDocument();
	});

	it("notes when a small pool may be disguising the novel methods, and only then", () => {
		const flatNovelRows: readonly ComparisonRow[] = [
			{ ...explorationRows[0], value: 0, evidence: "recovered 0 of 2 held-out seeds within a budget of 32 works" },
			{ ...explorationRows[0], algorithmId: "lace", label: "LACE", chosen: false, value: 0, evidence: "recovered 0 of 2 held-out seeds within a budget of 32 works" },
			explorationRows[1],
		];
		renderTable({ stages: stages({ exploration: { kind: "ready", rows: flatNovelRows } }) });
		expect(
			within(explorationRegion()).getByText(/pool may be too small to tell these methods apart/),
		).toBeInTheDocument();
	});

	it("keeps the small-pool note away when a novel method measured above zero", () => {
		const measuringNovelRows: readonly ComparisonRow[] = [
			{ ...explorationRows[0], value: 1, evidence: "recovered 1 of 2 held-out seeds within a budget of 32 works" },
			explorationRows[1],
		];
		renderTable({ stages: stages({ exploration: { kind: "ready", rows: measuringNovelRows } }) });
		expect(
			within(explorationRegion()).queryByText(/pool may be too small/),
		).not.toBeInTheDocument();
	});

	it("explains its badges in one line where they first appear", () => {
		renderTable();
		const legend = screen.getByText(/^Badges: novel = this app's own research methods/);
		expect(legend.textContent).toContain("baseline = an established method");
		expect(legend.textContent).toContain("suggested = the app's best-measured pick");
		expect(legend.textContent).toContain("in use = what this review runs now");
	});

	it("gives the status column a hidden header and names row headers", () => {
		renderTable();
		const exploration = explorationRegion();
		expect(within(exploration).getByText("Status and action")).toBeInTheDocument();
		const domeName = within(exploration).getAllByText("Expands the lowest-degree candidate next, leaving hubs until later.")[0];
		expect(domeName.closest("th")).toHaveAttribute("scope", "row");
	});

	it("shows a measuring stage under its own title with the algorithm and count, beside ready stages' tables", () => {
		renderTable({ stages: stages({ ranking: { kind: "measuring", progress: { stage: "ranking",  algorithmId: "association", done: 1, total: 25 } } }) });
		const ranking = screen.getByRole("region", { name: "Ranking" });
		expect(within(ranking).getByRole("status")).toBeInTheDocument();
		expect(within(ranking).getByText(/Measuring the ranking algorithms/)).toBeInTheDocument();
		expect(within(ranking).getByText("2 of 25")).toBeInTheDocument();
		expect(within(ranking).queryByRole("row")).not.toBeInTheDocument();
		// The other stages' measured tables stand untouched beside it.
		expect(explorationRegion().querySelector("table")).toBeInTheDocument();
	});

	it("keeps codenames out of the measuring progress unless the technical toggle is on", () => {
		renderTable({ stages: stages({ ranking: { kind: "measuring", progress: { stage: "ranking",  algorithmId: "association", done: 1, total: 25 } } }) });
		const ranking = screen.getByRole("region", { name: "Ranking" });
		expect(within(ranking).queryByText(/association/)).not.toBeInTheDocument();
	});

	it("names the measuring algorithm by codename on the technical toggle", () => {
		renderTable({ showTechnical: true, stages: stages({ ranking: { kind: "measuring", progress: { stage: "ranking",  algorithmId: "association", done: 1, total: 25 } } }) });
		expect(within(screen.getByRole("region", { name: "Ranking" })).getByText("association (2 of 25)")).toBeInTheDocument();
	});

	it("shows a failed stage's error beside the stages that still measured", () => {
		renderTable({ stages: stages({ ranking: { kind: "error", message: "worker failed" } }) });
		const ranking = screen.getByRole("region", { name: "Ranking" });
		expect(within(ranking).getByText("worker failed")).toBeInTheDocument();
		expect(explorationRegion().querySelector("table")).toBeInTheDocument();
	});
});
