import assert from "node:assert/strict";

import {
  detailDocxFileName,
  detailTasksFileName,
  detailTxtFileName,
  renameDetailFileForFolder,
  UNIT311_DETAIL_CATEGORIES,
  UNIT311_DETAIL_LEGACY_FOLDER_NAMES,
  UNIT311_DETAIL_SECTION_ALIASES,
  type Unit311BuiltinCategoryId,
} from "@/lib/unit311-details-data";

// Renamed sections must take their `<old> details.txt` payload with them,
// otherwise the dashboard links the canonical folder and shows an empty editor.
assert.equal(
  renameDetailFileForFolder(detailTxtFileName("AI Agent"), "AI Agent", "Executive AI Platform"),
  detailTxtFileName("Executive AI Platform"),
);
assert.equal(
  renameDetailFileForFolder(detailDocxFileName("AI Agent"), "AI Agent", "Executive AI Platform"),
  detailDocxFileName("Executive AI Platform"),
);
assert.equal(
  renameDetailFileForFolder(
    detailTasksFileName("voice and video"),
    "voice and video",
    "Communications",
  ),
  detailTasksFileName("Communications"),
);
assert.equal(
  renameDetailFileForFolder(
    "voice and video record-attachments.json",
    "voice and video",
    "Communications",
  ),
  "Communications record-attachments.json",
);
assert.equal(
  renameDetailFileForFolder("Discovey Call Entire Flow details.txt", "Discovey Call Entire Flow", "Discovery Call Entire Flow"),
  "Discovery Call Entire Flow details.txt",
);

// Unrelated files keep their names.
assert.equal(
  renameDetailFileForFolder("Unit311central steps to go live.xlsx", "Financials", "Finance"),
  "Unit311central steps to go live.xlsx",
);
assert.equal(
  renameDetailFileForFolder("Financials details.txt", "Financials", "Financials"),
  "Financials details.txt",
);
assert.equal(renameDetailFileForFolder("Other details.txt", "AI Agent", "Executive AI Platform"), "Other details.txt");

// Every legacy alias must resolve to a real built-in section, and no alias may
// collide with a canonical folder name (that would move the wrong notes).
const builtinIds = new Set(UNIT311_DETAIL_CATEGORIES.map((category) => category.id));
for (const [categoryId, legacyNames] of Object.entries(UNIT311_DETAIL_LEGACY_FOLDER_NAMES)) {
  assert.ok(
    builtinIds.has(categoryId as Unit311BuiltinCategoryId),
    `legacy alias targets unknown built-in category: ${categoryId}`,
  );
  for (const name of legacyNames ?? []) {
    const colliding = UNIT311_DETAIL_CATEGORIES.find(
      (category) =>
        category.id !== categoryId &&
        category.folderName.toLowerCase() === name.toLowerCase(),
    );
    assert.equal(
      colliding,
      undefined,
      `legacy alias "${name}" collides with section "${colliding?.id}"`,
    );
  }
}

for (const [canonicalName, aliases] of Object.entries(UNIT311_DETAIL_SECTION_ALIASES)) {
  assert.ok(
    UNIT311_DETAIL_CATEGORIES.every((category) => category.folderName !== canonicalName),
    `section alias target "${canonicalName}" should be a custom section, not a built-in`,
  );
  for (const alias of aliases) {
    assert.notEqual(alias.toLowerCase(), canonicalName.toLowerCase());
  }
}

console.log("unit311-details legacy folder checks passed");
