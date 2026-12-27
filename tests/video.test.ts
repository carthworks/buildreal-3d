/** Video timeline, sizes, camera framing and day-to-night lighting. Run: npx tsx tests/video.test.ts */
import * as THREE from "three";
import { motionBlurTimes, planTimeline, videoSize, MOTION_BLUR_SAMPLES, VIDEO_FORMATS } from "@/lib/video/types";
import { dayNightMix, lightingAtMix } from "@/lib/video/lighting";
import { dayNightPose, droneOrbitPose, fovForAspect, type SceneFrame } from "@/lib/video/shots";

let fails = 0;
const check = (n: string, c: boolean, x = "") => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} ${n} ${x}`); };

// Sizes
for (const f of VIDEO_FORMATS) {
  for (const q of ["draft", "hd", "uhd"] as const) {
    const s = videoSize(f.id, q);
    check(`${f.id}/${q} size is even`, s.width % 2 === 0 && s.height % 2 === 0, `${s.width}x${s.height}`);
  }
}
check("reel hd is 1080x1920", JSON.stringify(videoSize("reel", "hd")) === JSON.stringify({ width: 1080, height: 1920 }));
check("landscape 4K is 3840x2160", JSON.stringify(videoSize("landscape", "uhd")) === JSON.stringify({ width: 3840, height: 2160 }));

// Timeline
for (const len of [15, 30, 60] as const) {
  const segs = planTimeline({ lengthSec: len, fps: 30, shots: ["orbit", "dayNight"], endCard: { enabled: true } });
  const total = segs.reduce((a, s) => a + s.frames, 0);
  check(`${len}s timeline covers every frame`, total === len * 30, `${total}`);
  check(`${len}s timeline is contiguous`, segs.every((s, i) => i === 0 || s.startFrame === segs[i - 1].startFrame + segs[i - 1].frames));
  check(`${len}s end card is 3 s`, segs[segs.length - 1].shot === "end" && segs[segs.length - 1].frames === 90);
}
const one = planTimeline({ lengthSec: 15, fps: 30, shots: ["orbit"], endCard: { enabled: false } });
check("single shot, no end card", one.length === 1 && one[0].frames === 450);

// Lighting
const day = lightingAtMix(0), night = lightingAtMix(1);
check("mix 0 is day", day.preset === "day" && day.sunElevation === 48 && !day.exteriorLightsOn);
check("mix 1 is night", night.preset === "night" && night.sunIntensity === 0.25 && night.exteriorLightsOn);
let mono = true; let prev = -1;
for (let i = 0; i <= 100; i++) { const m = dayNightMix(i / 100); if (m < prev - 1e-9) mono = false; prev = m; }
check("day-to-night mix only moves forward", mono);
check("shot holds day at start, night at end", dayNightMix(0.05) === 0 && dayNightMix(0.95) === 1);
let smooth = true;
for (let i = 1; i <= 200; i++) {
  const a = lightingAtMix((i - 1) / 200), b = lightingAtMix(i / 200);
  if (Math.abs(a.sunIntensity - b.sunIntensity) > 0.05 || Math.abs(a.sunElevation - b.sunElevation) > 1) smooth = false;
}
check("lighting changes smoothly frame to frame", smooth);

// Camera framing: the house's corners must project inside the frame.
const frame: SceneFrame = { center: new THREE.Vector3(0, 3.5, 0), size: new THREE.Vector3(14, 7, 11), minY: 0 };
const corners: THREE.Vector3[] = [];
for (const x of [-7, 7]) for (const y of [0, 7]) for (const z of [-5.5, 5.5]) corners.push(new THREE.Vector3(x, y, z));
for (const f of VIDEO_FORMATS) {
  const aspect = f.width / f.height;
  for (const [name, fn] of [["orbit", droneOrbitPose], ["dayNight", dayNightPose]] as const) {
    let worstY = 0, worstX = 0, minDist = Infinity;
    for (let i = 0; i <= 40; i++) {
      const pose = fn(frame, aspect, 0.6, i / 40);
      const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 500);
      cam.position.copy(pose.position); cam.lookAt(pose.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      for (const c of corners) { const p = c.clone().project(cam); worstY = Math.max(worstY, Math.abs(p.y)); worstX = Math.max(worstX, Math.abs(p.x)); }
      minDist = Math.min(minDist, pose.position.distanceTo(pose.target));
    }
    // Tall frames may crop the sides a little on purpose; height must always fit.
    const xLimit = aspect < 0.7 ? 1.35 : 1.02;
    check(`${f.id} ${name}: house fits vertically`, worstY <= 1.0, `max |y| ${worstY.toFixed(2)}`);
    check(`${f.id} ${name}: sides fit (tall frames may crop slightly)`, worstX <= xLimit, `max |x| ${worstX.toFixed(2)}`);
    check(`${f.id} ${name}: house fills a good part of the frame`, worstY >= 0.35 || worstX >= 0.55, `y ${worstY.toFixed(2)} x ${worstX.toFixed(2)}`);
    check(`${f.id} ${name}: camera stays outside the house`, minDist > 9, minDist.toFixed(1));
  }
}
// Motion blur sub-frames
{
  const mid = motionBlurTimes(100, 301);
  check("motion blur takes the configured samples", mid.length === MOTION_BLUR_SAMPLES);
  const centre = mid.reduce((a, b) => a + b, 0) / mid.length;
  check("motion blur is centred on the frame", Math.abs(centre - 100 / 300) < 1e-9, centre.toFixed(5));
  check("motion blur spans half a frame", Math.abs((mid[mid.length - 1] - mid[0]) * 300 - 0.5) < 1e-9);
  check("motion blur times rise", mid.every((t, i) => i === 0 || t > mid[i - 1]));
  const first = motionBlurTimes(0, 301);
  const last = motionBlurTimes(300, 301);
  check("motion blur stays inside the shot", first[0] === 0 && last[last.length - 1] === 1);
  check("single-frame shot does not blur", motionBlurTimes(0, 1).length === 1);
}
check("tall frames use a wider lens", fovForAspect(9 / 16) > fovForAspect(16 / 9));

console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
process.exit(fails ? 1 : 0);
