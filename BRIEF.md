# FURNACE NINE: THE GLASSMAKER'S NIGHT SHIFT

Tagline: Shape the heat. Save the light.

## Role and objective

Act as a senior creative technologist, technical artist, Three.js engineer and interactive-experience designer. Build a complete, original, production-quality interactive 3D experience called FURNACE NINE.

Create a cinematic glassblowing hotshop at night. The visitor should be able to gather molten glass, rotate it on a blowpipe, inflate it, manipulate its shape with traditional tools, reheat it, finish it and place the completed vessel into an annealing kiln. The central glass object must genuinely change geometry and appearance in response to the visitor's actions.

This is not a static 3D viewer, a generic workshop landing page or a collection of disconnected effects. It must feel like a complete interactive craft experience with a distinctive visual identity and a meaningful beginning, middle and end.

Implement the application fully rather than stopping at a plan or prototype. Make independent technical and artistic decisions where necessary.

## 1. Quality reference and originality

Use Artificial Analysis AA-3D v2.0 as a quality reference. Its evaluation categories are form, animation, simulation, behaviour, look, interaction and grounding. Its methodology distinguishes technical rendering eligibility from actual human preference: a scene can render successfully and still be visually or functionally unimpressive.

Deliver a strong result in all seven categories. Build the environment and principal objects yourself using procedural geometry, original shaders and locally generated textures. Do not copy an AA-3D task, another model's generation or an existing portfolio project.

The creative direction must remain distinct from architectural dioramas, underwater expeditions, space simulations, flight simulators, industrial rail yards, living terrariums, glowing creatures and mechanical watchmaking.

## 2. Scene and art direction

Build a fully modelled, spatially convincing traditional glassblowing hotshop, viewed at night. Use a cinematic wide composition with the main workbench and glowing glass vessel in the foreground, a large arched melting furnace towards the left rear, a reheating furnace near the central work area and a long annealing kiln on the right.

Include a coherent collection of workshop details:

- Refractory brick furnace walls, soot-darkened arches, fire-resistant flooring and worn concrete.
- A glassblower's bench with two parallel steel rails, a marver (flat shaping surface) and a rotating blowpipe.
- A working melting furnace and smaller reheating opening, with visible flame, hot interior and glowing refractory surfaces.
- An annealing lehr with a controllable door and illuminated interior.
- Shears, jacks, wooden blocks, paddles, metal tongs, a pontil and other recognisable glassmaking tools.
- Tool racks, metal shelves, discarded glass fragments, cooling marks, work surfaces, buckets and subtle workshop clutter.
- A rear window revealing a deep blue night sky, providing a cool visual contrast to the warm firelight.

Keep the space art-directed rather than randomly populated. Every object should reinforce scale, material, depth or craft. The hero object must remain visible and readable throughout the experience.

Use a sophisticated palette: charcoal, oxidised iron, warm refractory brick, dark timber, furnace orange, molten amber and restrained cool blue. The interface should use the same visual language, with warm cream typography, fine technical labels and ember-coloured accents.

Create clear foreground, middle-ground and background layers. Use realistic proportions and purposeful composition. The first view should immediately communicate that this is a functioning glassmaking workshop.

## 3. The hero object: procedural glass vessel

The primary achievement is a beautiful, continuously editable glass vessel attached to the end of a horizontal blowpipe.

Create the vessel procedurally using a custom lathed or revolved BufferGeometry. Model both its exterior and interior surfaces, including realistic wall thickness, a visible rim, neck, shoulder and base. Generate the surface from an editable profile of control points.

Use approximately 64-96 radial segments and 24-48 profile samples initially. Keep topology stable and update position attributes efficiently when the profile changes. Recompute normals correctly. Avoid allocating an entirely new geometry every animation frame.

Support multiple recognisable forms: rounded bottle, narrow-necked vase, bulbous vessel and elongated artisan form. These must be genuine geometry changes, not merely changes in scale.

The glass should transition visually as it cools. While hot, it glows orange and yellow with an intense emissive core. As it cools, the glow fades and the material becomes more transparent and reflective, revealing its selected tint.

Provide amber, cobalt-blue and sea-green glass palettes. Preserve the finished vessel's shape and colour when it enters the gallery.

## 4. Craft simulation and meaningful interactions

Implement a deterministic, physically-inspired simulation. Do not pretend to provide industrially accurate computational fluid dynamics or finite-element glass modelling. The model should instead use understandable, consistent rules that produce convincing visual responses.

Maintain a simulation state containing glass temperature and a derived workability or viscosity value; blow pressure, vessel profile and current shape parameters; blowpipe rotation speed and workpiece orientation; selected shaping tool and interaction state; current craft stage and annealing progress.

Use temperature to control how readily the vessel deforms. Hot glass should be responsive; cooling glass should resist manipulation. Reheating must restore workability. Blow pressure should inflate the hollow profile, while rotation maintains a consistent symmetrical form.

Provide actual geometry-changing tools. A wooden block should smooth or compress the hot form; jacks should narrow a selected region; shears should allow a simple finishing operation. Let the pointer identify a meaningful height or region along the vessel, and apply shaping to nearby profile control points. Clamp parameters to prevent invalid geometry or self-intersections.

The blowpipe should rotate and move convincingly along the workbench rails. Animate the furnace glow, fire, smoke, sparks and heat shimmer. Tools should move when operated. Buttons and sliders must change real simulation variables or trigger visible scene actions.

Build a guided craft sequence:

1. Gather: take a glowing molten gather from the furnace onto the blowpipe.
2. Centre: rotate and work the gather on the marver.
3. Blow: apply pressure to inflate the vessel.
4. Shape: select and use tools to create a distinctive profile.
5. Reheat: return the workpiece to the glory hole when it becomes too stiff.
6. Finish: refine the neck and opening, then transfer the finished workpiece from the pipe.
7. Anneal: place it inside the lehr and watch it cool.
8. Reveal: display the finished piece on the specimen shelf with its shape, colour and craft statistics.

Each stage must provide clear visual feedback and a meaningful user action. Include a reset option and a free-exploration mode so visitors can experiment without following the sequence.

## 5. Camera, environment and visual effects

Provide smooth, damped camera movement with selectable views: Workshop Overview, Furnace Interior, Shaping Bench, Annealing Kiln and Finished Gallery. Support orbit, zoom, pan, reset and smooth transitions. Clamp camera movement to prevent disorienting movement or clipping through important geometry.

Add detailed PBR materials for refractory brick, cast iron, worn steel, timber, soot, concrete and glass. Generate local procedural textures for brick variation, roughness, scratches, soot and wood grain.

The glass requires special attention. Use MeshPhysicalMaterial with transmission, appropriate index of refraction, thickness, low roughness and colour-dependent attenuation. Supply a convincing environment map so the glass reflects the workshop and responds to the camera. Use a deliberate fallback shader or material treatment on devices where expensive transmission is impractical.

Light the space with a strong warm furnace source, a secondary orange reheating glow, restrained practical lights and cool blue exterior illumination. Use flickering light intensity, soft contact shadows and selective bloom around the hottest surfaces. Add subtle reflections on the workbench and floor. Use controlled particle systems for sparks, floating dust and rising smoke. Pool particles and cap their counts. Heat shimmer should be subtle and localised around the furnace. Avoid excessive bloom, fog or post-processing that obscures the actual geometry.

## 6. Interface and user experience

The canvas should dominate the screen. Present a refined workshop interface with a compact title area, craft-stage indicator, tool selector, camera presets and a contextual control panel.

Provide working controls for temperature, blow pressure, rotation speed, tool selection, glass colour, animation pause, camera reset, sound mute and guided/free mode. Display meaningful readings for temperature, workability, pressure and craft progress.

Clicking an important object should focus the camera and open a concise contextual information panel. The furnace, blowpipe, shaping tools, vessel and annealing kiln should each be inspectable.

Use desktop pointer interactions and keyboard equivalents. Include sensible shortcuts, such as Space for blowing or confirming the active action, A/D for rotation adjustment, and Escape to exit inspection. Do not allow shortcuts to trigger while typing in inputs.

On mobile, adapt controls into a bottom drawer or compact tool rail, use large touch targets, support one-finger orbit and pinch zoom, and keep the glass object visible. Do not simply shrink the desktop interface.

## 7. Preferred technical architecture

Use Vite, React 19, TypeScript in strict mode, Three.js, React Three Fiber and Drei. Use Zustand for application and simulation state. Do not introduce physics dependencies merely for appearance.

Separate the code into clear modules: `scene/`, `simulation/`, `geometry/`, `materials/`, `effects/`, `ui/`, `state/`, `tests/`.

Keep simulation mathematics in pure TypeScript modules wherever possible. Use a fixed or clamped simulation timestep and handle large frame deltas safely. Do not use React state updates for every animation frame. Drive continuous animation through `useFrame` and mutable Three.js references.

Persist completed specimens locally where practical. Support exporting a finished vessel's profile and metadata as validated JSON, and restoring it safely. A shareable URL containing a bounded shape configuration is a useful optional feature.

## 8. Performance, resilience and accessibility

Target smooth 60 FPS on a capable desktop and at least 30 FPS on representative mobile hardware. Use instanced meshes and merged static geometry for repeated environmental details. Limit draw calls, shadow-casting lights, texture memory and particle counts. Cap device pixel ratio adaptively, with a lower mobile ceiling. Use lower-cost effects when performance drops.

Render the first usable scene quickly; do not hide the environment behind an unnecessary elaborate loading screen. The experience must not require an account, backend or external runtime API. Generate assets locally or bundle them. Do not depend on image CDNs or remote 3D asset services.

Add an error boundary, WebGL capability check, graceful unsupported-device screen and a fallback rendering quality mode. Respect `prefers-reduced-motion`; provide a way to pause motion and mute sound. Ensure visible focus states, labelled controls, keyboard access and adequate contrast.

## 9. Development sequence

1. Establish the application, strict TypeScript configuration, responsive shell and a working Three.js canvas.
2. Construct the complete workshop environment and establish the final camera composition.
3. Implement the procedural hollow vessel and stable geometry updates.
4. Build the temperature, pressure, rotation and shaping simulation.
5. Add the complete guided glassmaking sequence and functional tools.
6. Develop glass materials, environment reflections, furnace lighting and atmospheric effects.
7. Build camera presets, object inspection, gallery, responsive controls and accessibility.
8. Add tests, performance adaptation, documentation and production deployment.

Do not spend all development time on the interface before the central 3D scene is convincing. Establish the workshop and hero vessel early, then refine both continuously.

## 10. Mandatory visual and functional QA

Visual inspection is an essential development requirement. Run the application in a real browser using Playwright or an equivalent browser tool. Capture and inspect screenshots at 1440x900, 1280x720 and 390x844. After the first complete scene, perform at least three deliberate visual refinement cycles. In each cycle, inspect the scene, identify specific weaknesses in composition, materials, proportions, lighting, glass appearance, readability or interaction feedback, make targeted changes, and inspect again.

Test the complete guided workflow from gathering glass through annealing. Verify that pressure changes the vessel, tools modify its geometry, temperature affects workability, reheating restores it, and the finished specimen remains visible in the gallery. Test camera movement, reset, keyboard controls, mobile touch interactions, reduced motion, resize, reload and invalid imported shape data.

Run and pass the available lint, typecheck, unit tests, end-to-end tests and production build. Inspect browser console errors, failed network requests, WebGL shader errors and performance statistics. Confirm the initial scene is nonblank and interactive. Fix defects rather than documenting avoidable failures.

## 11. GitHub, documentation and Vercel

Publish the finished project as a new repository under `devtechedge`, with the proposed repository name `furnace-nine-glassworks`. Check that this exact repository does not already exist before creating it. If it does, choose a clearly distinct alternative; never overwrite or modify an existing repository.

Use the connected GitHub integration or authenticated CLI where available. Create a clean `main` branch, meaningful commits, a comprehensive README, MIT license, architecture notes, controls documentation, screenshots captured from the actual running application, and a GitHub Actions workflow for automated verification.

Deploy through the connected Vercel account, linking the new repository. Choose the correct personal/team scope deliberately. Configure the production build settings and verify the deployment using its actual production URL. If an authentication or permission step requires human approval, request it instead of bypassing it.

Never place access tokens, API keys or credentials in source code, commits or screenshots. No backend secrets should be necessary for this application.

The README must explain the experience, stack, simulation model, procedural geometry, controls, architecture, performance decisions, testing commands, asset provenance and deployment status.

## Final acceptance criteria

- The workshop is a richly detailed, coherent interactive 3D environment.
- The glass vessel is original procedural geometry and changes shape through real user actions.
- Heat, pressure, rotation, tools, reheating and annealing produce visible, consistent consequences.
- Glass optics, furnace lighting and environmental materials are convincing and visually coherent.
- Every visible control performs its advertised function.
- Desktop and mobile layouts work without broken interaction or horizontal overflow.
- The application passes automated checks and has been visually inspected and refined in a browser.
- A successful production build and working Vercel production URL have both been verified.
- The new GitHub repository and README accurately describe the finished implementation.

Do not claim an AA-3D score, ranking or benchmark certification. The benchmark is a quality reference, not a score this project can claim without an actual evaluation.

Prioritise the experience itself: the molten gather, the changing vessel, the furnace light and the transformation of hot glass into a finished object must be memorable within the first few seconds.
