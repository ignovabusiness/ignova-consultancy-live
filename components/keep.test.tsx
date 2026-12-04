import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Keep, keepNode, keepTogether } from "./keep";

describe("Keep and keepTogether (BUG-300)", () => {
  it("wrap each compound number in a nowrap span, and change no text", () => {
    const html = renderToStaticMarkup(<p>{keepTogether("A free 30-minute call, then a 60-minute session.")}</p>);
    expect(html).toBe('<p>A free <span class="nowrap">30-minute</span> call, then a <span class="nowrap">60-minute</span> session.</p>');
    expect(renderToStaticMarkup(<p>{keepTogether("Nothing to keep")}</p>)).toBe("<p>Nothing to keep</p>");
    expect(renderToStaticMarkup(<Keep>{"a half-hour slot"}</Keep>)).toBe('a <span class="nowrap">half-hour</span> slot');
  });

  it("pass anything that is not a string through", () => {
    const node = <b>30-minute</b>;
    expect(keepNode(node)).toBe(node);
    expect(keepNode(undefined)).toBeUndefined();
  });
});
