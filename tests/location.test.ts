import assert from "node:assert/strict";
import {
  computeSolarPosition,
  isAllowedGoogleMapsUrl,
  latLngToLocalMeters,
  metersPerPixel,
  parseLocationInput,
  satelliteGroundSpanMeters,
  satelliteMercatorBbox,
} from "../src/lib/geo/siteGeo";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

test("parseLocationInput parses raw decimal coordinates", () => {
  const r = parseLocationInput("13.0827, 80.2707");
  assert.equal(r.kind, "coords");
  assert.ok(near(r.lat, 13.0827, 1e-6));
  assert.ok(near(r.lng, 80.2707, 1e-6));
});

test("parseLocationInput parses Google Maps @lat,lng,zoom URL", () => {
  const r = parseLocationInput("https://www.google.com/maps/@13.0475,80.2090,19z");
  assert.equal(r.kind, "google_url");
  assert.ok(near(r.lat, 13.0475, 1e-6));
  assert.ok(near(r.lng, 80.209, 1e-6));
  assert.equal(r.zoom, 19);
});

test("parseLocationInput prefers !3d!4d pin coords over viewport center", () => {
  const r = parseLocationInput(
    "https://www.google.com/maps/place/Test/@13.0500,80.2100,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d13.0827!4d80.2707"
  );
  assert.equal(r.kind, "google_url");
  assert.ok(near(r.lat, 13.0827, 1e-6));
  assert.ok(near(r.lng, 80.2707, 1e-6));
});

test("parseLocationInput parses Google Maps ?q= URL", () => {
  const r = parseLocationInput("https://maps.google.com/?q=12.9716,77.5946&z=18");
  assert.equal(r.kind, "google_url");
  assert.ok(near(r.lat, 12.9716, 1e-6));
  assert.ok(near(r.lng, 77.5946, 1e-6));
  assert.equal(r.zoom, 18);
});

test("parseLocationInput recognizes Google Maps short URLs", () => {
  const r1 = parseLocationInput("https://maps.app.goo.gl/abc123XYZ");
  assert.equal(r1.kind, "google_short_url");
  const r2 = parseLocationInput("https://goo.gl/maps/xyz789");
  assert.equal(r2.kind, "google_short_url");
});

test("parseLocationInput falls back to free-text address search", () => {
  const r = parseLocationInput("Anna Nagar, Chennai 600040");
  assert.equal(r.kind, "search");
  assert.equal(r.query, "Anna Nagar, Chennai 600040");
});

test("isAllowedGoogleMapsUrl rejects SSRF / non-Google URLs", () => {
  assert.equal(isAllowedGoogleMapsUrl("https://maps.app.goo.gl/AbC123"), true);
  assert.equal(isAllowedGoogleMapsUrl("https://www.google.com/maps/@13,80,19z"), true);
  assert.equal(isAllowedGoogleMapsUrl("http://www.google.com/maps/@13,80,19z"), false);
  assert.equal(isAllowedGoogleMapsUrl("http://127.0.0.1:3000/api/ai/settings"), false);
  assert.equal(isAllowedGoogleMapsUrl("https://evil.com/@13.08,80.27"), false);
  assert.equal(isAllowedGoogleMapsUrl("https://www.google.com/search?q=test"), false);
  assert.equal(isAllowedGoogleMapsUrl("file:///etc/passwd"), false);
});

test("Mercator scale and bbox match exact ground meters", () => {
  const lat = 13.0827;
  const lng = 80.2707;
  const mpp = metersPerPixel(lat, 19);
  assert.ok(mpp > 0.25 && mpp < 0.35, `Expected ~0.29m/px at z19 near 13deg lat, got ${mpp}`);
  const span = satelliteGroundSpanMeters(lat, 19, 512);
  assert.ok(near(span, mpp * 512, 1e-6));
  const [minX, minY, maxX, maxY] = satelliteMercatorBbox(lat, lng, 19, 512);
  const expectedMercSpan = span / Math.cos((lat * Math.PI) / 180);
  assert.ok(near(maxX - minX, expectedMercSpan, 0.01));
  assert.ok(near(maxY - minY, expectedMercSpan, 0.01));
});

test("latLngToLocalMeters maps +East to +X and +North to -Z", () => {
  const [east, south] = latLngToLocalMeters(13.0827 + 0.001, 80.2707 + 0.001, 13.0827, 80.2707);
  assert.ok(east > 100 && east < 115, `Expected ~108m east, got ${east}`);
  assert.ok(south < -105 && south > -118, `Expected ~-111m south (north), got ${south}`);
});

test("computeSolarPosition yields valid azimuth and elevation bounds", () => {
  const morning = computeSolarPosition(13.08, 80.27, 9, 172, 0);
  const afternoon = computeSolarPosition(13.08, 80.27, 16, 172, 0);
  assert.ok(morning.sunAzimuth >= 0 && morning.sunAzimuth < 360);
  assert.ok(morning.sunElevation >= 5 && morning.sunElevation <= 85);
  assert.ok(afternoon.sunAzimuth !== morning.sunAzimuth);
  const rotated = computeSolarPosition(13.08, 80.27, 9, 172, 90);
  assert.equal(rotated.sunAzimuth, (morning.sunAzimuth - 90 + 360) % 360);
});

console.log(`\nALL ${passed} LOCATION TESTS PASSED`);
