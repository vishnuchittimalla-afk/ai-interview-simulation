import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  // A test that forgets to mock an endpoint must not make a real request.
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(
    new Error("Unexpected network request in frontend test")
  ));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
