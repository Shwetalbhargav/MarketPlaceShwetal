---
name: Woven Standard
colors:
  surface: '#f9faf6'
  surface-dim: '#dadad7'
  surface-bright: '#f9faf6'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f1'
  surface-container: '#eeeeeb'
  surface-container-high: '#e8e8e5'
  surface-container-highest: '#e2e3e0'
  on-surface: '#1a1c1a'
  on-surface-variant: '#414844'
  inverse-surface: '#2f312f'
  inverse-on-surface: '#f0f1ee'
  outline: '#717973'
  outline-variant: '#c1c8c2'
  surface-tint: '#3f6653'
  primary: '#012d1d'
  on-primary: '#ffffff'
  primary-container: '#1b4332'
  on-primary-container: '#86af99'
  inverse-primary: '#a5d0b9'
  secondary: '#904c18'
  on-secondary: '#ffffff'
  secondary-container: '#ffa76b'
  on-secondary-container: '#783a04'
  tertiary: '#401b1b'
  on-tertiary: '#ffffff'
  tertiary-container: '#5a302f'
  on-tertiary-container: '#d29895'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c1ecd4'
  primary-fixed-dim: '#a5d0b9'
  on-primary-fixed: '#002114'
  on-primary-fixed-variant: '#274e3d'
  secondary-fixed: '#ffdbc7'
  secondary-fixed-dim: '#ffb687'
  on-secondary-fixed: '#311300'
  on-secondary-fixed-variant: '#733600'
  tertiary-fixed: '#ffdad8'
  tertiary-fixed-dim: '#f5b7b4'
  on-tertiary-fixed: '#331111'
  on-tertiary-fixed-variant: '#673a39'
  background: '#f9faf6'
  on-background: '#1a1c1a'
  surface-variant: '#e2e3e0'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-md:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 8px
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
---

## Brand & Style

The design system is rooted in the tactile and sophisticated world of high-end textiles. It targets a professional B2B audience of fashion designers, architects, and procurement officers who value precision, quality, and heritage. 

The aesthetic follows a **Contemporary Professional** movement—mixing the systematic efficiency of modern SaaS with the editorial elegance of luxury retail. It leverages high-quality typography and a warm, organic color palette to distinguish itself from the clinical nature of typical enterprise software. The UI should evoke a sense of reliability and expert craftsmanship through generous whitespace, subtle borders, and a focus on high-fidelity imagery.

## Colors

The palette is anchored by "Deep Forest Green," signifying stability and organic growth, paired with "Muted Terracotta" for highlights and calls to action. The background utilizes a "Warm Ivory" to reduce eye strain and provide a more "paper-like" editorial feel compared to pure white. 

- **Primary:** Use for main navigation elements, primary buttons, and active states.
- **Accent:** Use sparingly for highlights, special offers, or to draw attention to specific textile features.
- **Neutrals:** The contrast between Deep Charcoal and Muted Grey provides a clear typographic hierarchy.
- **Surface:** White is reserved for cards and modals to create a layered "stacking" effect against the ivory background.

## Typography

The typography system uses a dual-font approach to balance personality with utility. 

- **Playfair Display** is reserved for high-level marketing headlines, hero sections, and category titles. It provides the "high-end" editorial feel necessary for a premium marketplace.
- **Inter** handles all functional UI, data display, and body copy. It ensures legibility in complex B2B workflows, such as order tracking and inventory management.
- **Hierarchy:** Use `label-md` for buttons and navigation items. Use `body-sm` for secondary metadata and helper text.

## Layout & Spacing

This design system employs an **8px linear grid** to ensure mathematical consistency across all components. 

- **Grid Model:** Use a 12-column fluid grid for desktop with 24px gutters. For mobile, transition to a 4-column grid with 16px margins.
- **Rhythm:** Spacing between sections should follow multiples of 8 (e.g., 32px, 48px, 64px). 
- **Containers:** Content should be capped at a 1280px max-width for readability, centered on the screen. 
- **Density:** Maintain a "Comfortable" density. B2B users require data clarity, so avoid overly cramped layouts in favor of clear grouping and breathing room.

## Elevation & Depth

Visual hierarchy is established using **Tonal Layers** supplemented by soft, natural shadows. 

1. **Level 0 (Background):** Warm Ivory (#F9F8F6).
2. **Level 1 (Cards/Surfaces):** Pure White (#FFFFFF) with a subtle 1px border (#E5E7EB).
3. **Level 2 (Interactive/Floating):** Pure White with a "Soft Natural" shadow (y: 4px, blur: 12px, color: rgba(26, 26, 26, 0.05)).

Avoid heavy shadows. Depth should feel like layers of fabric or paper stacked neatly. Use the 1px border as the primary method of separation, relying on shadows only for components that hover or require immediate user focus (like dropdowns and modals).

## Shapes

The shape language is "Rounded," utilizing a **12px base radius** for all primary containers and buttons. 

- **Small Components:** Checkboxes and small tags use a 4px radius.
- **Medium Components:** Buttons and input fields use an 8px radius.
- **Large Components:** Cards, modals, and image containers use the full 12px radius.

This consistency creates a soft, approachable feel that reflects the fluidity of textiles while maintaining enough structure to feel professional.

## Components

- **Buttons:** Primary buttons use the Deep Forest Green with white text. Secondary buttons use a transparent background with the 1px border and Charcoal text. Use `label-md` for button text.
- **Input Fields:** Use an 8px radius, white background, and the 1px #E5E7EB border. Active states should use a 1px Forest Green border with a subtle 2px outer glow.
- **Chips/Tags:** Used for fabric properties (e.g., "100% Silk"). These should have a light Ivory background and Muted Grey text to remain secondary to the primary content.
- **Cards:** Product cards must prioritize the textile image. The bottom section of the card (content area) should be separated by a subtle horizontal rule or just whitespace.
- **Data Lists:** For order history, use a "Row" style with subtle dividers. High contrast between the Label (Deep Charcoal) and Value (Muted Grey) is essential.
- **Fabric Swatches:** A specialized component. Swatches should always be displayed as 12px rounded squares with a 1px inner stroke to ensure light fabrics don't bleed into the background.