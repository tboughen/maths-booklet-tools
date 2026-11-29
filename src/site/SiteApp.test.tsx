import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SiteApp from "./SiteApp";

afterEach(() => window.history.replaceState(null, "", "/"));

describe("route focus (S95)", () => {
  it("leaves focus on the page when it first loads, even under StrictMode's double run", async () => {
    window.history.replaceState(null, "", "/");
    render(
      <StrictMode>
        <SiteApp />
      </StrictMode>,
    );
    expect(
      await screen.findByRole("heading", { level: 1 }),
    ).toBeInTheDocument();
    // The first Tab must start from the top of the page and reach "Skip to content".
    expect(document.activeElement).toBe(document.body);
  });

  it("still moves focus to the new page's heading after navigation", async () => {
    window.history.replaceState(null, "", "/");
    render(
      <StrictMode>
        <SiteApp />
      </StrictMode>,
    );
    await screen.findByRole("heading", { level: 1 });
    await act(async () => {
      window.history.pushState(null, "", "/tools");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: /diagram builder/i,
    }, { timeout: 5000 });
    // Focus moves in the page's ready effect, which can run just after the heading first appears.
    await waitFor(() => expect(document.activeElement).toBe(heading), { timeout: 5000 });
  });
});
