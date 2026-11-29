import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ArtifactPanel } from "@/components/chat/artifact-panel";

vi.mock("@/components/chat/mermaid-diagram", () => ({ MermaidDiagram: () => null }));
vi.mock("@/components/chat/inline-chart", () => ({ InlineChart: () => null }));

describe("ArtifactPanel", () => {
  it("shows a saved document once, without repeating its title heading", () => {
    render(
      <ArtifactPanel
        artifact={{ id: "doc-1", type: "document", title: "Chip earnings brief", content: "# Chip earnings brief\n\n## Summary\n\nDemand held up." }}
        onClose={() => {}}
        contextLabel="Investing"
      />,
    );
    expect(screen.getAllByText("Chip earnings brief")).toHaveLength(1);
    expect(screen.getByText("Investing · Doc")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Saved to Docs");
    expect(screen.getByRole("link", { name: /Open in Docs/ })).toHaveAttribute("href", "/docs?id=doc-1");
  });

  it("shows the writing status while Hada is still working", () => {
    render(
      <ArtifactPanel
        artifact={{ type: "document", title: "Draft", loading: true, statusText: "Writing document" }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Writing document");
  });
});
