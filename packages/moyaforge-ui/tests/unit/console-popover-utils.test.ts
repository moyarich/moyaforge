import { expect, test } from "vitest";
import { positionConsolePopover } from "../../src/components/PreviewCodeEditor/consolePopoverUtils.js";

const viewport = { width: 800, height: 600 };
const menu = { width: 160, height: 200 };

test("positions below and right aligned when space is available", () => {
  expect(
    positionConsolePopover(
      { top: 100, bottom: 134, left: 300, right: 400 },
      menu,
      viewport,
    ),
  ).toEqual({ left: 240, top: 140, maxHeight: 452 });
});

test("opens above a trigger near the bottom of the viewport", () => {
  expect(
    positionConsolePopover(
      { top: 520, bottom: 554, left: 300, right: 400 },
      menu,
      viewport,
    ),
  ).toEqual({ left: 240, top: 314, maxHeight: 506 });
});

test("clamps to the viewport and limits scrollable height", () => {
  expect(
    positionConsolePopover(
      { top: 80, bottom: 114, left: 0, right: 70 },
      { width: 160, height: 800 },
      viewport,
    ),
  ).toEqual({ left: 8, top: 120, maxHeight: 472 });
});
