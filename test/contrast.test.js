import assert from "node:assert/strict";
import test from "node:test";

function lin(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]) {
  return 0.2126 * lin(red) + 0.7152 * lin(green) + 0.0722 * lin(blue);
}

function parseHex(hex) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((index) => Number.parseInt(value.slice(index, index + 2), 16));
}

function contrast(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

const LIGHT_SITE = parseHex("fbfbfb");
const LIGHT_CARD = parseHex("ffffff");
const DARK_SITE = parseHex("0a1016");
const DARK_CARD = parseHex("12181f");

test("light mode text and control colors meet WCAG AA contrast", () => {
  assert.ok(contrast(parseHex("1f7a34"), LIGHT_CARD) >= 4.5);
  assert.ok(contrast(parseHex("b45309"), LIGHT_CARD) >= 4.5);
  assert.ok(contrast(parseHex("6b6b6b"), LIGHT_CARD) >= 4.5);
  assert.ok(contrast(parseHex("0066d6"), LIGHT_CARD) >= 4.5);
  assert.ok(contrast([255, 255, 255], parseHex("0066d6")) >= 4.5);
  assert.ok(contrast([97, 97, 97], LIGHT_SITE) >= 4.5);
  assert.ok(contrast(parseHex("8a8f96"), LIGHT_CARD) >= 3);
  assert.ok(contrast(parseHex("005fcc"), LIGHT_CARD) >= 3);
  assert.ok(contrast(parseHex("171a1d"), parseHex("e9ebed")) >= 4.5);
  assert.ok(contrast(parseHex("0f4a21"), parseHex("bef9c6")) >= 4.5);
  assert.ok(contrast(parseHex("6b3b08"), parseHex("f4e1c4")) >= 7);
  assert.ok(contrast(parseHex("0b4a8b"), parseHex("e3f0ff")) >= 7);
  assert.ok(contrast(parseHex("2a3038"), parseHex("e6e8ec")) >= 4.5);
  assert.ok(contrast(parseHex("616161"), parseHex("ffffff")) >= 4.5);
  assert.ok(contrast(parseHex("1d1d1f"), parseHex("ffffff")) >= 4.5);
  assert.ok(contrast(parseHex("b42318"), parseHex("f2f2f2")) >= 4.5);
  assert.ok(contrast(parseHex("b42318"), parseHex("ffffff")) >= 4.5);
  assert.ok(contrast(parseHex("1d1d1f"), [244, 244, 244]) >= 4.5);
  assert.ok(contrast(parseHex("616161"), [244, 244, 244]) >= 4.5);
  assert.ok(contrast(parseHex("0066d6"), [237, 244, 252]) >= 4.5);
  assert.ok(contrast(parseHex("0066d6"), [224, 237, 250]) >= 4.5);
  assert.ok(contrast(parseHex("1d1d1f"), [224, 237, 250]) >= 4.5);
  assert.ok(contrast([255, 255, 255], parseHex("0066d6")) >= 4.5);
  assert.ok(contrast(parseHex("0f4a21"), parseHex("bef9c6")) >= 4.5);
  assert.ok(contrast(parseHex("0b4a8b"), parseHex("e3f0ff")) >= 4.5);
  assert.ok(contrast([255, 255, 255], parseHex("b42318")) >= 4.5);
});

test("dark mode text and control colors meet WCAG AA contrast", () => {
  assert.ok(contrast(parseHex("30d158"), DARK_CARD) >= 4.5);
  assert.ok(contrast(parseHex("ff9f0a"), DARK_CARD) >= 4.5);
  assert.ok(contrast(parseHex("a0a0a6"), DARK_CARD) >= 4.5);
  assert.ok(contrast(parseHex("5aa8ff"), DARK_CARD) >= 4.5);
  assert.ok(contrast(parseHex("b42318"), parseHex("ffe7e6")) >= 4.5);
  assert.ok(contrast(parseHex("ff8a84"), parseHex("381f23")) >= 4.5);
  assert.ok(contrast([255, 255, 255], parseHex("0870dc")) >= 4.5);
  assert.ok(contrast([158, 158, 158], DARK_CARD) >= 4.5);
  assert.ok(contrast(parseHex("6e7782"), DARK_CARD) >= 3);
  assert.ok(contrast(parseHex("8ec5ff"), DARK_CARD) >= 3);
  assert.ok(contrast(parseHex("ffffff"), parseHex("4d565f")) >= 4.5);
  assert.ok(contrast(parseHex("93f5a5"), parseHex("152a19")) >= 4.5);
  assert.ok(contrast(parseHex("f0c48a"), parseHex("3a2c18")) >= 7);
  assert.ok(contrast(parseHex("8ec5ff"), parseHex("152840")) >= 7);
  assert.ok(contrast(parseHex("f4f6f8"), parseHex("343c46")) >= 4.5);
  assert.ok(contrast(parseHex("9e9e9e"), parseHex("12181f")) >= 4.5);
  assert.ok(contrast(parseHex("f5f5f7"), parseHex("12181f")) >= 4.5);
  assert.ok(contrast(parseHex("f5f5f7"), [29, 35, 42]) >= 4.5);
  assert.ok(contrast(parseHex("9e9e9e"), [29, 35, 42]) >= 4.5);
  assert.ok(contrast(parseHex("5aa8ff"), [23, 34, 47]) >= 4.5);
  assert.ok(contrast(parseHex("5aa8ff"), [27, 41, 58]) >= 4.5);
  assert.ok(contrast(parseHex("f5f5f7"), [27, 41, 58]) >= 4.5);
  assert.ok(contrast(parseHex("0a1016"), parseHex("5aa8ff")) >= 4.5);
  assert.ok(contrast(parseHex("93f5a5"), parseHex("152a19")) >= 4.5);
  assert.ok(contrast(parseHex("8ec5ff"), parseHex("152840")) >= 4.5);
  assert.ok(contrast(parseHex("0a1016"), parseHex("ff453a")) >= 4.5);
});
