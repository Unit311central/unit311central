#!/usr/bin/env node
const urls = [
  "https://ivanhoe.unit311central.com/api/phone-assets",
  "https://ivanhoe.wolfrealtime.com/api/phone-assets",
];

let failed = false;
for (const url of urls) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { parseError: true, text: text.slice(0, 120) };
  }
  const assets = body.assets ?? [];
  const tag = assets[0]?.assetTag ?? "(none)";
  const line = `${res.status} ${url} assets=${assets.length} tag=${tag} error=${body.error ?? ""}`;
  console.log(line);
  if (url.includes("unit311central.com") && (!res.ok || assets.length < 1)) {
    failed = true;
  }
  if (url.includes("wolfrealtime.com") && (!res.ok || assets.length < 1)) {
    failed = true;
  }
}
if (failed) process.exit(1);
console.log("ok — Ivanhoe phone registry is live on Unit311 and Wolf Realtime.");