# Realistic 3D Vehicle Models — Attribution

All vehicle `.glb` assets in this directory are bundled locally for 100% offline WebGL rendering inside BuildReal 3D (`src/components/three/VehicleManager.tsx`).

| File | Category | Model | Author / Source | License |
| --- | --- | --- | --- | --- |
| `luxury.glb` | Luxury / Coupe | Ferrari 458 Italia | vicent091036 via official Three.js examples (`mrdoob/three.js` `examples/models/gltf/ferrari.glb`) | MIT (Three.js examples) / CC BY 4.0 — verify for commercial redistribution |
| `sedan.glb` | Sedan | Tesla Model 3 (2018) | Ameer Studio (`uchiha.321abc`) via `ahnuchen/auto-atlas` | CC BY 4.0 |
| `suv.glb` | SUV | Rally-Raid SUV Concept | `drcollect/collect-cars` (`models/rally.glb`) | CC BY 4.0 |
| `hatchback.glb` | Hatchback / Compact | BMW M3 E30 (1986–1991) | Martin Trafas (`TinoD2`) via `ahnuchen/auto-atlas` | CC BY 4.0 |

## Compression & Decoding
- **Draco** (`KHR_draco_mesh_compression`): decoded offline using Three.js's local decoder copied into `public/draco/` by `scripts/copy-pdf-worker.mjs`.
- **Meshopt** (`EXT_meshopt_compression`): decoded offline using Three.js's built-in `MeshoptDecoder`.
- No external CDN requests are made at runtime.

> Please verify individual model license terms and trademark guidelines before commercial redistribution.
