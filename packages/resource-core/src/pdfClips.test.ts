import { describe, expect, it } from "vitest";
import { nativeRectClips } from "./pdf";

const clip = (id: string) => `<clipPath id="${id}"><rect x="10" y="20" width="30" height="40"/></clipPath>`;

describe("nativeRectClips", () => {
  it("wraps a group clipped to a plain rectangle in a nested svg over that rectangle", () => {
    const svg = `<svg><defs>${clip("a")}</defs><g stroke="red" clip-path="url(#a)"><g><line x1="0" y1="0" x2="99" y2="99"/></g><g/></g><text>after</text></svg>`;
    expect(nativeRectClips(svg)).toBe(
      `<svg><defs>${clip("a")}</defs><svg x="10" y="20" width="30" height="40" viewBox="10 20 30 40" preserveAspectRatio="none" overflow="hidden"><g stroke="red"><g><line x1="0" y1="0" x2="99" y2="99"/></g><g/></g></svg><text>after</text></svg>`,
    );
  });

  it("handles two clipped graphs on one page", () => {
    const svg = `${clip("a")}${clip("b").replace('x="10"', 'x="50"')}<g clip-path="url(#a)"><path d="M0 0"/></g><g clip-path="url(#b)"><path d="M1 1"/></g>`;
    const out = nativeRectClips(svg);
    expect(out).not.toContain("clip-path=");
    expect(out.match(/<svg x="10"/g)).toHaveLength(1);
    expect(out.match(/<svg x="50"/g)).toHaveLength(1);
    expect(out.match(/<\/svg>/g)).toHaveLength(2);
  });

  it("leaves transformed groups, groups with ids, other clip shapes, repeated ids and broken nesting alone", () => {
    const transformed = `${clip("a")}<g transform="translate(5 5)" clip-path="url(#a)"><path d="M0 0"/></g>`;
    const circle = `<clipPath id="c"><circle cx="1" cy="1" r="1"/></clipPath><g clip-path="url(#c)"><path d="M0 0"/></g>`;
    const repeated = `${clip("a")}${clip("a")}<g clip-path="url(#a)"><path d="M0 0"/></g>`;
    const withId = `${clip("a")}<g id="plot" clip-path="url(#a)"><path d="M0 0"/></g>`;
    const dataAttr = `${clip("a")}<g data-clip-path="url(#a)"><path d="M0 0"/></g>`;
    const unbalanced = `${clip("a")}<g clip-path="url(#a)"><path d="M0 0"/>`;
    for (const svg of [transformed, circle, repeated, withId, dataAttr, unbalanced]) expect(nativeRectClips(svg)).toBe(svg);
  });
});
