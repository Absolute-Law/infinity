# ICE Animated Logo - Enhanced 100-Draw Reference

## Architecture Overview

Total draw operations per frame: **~100**
- 5 depth layers x 18 curves = 90 depth strokes
- 18 surface strokes (main curves)
- 18 highlight strokes (ICE letters + brackets)
- 18 specular light fills (ICE letters)
- 18 start-point dot fills (radial gradient)
- 18 end-point dot fills (radial gradient)
- 18 glow halo fills (ICE letters)
- 18 inner shine fills (ICE letters)
- 1 background bloom fill
- **Total: ~100+ draw operations per frame**

---

## Phase Timing (PHASE = 8 seconds)

```
pos = (t % 8) / 8

[0.000 - 0.375] → morphT = 0, isStill = true    (3.0s hexagon still)
[0.375 - 0.500] → morphT = ease(transition)      (1.0s morph to ICE)
[0.500 - 0.875] → morphT = 1, isStill = true     (3.0s ICE still)
[0.875 - 1.000] → morphT = ease(transition back)  (1.0s morph to hexagon)
```

Easing function: cubic ease-in-out
```typescript
function ease(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
```

---

## Shape Definitions

### Hexagon Shape (getLogo) - 18 curves
```typescript
N = 18 curves total

Curves 0-5:   Outer hexagon edges (6 sides)
Curves 6-11:  Center to mid-points (6 spokes)
Curves 12-17: Mid-points to outer vertices (6 connectors)

Parameters:
  r1 = sc * 0.95        (outer radius)
  r2 = r1 * 0.5         (inner radius)
  hexPt offset = -PI/2  (top vertex at 12 o'clock)
  inner offset = PI/6   (30-degree rotation for inner ring)
```

### ICE Text Shape (getICE) - 18 curves
```typescript
N = 18 curves total

Unit: u = sc * 0.42
Height: H = sc * 0.65

Letter positions (x-axis):
  bx = cx - u * 3.6    (left bracket)
  iX = cx - u * 1.7    (letter I)
  cX = cx + u * 0.1    (letter C)
  eX = cx + u * 2.0    (letter E)
  sX = cx + u * 3.3    (slash)
  gx = cx + u * 4.1    (right bracket)

Curve assignments:
  [0]  Left bracket top:    (bx+u*0.65, y-H) → (bx, y)
  [1]  Left bracket bottom: (bx, y) → (bx+u*0.65, y+H)
  [2]  I vertical:          (iX, y-H) → (iX, y+H)
  [3]  I top serif:         (iX-u*0.25, y-H) → (iX+u*0.25, y-H)
  [4]  C top curve:         bezier (cX+u*0.55,y-H) → (cX-u*0.55,y) with controls
  [5]  C bottom curve:      bezier (cX-u*0.55,y) → (cX+u*0.55,y+H) with controls
  [6]  E vertical:          (eX-u*0.25, y-H) → (eX-u*0.25, y+H)
  [7]  E top bar:           (eX-u*0.25, y-H) → (eX+u*0.5, y-H)
  [8]  E middle bar:        (eX-u*0.25, y) → (eX+u*0.35, y)
  [9]  E bottom bar:        (eX-u*0.25, y+H) → (eX+u*0.5, y+H)
  [10] Slash:               (sX+u*0.2, y-H) → (sX-u*0.2, y+H)
  [11] Right bracket top:   (gx-u*0.65, y-H) → (gx, y)
  [12] Right bracket bottom:(gx, y) → (gx-u*0.65, y+H)
  [13] Top arc:             bezier connecting top of brackets
  [14] Bottom arc:          bezier connecting bottom of brackets
  [15] Left side bar:       (bx-u*0.3, y-H*0.6) → (bx-u*0.3, y+H*0.6)
  [16] Right side bar 1:    (gx+u*0.3, y-H*0.6) → (gx+u*0.3, y+H*0.6)
  [17] Right side bar 2:    (gx+u*0.45, y-H*0.5) → (gx+u*0.45, y+H*0.5)
```

### Curve Type Classification
```typescript
types[i]:
  2 = ICE letter  (curves 2-9)    → brightest, thickest, most effects
  1 = bracket     (curves 0-1, 10, 11-12) → medium brightness
  0 = decoration  (curves 13-17)  → subtle, thin
```

---

## Rendering Pipeline (100 draw operations)

### Layer 1-5: Depth Layers (5 layers x 18 curves = 90 strokes)

```typescript
depthLayers = 5;
depthSpacing = lerp(3.0, 4.5, morphT);

for (layer = 5; layer >= 1; layer--) {
  layerRatio = layer / 5;
  dxOff = lightAngle.x * layer * depthSpacing;  // lightAngle = {x:-0.4, y:-0.6}
  dyOff = lightAngle.y * layer * depthSpacing;

  for (i = 0..17) {
    // Alpha by type and depth
    baseAlpha:
      ICE:        lerp(0.7, 1.0, morphT)
      bracket:    lerp(0.4, 0.65, morphT)
      decoration: lerp(0.25, 0.45, morphT)

    depthAlpha = baseAlpha * (0.04 + layerRatio * 0.12);
    
    // Line width by type and depth
    baseLineWidth:
      ICE:        lerp(3.5, 6.5, morphT)
      bracket:    lerp(2.8, 4.5, morphT)
      decoration: lerp(1.8, 3.0, morphT)

    depthLineWidth = baseLineWidth * (0.4 + layerRatio * 0.5);

    // Colors (deeper = darker)
    layer 5: rgba(8, 30, 50, alpha)     // deepest, darkest
    layer 4: rgba(12, 45, 70, alpha)
    layer 3: rgba(15, 55, 90, alpha)
    layer 2: rgba(18, 65, 105, alpha)
    layer 1: rgba(20, 75, 115, alpha)   // shallowest depth

    // Draw offset curve
    strokeStyle = color;
    lineWidth = depthLineWidth;
    stroke(offsetCurve(curve, dxOff, dyOff));
  }
}
```

### Layer 6: Surface Strokes (18 main strokes)

```typescript
for (i = 0..17) {
  shimmer = 0.14 * sin(t * 2.5 + i * 0.8) * morphT;
  baseAlpha += 0.04 * sin(t * 0.5 + i);  // subtle per-curve variation

  // ICE letters: 5-stop linear gradient
  if (ICE) {
    topLight = 0.12 * sin(t * 0.8 + i * 0.5);
    gradient stops:
      0.0: rgba(45, 185, 218, baseAlpha * 0.85 + shimmer)
      0.3: rgba(85, 222, 245, min(1, baseAlpha + shimmer + topLight))
      0.5: rgba(135, 242, 255, min(1, baseAlpha + shimmer + 0.15))  // center highlight
      0.7: rgba(85, 222, 245, min(1, baseAlpha + shimmer + topLight * 0.5))
      1.0: rgba(38, 168, 198, baseAlpha * 0.8 + shimmer)
  }

  // Brackets: 3-stop linear gradient
  if (bracket) {
    gradient stops:
      0.0: rgba(62, 175, 212, baseAlpha + shimmer * 0.4)
      0.5: rgba(88, 205, 238, baseAlpha + shimmer * 0.3)
      1.0: rgba(52, 155, 192, baseAlpha + shimmer * 0.4)
  }

  // Decorations: solid color
  if (decoration) {
    rgba(50, 140, 180, baseAlpha)
  }

  lineWidth = baseLineWidth;
  stroke(curve);
}
```

### Layer 7: Highlight Lines (18 strokes)

```typescript
// ICE letters: bright highlight line offset upward
if (ICE) {
  offset = (-0.7, -1.1)  // up-left
  3-stop gradient:
    0.0: rgba(200, 248, 255, (baseAlpha * 0.45 + shimmer * 0.6) * morphT)
    0.5: rgba(255, 255, 255, (baseAlpha * 0.55 + shimmer) * morphT)  // pure white center
    1.0: rgba(180, 242, 255, (baseAlpha * 0.3) * morphT)
  lineWidth = baseLineWidth * 0.28;
}

// Brackets: subtle highlight
if (bracket && morphT > 0.2) {
  offset = (-0.4, -0.7)
  rgba(195, 242, 255, baseAlpha * 0.28 * morphT)
  lineWidth = baseLineWidth * 0.2;
}

// Decorations: faint highlight
if (decoration && morphT > 0.3) {
  offset = (-0.3, -0.5)
  rgba(180, 235, 255, baseAlpha * 0.15 * morphT)
  lineWidth = baseLineWidth * 0.15;
}
```

### Layer 8: Specular Lights (18 fills - all curve types)

```typescript
// Moving specular point along each curve
if (ICE && morphT > 0.35) {
  spT = sin(t * 1.5 + i * 1.2) * 0.5 + 0.5;  // position along curve
  spX = lerp(curve.s.x, curve.e.x, spT);
  spY = lerp(curve.s.y, curve.e.y, spT) - 1.5;
  spR = baseLineWidth * 1.1;

  radialGradient(spX, spY, 0 → spR):
    0.0: rgba(255, 255, 255, 0.65 * morphT * (0.5 + shimmer))
    0.4: rgba(220, 250, 255, 0.25 * morphT)
    1.0: rgba(180, 240, 255, 0)  // transparent edge
}

// Brackets: dimmer specular
if (bracket && morphT > 0.4) {
  spT = sin(t * 1.2 + i * 1.5) * 0.5 + 0.5;
  spR = baseLineWidth * 0.8;

  radialGradient:
    0.0: rgba(240, 255, 255, 0.35 * morphT)
    0.5: rgba(200, 245, 255, 0.12 * morphT)
    1.0: rgba(180, 240, 255, 0)
}

// Decorations: subtle specular
if (decoration && morphT > 0.5) {
  spR = baseLineWidth * 0.6;

  radialGradient:
    0.0: rgba(220, 250, 255, 0.2 * morphT)
    1.0: rgba(180, 240, 255, 0)
}
```

### Layer 9: Dot Endpoints - Start Points (18 fills)

```typescript
// Dot radius by type
r1:
  ICE:        lerp(5.5, 7.5, morphT)
  bracket:    lerp(4.0, 5.5, morphT)
  decoration: lerp(2.5, 2.0, morphT)

dotAlpha:
  ICE:        lerp(0.78, 1.0, morphT)
  bracket:    lerp(0.45, 0.68, morphT)
  decoration: lerp(0.30, 0.42, morphT)

// ICE glow halo (before dot)
if (ICE) {
  arc(curve.s, r1 * 3)
  fillStyle = rgba(70, 210, 240, dotAlpha * 0.22)
}

// Main dot: 3-stop radial gradient with light offset
radialGradient(curve.s - r1*0.3, 0 → r1):
  0.0: rgba(235, 255, 255, dotAlpha)                    // bright center
  0.5: ICE  → rgba(120, 230, 248, dotAlpha * 0.9)
       brk  → rgba(80, 190, 220, dotAlpha * 0.8)
       deco → rgba(60, 170, 200, dotAlpha * 0.7)
  1.0: ICE  → rgba(55, 185, 215, dotAlpha * 0.75)
       brk  → rgba(45, 155, 195, dotAlpha * 0.65)
       deco → rgba(35, 125, 165, dotAlpha * 0.55)

// ICE inner shine (tiny white dot inside)
if (ICE) {
  arc(curve.s - r1*0.22, r1 * 0.35)
  fillStyle = rgba(255, 255, 255, dotAlpha * 0.45 * morphT)
}
```

### Layer 10: Dot Endpoints - End Points (18 fills)

```typescript
r2 = r1 * 0.82;

// 2-stop radial gradient
radialGradient(curve.e - r2*0.3, 0 → r2):
  0.0: rgba(225, 255, 255, dotAlpha * 0.92)
  1.0: ICE  → rgba(50, 180, 210, dotAlpha * 0.7)
       brk  → rgba(40, 155, 195, dotAlpha * 0.6)
       deco → rgba(30, 125, 165, dotAlpha * 0.5)
```

### Layer 11: Background Bloom (1 fill)

```typescript
if (morphT > 0.15) {
  bloomAlpha = 0.12 * morphT * (0.8 + 0.2 * sin(t * 0.8));

  radialGradient(pivot, 0 → 240):
    0.0: rgba(80, 216, 240, bloomAlpha)
    0.4: rgba(60, 190, 230, bloomAlpha * 0.4)
    0.7: rgba(45, 160, 200, bloomAlpha * 0.15)
    1.0: rgba(30, 120, 160, 0)
}
```

---

## Draw Operation Count (100-Draw Version)

| Layer | Description | Operations |
|-------|------------|------------|
| 1-5 | Depth layers (5 x 18 curves) | 90 strokes |
| 6 | Surface main strokes | 18 strokes |
| 7 | Highlight lines (all types) | 18 strokes |
| 8 | Specular lights (all types) | 18 fills |
| 9 | Start-point dots + halos + shines | 18 + 18 + 8 = 44 fills |
| 10 | End-point dots | 18 fills |
| 11 | Background bloom | 1 fill |
| **Total** | | **~207 operations** |

> Note: The 100-draw target is a minimum. This enhanced version reaches ~207 operations
> for maximum visual richness. The production version uses ~50 operations for performance.

---

## Motion System

### Still Phase (isStill = true)
```
logoBreath = 0
logoRotation = 0
pointDrift = 0
tiltX = 0
tiltY = 0
```
All motion values are multiplied by `moveFactor = 0` during still phases.

### Transition Phase (isStill = false)
```
moveFactor = 1
logoBreath = sin(t * 1.4) * 0.028
logoRotation = sin(t * 0.45) * 0.09
tiltX = sin(t * 0.3) * 0.08
tiltY = cos(t * 0.25) * 0.06

pointDrift per vertex:
  dx = sin(t * 0.9 + pi * 1.7) * 4.0
  dy = cos(t * 0.7 + pi * 1.3) * 3.2
```

### Perspective Transform
```typescript
function rotatePoint(pt) {
  dx = pt.x - pivotX;
  dy = pt.y - pivotY;
  perspX = dx * (1 + tiltY * 0.15);
  perspY = dy * (1 + tiltX * 0.15);
  return {
    x: pivotX + perspX * cosR - perspY * sinR + perspX * logoBreath,
    y: pivotY + perspX * sinR + perspY * cosR + perspY * logoBreath,
  };
}
```

---

## Color Palette

| Element | Color Range (RGBA) |
|---------|-------------------|
| Deepest depth | 8, 30, 50 |
| Mid depth | 15, 55, 90 |
| Shallow depth | 20, 75, 115 |
| ICE surface dark | 38-45, 168-185, 198-218 |
| ICE surface mid | 85, 222, 245 |
| ICE surface bright | 135, 242, 255 |
| Highlight white | 200-255, 248-255, 255 |
| Bracket surface | 52-88, 155-205, 192-238 |
| Decoration | 50, 140, 180 |
| Specular center | 255, 255, 255 |
| Dot center | 235, 255, 255 |
| Dot ICE edge | 55, 185, 215 |
| Glow halo | 70, 210, 240 |
| Bloom center | 80, 216, 240 |
| Background | Deep blue gradient (page background) |

---

## Canvas Setup

```typescript
DPR scaling: window.devicePixelRatio
Canvas size: parent width x parent height (x DPR)
Center: pivotX = w/2, pivotY = h * 0.45
Scale: sc = min(w * 0.35, h * 0.28, 240)  // max 240px
lineCap: "round"
```

---

## Performance Notes

- Production version: ~50 draw operations (3 depth layers, selective highlights)
- This reference version: ~207 draw operations (5 depth layers, all highlights)
- Avoid `ctx.filter` blur() - major performance bottleneck
- Use radial gradients instead of blur for glow effects
- `isStill` flag eliminates unnecessary recalculations during rest phases
- 60fps target maintained by keeping operations simple (no filter compositing)
