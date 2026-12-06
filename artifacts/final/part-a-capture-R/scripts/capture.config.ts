// TEMPORARY, untracked: Final Delivery Part A evidence capture on R (yiiipunn, 2026-12-06). Not part of the repository.
import base from "./playwright.config";
import { defineConfig } from "@playwright/test";
export default defineConfig({ ...base, testDir: "./capture", testIgnore: [], reporter: [["list"]], outputDir: "test-results-capture" });
