import { describe, expect, it } from "vitest";
import { isShortcutBlocked, isTypingTarget, toolIndexFromCode } from "../ui/keymap";

function fakeElement(tagName: string, extra: Record<string, unknown> = {}): EventTarget {
  return { tagName, isContentEditable: false, ...extra } as unknown as EventTarget;
}

function keyEvent(overrides: Partial<{ defaultPrevented: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null }> = {}) {
  return {
    defaultPrevented: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: fakeElement("DIV"),
    ...overrides,
  };
}

describe("keyboard shortcut guards", () => {
  it("recognises text entry surfaces as typing targets", () => {
    expect(isTypingTarget(fakeElement("INPUT"))).toBe(true);
    expect(isTypingTarget(fakeElement("INPUT", { type: "text" }))).toBe(true);
    expect(isTypingTarget(fakeElement("INPUT", { type: "search" }))).toBe(true);
    expect(isTypingTarget(fakeElement("INPUT", { type: "file" }))).toBe(true);
    expect(isTypingTarget(fakeElement("TEXTAREA"))).toBe(true);
    expect(isTypingTarget(fakeElement("SELECT"))).toBe(true);
    expect(isTypingTarget(fakeElement("DIV", { isContentEditable: true }))).toBe(true);
  });

  it("lets shortcuts through from buttons, sliders, checkboxes and plain elements", () => {
    expect(isTypingTarget(fakeElement("BUTTON"))).toBe(false);
    expect(isTypingTarget(fakeElement("INPUT", { type: "range" }))).toBe(false);
    expect(isTypingTarget(fakeElement("INPUT", { type: "checkbox" }))).toBe(false);
    expect(isTypingTarget(fakeElement("INPUT", { type: "radio" }))).toBe(false);
    expect(isTypingTarget(fakeElement("DIV"))).toBe(false);
    expect(isTypingTarget(fakeElement("CANVAS"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  it("blocks shortcuts for modifiers, handled events and typing targets", () => {
    expect(isShortcutBlocked(keyEvent())).toBe(false);
    expect(isShortcutBlocked(keyEvent({ defaultPrevented: true }))).toBe(true);
    expect(isShortcutBlocked(keyEvent({ ctrlKey: true }))).toBe(true);
    expect(isShortcutBlocked(keyEvent({ metaKey: true }))).toBe(true);
    expect(isShortcutBlocked(keyEvent({ altKey: true }))).toBe(true);
    expect(isShortcutBlocked(keyEvent({ target: fakeElement("INPUT", { type: "text" }) }))).toBe(true);
    expect(isShortcutBlocked(keyEvent({ target: fakeElement("TEXTAREA") }))).toBe(true);
  });

  it("maps digit keys to available tools only", () => {
    expect(toolIndexFromCode("Digit1", 5)).toBe(1);
    expect(toolIndexFromCode("Digit5", 5)).toBe(5);
    expect(toolIndexFromCode("Digit6", 5)).toBe(0);
    expect(toolIndexFromCode("Digit0", 5)).toBe(0);
    expect(toolIndexFromCode("KeyA", 5)).toBe(0);
    expect(toolIndexFromCode("Numpad1", 5)).toBe(0);
    expect(toolIndexFromCode("Digit", 5)).toBe(0);
    expect(toolIndexFromCode("Digit2", 1)).toBe(0);
  });
});
