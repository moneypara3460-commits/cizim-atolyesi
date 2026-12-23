# Command guide

You can get something done in Çizim Atölyesi in two ways: **buttons** and **typed commands**. This page lists the commands and what they do.
Type a task in the box at the top (e.g. *hole*, *chamfer*, *G-code*, *notch*): matching rows stay, the rest is hidden.

## How do I give commands on the phone?

| Way | How | When |
|---|---|---|
| Command search | In Machinery the **magnifier** (🔍) at the top. Type the name of the task and choose from the list. | The fastest way when you do not know where a button is |
| Voice command | ☰ menu → **Voice command**. The phone starts listening; say the command. | When your hands are busy (Turkish only for now) |
| 2D command line | In the 2D drawing screen type a letter or digit; the command line opens below the drawing area, **Enter** runs it. | Dimensioned drawing the AutoCAD way |
| Keyboard | If a keyboard is connected to the phone or tablet, **?** or **F1** opens the key list. | Working fast like on a desktop |

Turkish and English command names do the same thing (e.g. **BOX** = **KUTU**). Upper and lower case do not matter.

## Voice commands (Machinery section)

Voice commands currently understand **only Turkish**. Numbers are taken as millimeters.

| Say | Meaning |
|---|---|
| "kutu ekle" · "silindir ekle" · "küre ekle" | Add a box · cylinder · sphere |
| "on milimetre delik aç" | Cut a 10 mm hole in the selected part |
| "genişliği seksen yap" | Set the width of the selected part to 80 |
| "kırk beş derece döndür" | Rotate by 45 degrees |
| "sığdır" · "geri al" · "kaydet" | Fit · undo · save |

On first use the phone may ask for microphone or Google speech recognition permission; you need to allow it.

## All commands and keys

All typed commands and keyboard keys by section. The keys are fixed and the same for everyone.

## 1. 2D drawing (AutoCAD style)

While the 2D drawing screen is open the keyboard belongs to it. The 3D shortcuts (B, C, Delete…) do not work at that time.

**Command line:** When you type a letter or digit the command line opens below the drawing area. **Enter** or **Space** runs it.
**Empty Enter** ends the running command; if there is none it repeats the last command. **Esc** cancels first what you typed, then the command and the selection.
What you type in a text field (X, Y, length…) does not count as a command.

| Command | Task |
|---|---|
| L | Line (chain) |
| C | Circle |
| A | Three-point arc |
| REC | Rectangle |
| DIM, DLI | Linear dimension |
| DRA, DDI | Diameter / radius dimension |
| DAN | Angle dimension |
| H | Hatch |
| T, DT, MT | Text |
| SEL | Select |
| TR | Trim |
| EX | Extend |
| O | Offset |
| F | Corner fillet |
| M | Move |
| CO, CP | Copy |
| RO | Rotate |
| MI | Mirror |
| AR | Array |
| SC | Scale |
| OV | Set dimension (stretch) |
| E | Delete |
| U | Undo |
| REDO | Redo |
| Z, ZE | Fit to screen |
| OS | Endpoint snap on / off |
| ORTHO | Ortho drawing on / off |
| ALL | Select all |
| 3D | Turn closed shapes into a 3D part |
| DXF | Save DXF |
| OPEN | Open DXF |
| CLOSE | Close the 2D screen |

**Entering points and values** (while a command waits for a point or number):

| Input | Meaning | Example |
|---|---|---|
| `X,Y` | Absolute point | `0,0` · `100,50` |
| `@dX,dY` | Relative to the last point | `@100,50` (width × height for a rectangle) |
| `L<angle` · `@L<angle` | Length L from the last point, angle in degrees (counterclockwise +) | `@30<90` |
| `L` (single number) | Line / move / copy: L mm in the cursor direction (direct distance; without a cursor the direction in the angle field) | `40` |
| number | Circle: diameter · Offset: distance · Fillet: radius · Rotate: angle · Scale: true length or factor · Set dimension: dimension · Text: height · Hatch: angle | `20` |
| `R5` | Circle radius | `R5` |
| `Ø12`, `D12` | Diameter | `Ø12` |

`2,5` means the point (2, 5) where a point is expected, and the number 2.5 where a number is expected (circle diameter, offset, angle…). Use a dot for decimals: `2.5`.

**Keys:**

| Key | Task |
|---|---|
| Enter, Space | Run the command line · if empty finish / repeat the last command |
| Esc | Cancel what you typed, then the command and the selection |
| Backspace | Delete one character from the command line |
| Delete | Delete the selection |
| Ctrl+Z · Ctrl+Y, Ctrl+Shift+Z | Undo · redo |
| Ctrl+A | Select all |
| Ctrl+S | Save DXF |
| F3 | Endpoint snap on / off |
| F8 | Ortho drawing on / off |
| ? | Show the command list |
| Mouse wheel | Zoom in / out |

On a Mac Cmd works instead of Ctrl. On a desktop the line to be drawn is previewed as the mouse moves; direct distance input uses this cursor direction.

## 2. 3D (Machinery section)

The keys work while the drawing area is selected (first tap / click the 3D area once). Typed commands go into the Ctrl+K palette.

| Key | Task |
|---|---|
| B · C · S · K | Add box · cylinder · sphere · cone |
| Delete | Delete the selected part |
| Ctrl+D | Duplicate the selected part |
| H | Hide / show the selected part |
| M | Measuring tool on / off |
| 1 · 2 · 3 · 4 | Front · top · side · isometric view |
| F | Fit the model to the screen |
| PageDown · PageUp | Next · previous tab |
| Esc | Close measuring, then clear the selection |
| Ctrl+Z · Ctrl+Y | Undo · redo |
| Ctrl+S | Save the project |
| Ctrl+K | Command palette |

| Command | Task | Example |
|---|---|---|
| BOX [W D H] | Box | `BOX 100 50 30` |
| CYLINDER · SPHERE · CONE | Add a part | `CYLINDER` |
| 2D · EXTRUDE | 2D drawing screen | `2D` |
| MOVE X Y Z | Move (mm) | `MOVE 10 0 -5` |
| ROTATE axis angle | Rotate | `ROTATE Z 90` |
| HOLE diameter | Through hole in the center | `HOLE 10` |
| CHAMFER [size] · FILLET [R] | On the selected edges | `CHAMFER 2` |
| SHELL [thickness] | Hollow out | `SHELL 2` |
| DUPLICATE | Copy | `DUPLICATE` |
| MIRROR X\|Z | Mirror copy | `MIRROR X` |
| ARRAY n dX dY dZ | Linear pattern | `ARRAY 4 40 0 0` |
| POLAR ARRAY n [angle] | Circular pattern | `POLAR ARRAY 6 360` |
| HIDE | Hide / show | `HIDE` |
| CUT · UNION | Make the part a cut or solid | `CUT` |
| MEASURE | Measuring tool | `MEASURE` |
| SECTION [X\|Y\|Z] | Section on / off | `SECTION X` |
| UNITS MM\|CM | Units | `UNITS CM` |
| DELETE, UNDO, REDO, FIT, SAVE | Edit | `SAVE` |

## 3. Manufacturing, analysis and export (Machinery section)

The command opens the related tab and presses the real button there (same result as pressing it by hand). If a preparation step is missing it tells you what to do.

| Key | Task |
|---|---|
| Ctrl+P | Technical drawing PDF |
| Ctrl+E | Export STEP |
| Ctrl+G | G-code of the active CNC mode |
| F9 | Run in the current tab: Solve analysis · Future strength test · CNC toolpath · Manufacturing check · Assembly plan analysis · Verify B-Rep |

**Tools (single letter, while the drawing area is selected; not in a text field):**

| Key | Task |
|---|---|
| U | Product Catalog (bolts, nuts, washers, bearings, steel profiles, pins, retaining rings, keys, O-rings) |
| E | Machine elements (motor, gearbox, bearing unit, aluminium profile, feet, casters) |
| T | Phone ruler (opens in the last used tab) |
| R | Vibration measurement (resonance hunter) |
| D | Chatter listener |
| I | Work order PDF |
| P | Mistake-proofing check (poka-yoke), in the Assembly plan tab |
| V | Assembly video (the assembly sequence is made first if missing) |
| Shift+K | Assembly booklet PDF (the assembly sequence is made first if missing) |
| A | Describe the motion (Mechatronics) |
| G | Fit at temperature (Mechatronics › Mechanisms) |

In the technical drawing screen: **Esc** close · **Ctrl+P** PDF · **Ctrl+Shift+P** PNG · **Z** zoom in / out · **K** section ↔ isometric.

| Command | Task |
|---|---|
| DRAWING · DRAWING PDF | Open the technical drawing · download PDF |
| EXPORT STEP · EXPORT STL · EXPORT 3MF | Export |
| BOM | Part list CSV |
| TOOLPATH · GCODE · CNC SIM · JOB SHEET · LATHE | CNC |
| MESH · SOLVE · FEA REPORT | Engineering analysis |
| STRENGTH TEST · VIBRATION TEST · THERMAL TEST | Virtual tests (Future tab) |
| VALIDATE | Build and verify with OCCT |
| DFM · CUT LIST | Manufacturing check · cutting plan |
| MFG REPORT · WEIGHT REPORT · COST REPORT · WELD REPORT · ASSEMBLY REPORT · MECHATRONICS REPORT | PDF reports |
| CATALOG · MACHINE ELEMENTS · RULER · RESONANCE · CHATTER · WORK ORDER | Tools |
| ASSEMBLY BOOKLET · ASSEMBLY VIDEO · POKA-YOKE | Assembly plan |
| DESCRIBE MOTION · THERMAL FIT | Mechatronics |
| RUN | Same as F9 |

## 4. Textile & Fashion

The top screen gets the keys (3D view → knitting chart → marker → pattern → flat drawing → project page). In a text field letters are text; Esc leaves the field.

**Project page:** 1–9 tab · PageDown / PageUp next / previous tab · Ctrl+S save · Ctrl+E export the project (JSON).

**Flat drawing:** V select · L line · E curve · N point · D dimension · T text · K detail · Enter finish the shape · Shift+Enter finish closed · Backspace undo the last point · Delete delete · Ctrl+D mirror copy · F fit · 1–9 view · Ctrl+Z / Ctrl+Y · Ctrl+S · Ctrl+P PDF · Ctrl+Shift+P PNG · Esc cancel → select → close.

**Pattern:** V select · C notch · P dart · I mark · B split · M join · N new piece · E match seam · R rotate · H flip · Ctrl+D duplicate · Delete delete · Enter finish the new piece / seam matching · Backspace undo the last point · F fit · Ctrl+Z / Ctrl+Y · Ctrl+S · Ctrl+P PDF · Ctrl+Shift+P SVG · Esc cancel → select → close.

**Marker:** A place automatically · R rotate the selected piece · Ctrl+S save the marker · Ctrl+P PDF · Ctrl+Shift+P SVG · Esc close.

**Knitting chart:** B paint · D fill area · T repeat area · S row information · H pan · F fit · 1–9 choose stitch · Ctrl+Z / Ctrl+Y · Ctrl+S · Ctrl+P PDF · Ctrl+Shift+P PNG · Esc close.

**3D view:** Esc close.

## 5. Footwear Pattern Room

**Pages:** 1 My projects · 2 New project · 3 Stampa Workshop · 4 Upper Parts · 5 Material · 6 Files · 7 Export · 8 Settings · PageDown / PageUp next / previous page · Ctrl+S save · Ctrl+Z / Ctrl+Y undo / redo.

**Stampa drawing screen (tools):** V select · L line · E curve · B bezier · S freehand · N add point · X delete point · K split · J join · G edge start · C notch · M overlap point · H hole · A accessory · R reference · D dimension · T text (part tools work only while a part is being edited).

**Stampa drawing screen (operations):** P new upper part · Ctrl+D copy the part · Enter finish the line · Shift+Enter close the line · Delete delete the selection · Esc cancel → select · F center · + / − zoom in / out · Ctrl+Z / Ctrl+Y.
While the drawing area (canvas) is selected Esc, Enter, Delete / Backspace and Ctrl+Z work the way that screen defines them.

## 6. Help screen

**?** or **F1** (outside a text field): all keys and commands of the current section (the section of the open screen comes first). The search box filters by name, command and key. **Esc** closes it.
While help is open the screen below gets no keys. In Machinery typing **SHORTCUTS** in the palette opens it too.

**The keys are fixed.** Users cannot change them: everyone works with the same keys, so the guide and support apply to every user.
