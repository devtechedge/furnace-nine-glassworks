# Controls

Everything in the hotshop can be driven with pointer, keyboard or touch. The
primary action contextually gathers, centres, blows, reheats, anneals or starts
the next piece depending on the current stage.

## Appearance

The sun and moon button at the far right of the top bar switches between the
default warm night palette and a cool titanium-silver light palette. It works
on desktop and phone, keeps a 36 px target on narrow screens, and shows a sun
while dark and a moon while light. The action label names the destination
("Switch to light mode" or "Switch to dark mode"). The choice is stored under
`furnace-nine:theme:v1` and applied before first paint on reload.

Scrolling panes use overlay scrollbars that stay transparent until the pointer
is over that pane or keyboard focus enters it. Touch devices keep their native
scrollbars.

## Desktop pointer and keyboard

| Input | Action |
| --- | --- |
| Click or press `Space` | Primary action for the current stage. While shaping, applies the selected tool at the aim height. Tap toggles anneal speed or starts a new piece after a reveal. |
| Press and hold pointer or `Space` | Blow while in the blow stage, roll the gather on the marver during centre, or repeat held tool passes with the pointer while shaping. |
| `A` / `D` | Slow down or speed up pipe rotation by `6 rpm` steps within `0` to `110 rpm`. |
| `1` to `5` | Select Wood block, Jacks, Shears, Paddle or Marver. |
| `C` | Cycle through camera presets. |
| `G` | Open or close the specimen gallery. |
| `P` | Pause or resume the simulation. |
| `M` | Mute or unmute sound. |
| `H` | Open or close this help panel. |
| `Esc` | Close the topmost panel, help, gallery drawer or inspection card. |

Gameplay shortcuts are ignored while typing in a text field, textarea, select,
contenteditable element or search input, so pasting JSON or renaming a piece
never triggers a gather or a tool pass. While help or the gallery drawer is
open, only panel keys (`Esc`, `M`, `H`, `G`) respond.

### Pointer and camera

| Gesture | Action |
| --- | --- |
| Drag with left mouse | Orbit the camera around the current target. |
| Wheel | Zoom within the clamped distance range. |
| Drag with right mouse or shift + drag | Pan across the workshop. |
| Scroll wheel on the dock | Not used; use the camera buttons or `C`. |
| Move pointer over the vessel | Show the aim marker at that height on the vessel. |
| Click the vessel | Apply the selected tool at the aim height, or inspect the vessel when the selected tool cannot act. |
| Click workshop objects | Inspect the furnace, glory hole, blowpipe, tool wall, vessel, annealing lehr or specimen shelf. |
| Click "Reset view" | Ease back to the active camera preset. |

## Touch layout

| Gesture | Action |
| --- | --- |
| Tap the primary action | Gather, centre assist, anneal speed toggle or start the next piece. |
| Press and hold the primary action | Hold to blow during the blow stage, roll the gather while centring, or repeat tool passes at the aim marker. |
| One finger drag on the canvas | Orbit. |
| Two finger pinch and drag | Zoom and pan. |
| Camera chips | Switch between Overview, Furnace, Bench, Lehr and Gallery. |
| Sheet chevron | Expand or collapse the bottom sheet. |
| Sheet tabs | Stage, Tools, Controls and Readings. |
| Tap tool buttons | Select one of the five tools. |
| Tap a shelf vessel or scene object | Focus and inspect it. |

The sheet header always keeps the primary action visible, and the sheet opens
automatically on the reveal so the new piece and its next actions are in reach.

## Guided stages

| Stage | What to do | Completes when |
| --- | --- | --- |
| 01 Gather | Press the primary action to take a gather from Furnace Nine. | The `2.6 s` gather finishes and the glass is on the pipe. |
| 02 Centre | Hold the primary action to roll the gather on the steel marver while the pipe spins. | Centring progress reaches `100%`. Keep rotation at or above `34 rpm`. |
| 03 Blow | Hold the primary action to blow air through the pipe. | Fill reaches at least `68%` of the selected form envelope. |
| 04 Shape | Select tools and apply at least three passes at the aim marker, using at least two distinct tools. | Three shape passes with two tools are recorded. |
| 05 Reheat | Return the vessel to the glory hole when it cools and stiffens. | The `2.8 s` reheat finishes. |
| 06 Finish | Narrow the neck with jacks and tidy the rim with shears, then transfer the vessel. | Neck ratio is `0.72` or less with at least one pass since reheat, then the transfer completes. |
| 07 Anneal | Run the lehr cycle at `1x` (`30 s`) or switch to `4x` (`7.5 s`). | Annealing progress reaches `100%`. |
| 08 Reveal | The vessel is saved to the specimen shelf. Inspect, share, export or start a new piece. | Next gather begins a fresh piece. |

The primary action button always names the next action and shows whether it is
a tap or a press-and-hold.

## Free bench

Switch to **Free bench** in the top bar (or Guided shift to return). Every
gather, tool pass, reheat and transfer is unlocked, the bench action card
offers Gather, Reheat, Transfer and New piece buttons, and the primary action
follows the glass state:

- Empty pipe: gather glass.
- Hot gathered glass: hold to blow.
- Annealed or annealing piece: toggle fast anneal while cooling, or start a new
  piece once revealed.
- After a reveal: start a new piece and return to the bench camera.

## Tools

| Tool | Key | What it does |
| --- | --- | --- |
| Wood block | `1` | Rounds and smooths the belly around the aim height. |
| Jacks | `2` | Pinches a narrower neck and draws the shoulder up. |
| Shears | `3` | Trims and tidies the lip and rim. |
| Paddle | `4` | Widens and flattens one band of the profile. |
| Marver | `5` | Centres the gather on the steel plate and sets the base. |

Cooling glass resists tools. If a pass is rejected, reheat at the glory hole
and try again. Tool passes also cost a little heat (`8` to `19 °C` each), so
working the glass is always a balance between shaping and keeping it warm.

## Craft controls and readings

- **Intended form:** Rounded bottle, Narrow-necked vase, Bulbous vessel or
  Elongated artisan form. Changing form while the pipe is empty selects the
  target envelope; changing colour after a piece is finished prompts for a new
  piece.
- **Glass colour:** Amber, Cobalt or Sea green. The tint feeds the hero glass
  material and is saved with the finished specimen.
- **Blow pressure:** target pressure from `0` to `12 kPa`. Higher pressure
  inflates faster, each form responds differently.
- **Pipe rotation:** `0` to `110 rpm`. Steady rotation above about `34 rpm`
  keeps the vessel symmetrical. `A` and `D` nudge it in `6 rpm` steps.
- **Readings:** glass temperature, workability label, fill percent, symmetry,
  pressure, spin, neck/belly ratio, volume in millilitres, projected score and
  grade, stage progress, frame rate and the active quality tier.

## Gallery and sharing

Open the **Specimen gallery** from the shelf icon in the top bar or with `G`.

- **View on shelf** closes the drawer and eases the camera to a close pose on
  that piece, even while the piece is on the shelf.
- **Share** copies a link whose `?piece=` token holds only the bounded shape
  configuration. Opening a valid link restores the piece to the shelf with a
  "Shared piece restored" toast and removes the token from the address bar.
  Invalid links warn and start clean.
- **JSON** downloads one specimen; **Export all** downloads the whole archive.
- **Import file** and **Paste JSON** validate every field before saving. Errors
  name the offending specimen and field.
- **Delete** removes one piece; **Clear local gallery** in Help settings clears
  the archive after confirmation.
- **Help panel:** quality tier selector (high, medium, low), sound mute, clear
  gallery and the full reference list.
