---
name: Woven Standard
colors:
  surface: '#fbf9f8'
  surface-dim: '#dbd9d9'
  surface-bright: '#fbf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f3'
  surface-container: '#efeded'
  surface-container-high: '#eae8e7'
  surface-container-highest: '#e4e2e2'
  on-surface: '#1b1c1c'
  on-surface-variant: '#434843'
  inverse-surface: '#303030'
  inverse-on-surface: '#f2f0f0'
  outline: '#737973'
  outline-variant: '#c3c8c1'
  surface-tint: '#4d6453'
  primary: '#061b0e'
  on-primary: '#ffffff'
  primary-container: '#1b3022'
  on-primary-container: '#819986'
  inverse-primary: '#b4cdb8'
  secondary: '#52634c'
  on-secondary: '#ffffff'
  secondary-container: '#d2e5c8'
  on-secondary-container: '#566750'
  tertiary: '#171814'
  on-tertiary: '#ffffff'
  tertiary-container: '#2c2c28'
  on-tertiary-container: '#95938d'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d0e9d4'
  primary-fixed-dim: '#b4cdb8'
  on-primary-fixed: '#0b2013'
  on-primary-fixed-variant: '#364c3c'
  secondary-fixed: '#d5e8cb'
  secondary-fixed-dim: '#b9ccb0'
  on-secondary-fixed: '#101f0d'
  on-secondary-fixed-variant: '#3b4b36'
  tertiary-fixed: '#e5e2db'
  tertiary-fixed-dim: '#c9c6c0'
  on-tertiary-fixed: '#1c1c18'
  on-tertiary-fixed-variant: '#474742'
  background: '#fbf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e2'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 36px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
  headline-sm:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Source Sans 3
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Source Sans 3
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-caps:
    fontFamily: Source Sans 3
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1.0'
    letterSpacing: 0.1em
  code:
    fontFamily: Courier Prime
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
spacing:
  unit: 8px
  container-max: 1200px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
  fallback-y-offset: 120px
---

## Brand & Style
The design system embodies a "Modern Heritage" aesthetic, blending the editorial elegance of high-end publishing with the functional precision of a professional tool. It is designed to evoke a sense of quiet authority, stability, and curated quality.

The style is **Minimalist-Luxury**. It relies on expansive whitespace, a disciplined grid, and high-contrast typography. Visual interest is generated through meticulous type-setting and a restricted palette of rich, organic tones rather than decorative ornamentation. The interface should feel like a well-structured archive or a premium physical journal.

## Colors
This design system utilizes a sophisticated, nature-inspired palette. The foundation is **Forest Green**, used for primary actions and deep background layers to establish authority.

### System States
To maintain the heritage feel, state colors are slightly desaturated and deepened to avoid a "neon" digital look:
- **Error:** A deep crimson rather than a bright red, used for destructive actions and critical failures.
- **Warning:** A warm amber/ochre for cautionary states and non-blocking alerts.
- **Success:** A muted sage-green variant for confirmation and completion.
- **Empty States:** A range of warm grays derived from the tertiary cream base, ensuring that empty or inactive regions feel intentional rather than broken.

## Typography
The typographic hierarchy is a dialogue between the expressive, high-contrast **Playfair Display** (Headlines) and the utilitarian, highly legible **Source Sans 3** (UI and Body).

- **Headlines:** Use tight tracking and generous line heights. For large display sizes on mobile, scale down significantly to preserve the "Woven" editorial feel without horizontal overflow.
- **System States:** Error and success messages should use **Source Sans 3** at the `body-md` level, often paired with an icon for immediate recognition.
- **Labels:** Use the `label-caps` style for metadata, section headers, and micro-copy to provide a structured, architectural feel.

## Layout & Spacing
The layout follows a **Fixed Grid** philosophy on desktop, centering content to maintain a bespoke, magazine-like focus. 

- **Grid:** 12-column system with 24px gutters.
- **Fallback Screens:** For empty states, 404s, or error pages, content must be vertically centered with a top offset of `120px` to maintain visual weight. Illustrations should be contained within a 4-column span.
- **Skeleton Loaders:** Use a subtle shimmer animation. Elements should mirror the shape of the content they replace (e.g., circular for avatars, rectangular with 0px radius for headlines).

## Elevation & Depth
In this design system, depth is communicated through **Tonal Layers** and **Low-contrast Outlines** rather than heavy shadows. 

- **Surface Levels:** The base is the cream Tertiary color. Raised elements (cards, modals) use a pure white background with a thin `1px` border in a 10% opacity version of the Primary color.
- **State Feedback:** Active states or focused inputs utilize a `2px` solid Forest Green border.
- **Modals:** Use a high-density backdrop blur (20px) with a 40% opacity Forest Green overlay to pull the user's focus entirely into the foreground.

## Shapes
The shape language is **Sharp (0px)**. This reinforces the architectural and traditional publishing inspiration. 

- **Buttons & Inputs:** Hard 90-degree corners. 
- **Cards:** No border radius. Depth is defined by the 1px stroke.
- **Exception:** Small status indicators (dots) or circular avatars are the only permissible rounded elements, used sparingly to represent organic human elements within the structured grid.

## Components
Consistent implementation of system states across components:

- **Buttons:** Primary buttons are solid Forest Green with White text. Secondary buttons use a Forest Green stroke. Destructive buttons use the Error Red stroke with matching text.
- **Status Chips:** Small, rectangular tags with a light tinted background and dark text of the same hue (e.g., Error Chip: 10% Error Red bg, 100% Error Red text).
- **Input Fields:** Default state is a 1px neutral border. On error, the border switches to Error Red and a small caption in `label-caps` appears below.
- **Skeleton Screens:** Rectangular blocks using the `loading` variable opacities. Do not use rounded corners on skeletons.
- **Empty States:** Feature a centered branded illustration (linework style), a `headline-sm` title, and a single primary action button.