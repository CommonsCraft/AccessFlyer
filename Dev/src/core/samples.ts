// @module: accessflyer.core.samples
// @purpose: Four complete civic/community flyer, menu, and notice templates passing all WCAG checks.
// @depends-on: core/types
// @exports: SAMPLE_TEMPLATES, cloneSample, listSampleSummaries

import type { FlyerDocument } from "./types";

export interface SampleSummary {
  id: string;
  label: string;
}

export const SAMPLE_TEMPLATES: Record<string, FlyerDocument> = {
  "tool-library-swap": {
    title: "Saturday Tool Library & Repair Swap",
    subtitle: "Borrow saws, sewing kits, and bike pumps — or fix broken gear with neighbors",
    organization: "Oakwood Commons Tool Shed",
    mode: "event",
    dateLabel: "Sat, Jan 16, 2027 · 10:00 AM–2:00 PM EST",
    eventStartIso: "2027-01-16T10:00",
    eventEndIso: "2027-01-16T14:00",
    location: "Oakwood Rec Center Annex, 412 Elm Ave (Side Ramp)",
    costLabel: "Free admission · No deposit required",
    qrUrl: "https://oakwoodtools.example.org/jan-repair-swap",
    qrLabel: "Scan for full tool list, transit map, and mobile schedule",
    paperSize: "letter",
    marginPreset: "generous",
    layoutPreset: "full-sheet",
    allowMultiPage: false,
    tearOffText: "Tool Swap · Jan 16 · 412 Elm Ave",
    tearOffCount: 6,
    qrForeground: "#000000",
    themeId: "warm-paper",
    customAccent: "#1d4ed8",
    heroImageDataUrl: "",
    heroImageAlt: "",
    accessOptions: ["stepFree", "asl", "accessibleRestroom", "largePrint", "freeAdmission"],
    accessNoteCustom:
      "Bus Route 14 stops 80 ft east of the side ramp. Fragrance-free bench area inside.",
    footerContact: "Questions: toolshed@example.org or (555) 010-2412 (voice/text)",
    items: [
      {
        id: "tl-1",
        heading: "10:00 AM — Tool Check-In & Coffee",
        meta: "Main Hall",
        body: "Bring clean tools to swap or pick up a free loaner card for up to two weeks.",
        tags: ["Free", "Step-Free"]
      },
      {
        id: "tl-2",
        heading: "10:45 AM — Lamp, Toaster & Cable Repair Clinic",
        meta: "Volunteer Bench",
        body: "Work side-by-side with fixers to mend plugs, cords, and switches. Parts bin open.",
        tags: ["Hands-On", "ASL"]
      },
      {
        id: "tl-3",
        heading: "12:00 PM — Bicycle Tune-Up & Tire Patching",
        meta: "Covered Patio",
        body: "Air pumps, chain lube, and patch kits supplied. Kids bikes welcome first.",
        tags: ["All Ages"]
      },
      {
        id: "tl-4",
        heading: "1:00 PM — Sewing & Mending Table",
        meta: "Quiet Room B",
        body: "Buttons, zippers, hems, and knit darning in a low-noise seated workspace.",
        tags: ["Low-Sensory"]
      }
    ]
  },
  "corner-cafe-menu": {
    title: "Maple Street Corner Cafe — Daily Menu",
    subtitle: "Warm bowls, toasted sandwiches, and oat-milk espresso made to order",
    organization: "Maple Street Cooperative Cafe",
    mode: "menu",
    dateLabel: "Open Daily · 7:30 AM–4:00 PM",
    eventStartIso: "",
    eventEndIso: "",
    location: "88 Maple St · Level entry & wide aisle seating",
    costLabel: "Sliding-scale soup voucher available at counter",
    qrUrl: "https://maplecafe.example.org/daily-menu",
    qrLabel: "Scan for mobile-readable menu and full ingredient list",
    paperSize: "letter",
    marginPreset: "generous",
    layoutPreset: "full-sheet",
    allowMultiPage: false,
    tearOffText: "Maple Cafe · 88 Maple St · (555) 010-8834",
    tearOffCount: 6,
    qrForeground: "#000000",
    themeId: "warm-paper",
    customAccent: "#166534",
    heroImageDataUrl: "",
    heroImageAlt: "",
    accessOptions: ["stepFree", "largePrint", "allergenInfo", "accessibleRestroom", "quietSpace"],
    accessNoteCustom: "Tell the counter if you prefer written order slips or quiet corner pickup.",
    footerContact: "Allergen sheet at register · (555) 010-8834",
    items: [
      {
        id: "mc-1",
        heading: "Roasted Carrot & Lentil Soup",
        meta: "$6.50",
        body: "Slow-simmered carrots, red lentils, ginger, and toasted cumin oil with warm bread.",
        tags: ["Vegan", "Gluten-Free Option"]
      },
      {
        id: "mc-2",
        heading: "Apple, Cheddar & Thyme Toastie",
        meta: "$8.25",
        body: "Crisp sourdough pressed with aged cheddar, thin honeycrisp slices, and Dijon.",
        tags: ["Contains Dairy", "Contains Gluten"]
      },
      {
        id: "mc-3",
        heading: "Peanut Sesame Noodle Bowl",
        meta: "$9.50",
        body: "Buckwheat noodles, crunchy cabbage, cilantro, lime, and roasted peanut dressing.",
        tags: ["Vegan", "Contains Nuts"]
      },
      {
        id: "mc-4",
        heading: "House Drip Coffee or Chai",
        meta: "$3.25",
        body: "Regular or decaf. Oat, soy, or dairy milk at no extra charge.",
        tags: ["Hot or Iced"]
      }
    ]
  },
  "free-produce-pantry": {
    title: "Eastside Free Produce & Pantry Pickup",
    subtitle: "Fresh local vegetables, dry beans, rice, and oat milk — take what your home uses",
    organization: "Eastside Mutual Aid Pantry",
    mode: "notice",
    dateLabel: "Every Wednesday · 4:00 PM–6:30 PM EST",
    eventStartIso: "",
    eventEndIso: "",
    location: "St. Jude Courtyard Pavilion, 219 Cedar Rd",
    costLabel: "Free · No ID or proof of income needed",
    qrUrl: "https://eastsidepantry.example.org/wednesday-pickup",
    qrLabel: "Scan for this week's produce box list and weather updates",
    paperSize: "a4",
    marginPreset: "wide",
    layoutPreset: "full-sheet",
    allowMultiPage: false,
    tearOffText: "Free Pantry · Weds 4 PM · 219 Cedar Rd",
    tearOffCount: 6,
    qrForeground: "#000000",
    themeId: "print-crisp",
    customAccent: "#111827",
    heroImageDataUrl: "",
    heroImageAlt: "",
    accessOptions: ["stepFree", "largePrint", "bilingual", "freeAdmission", "noIdRequired"],
    accessNoteCustom:
      "Curbside drop-off lane open beside the pavilion. Volunteers speak English and Spanish.",
    footerContact: "Text PANTRY to (555) 010-7190 for weekly hours",
    items: [
      {
        id: "ep-1",
        heading: "No Forms, No Income Checks",
        meta: "Open to All",
        body: "Walk, roll, bike, or drive up during open hours. Pick up for neighbors too.",
        tags: ["No ID"]
      },
      {
        id: "ep-2",
        heading: "Bring a Tote or Borrow a Box",
        meta: "Reusable Bags",
        body: "Sturdy crates and paper sacks are stocked if you arrive empty-handed.",
        tags: ["Zero Cost"]
      },
      {
        id: "ep-3",
        heading: "Dietary & Allergy Labels",
        meta: "Clear Signage",
        body: "Every bin lists ingredients, refrigeration tips, and gluten-free or nut-free flags.",
        tags: ["Accessible"]
      }
    ]
  },
  "library-town-hall": {
    title: "Public Library Budget Town Hall & Q&A",
    subtitle: "Help decide evening hours, large-print shelves, and summer youth workshops",
    organization: "Riverview Public Library Board",
    mode: "event",
    dateLabel: "Thu, Feb 4, 2027 · 6:00 PM–7:45 PM EST",
    eventStartIso: "2027-02-04T18:00",
    eventEndIso: "2027-02-04T19:45",
    location: "Central Library Auditorium, 50 Harbor Way (Ground Floor)",
    costLabel: "Free public meeting · Childcare table provided",
    qrUrl: "https://riverviewlibrary.example.org/budget-2027",
    qrLabel: "Scan for plain-language budget summary and comment form",
    paperSize: "letter",
    marginPreset: "generous",
    layoutPreset: "full-sheet",
    allowMultiPage: false,
    tearOffText: "Library Town Hall · Feb 4 · 50 Harbor Way",
    tearOffCount: 6,
    qrForeground: "#000000",
    themeId: "ink-night",
    customAccent: "#7dd3fc",
    heroImageDataUrl: "",
    heroImageAlt: "",
    accessOptions: ["stepFree", "asl", "captions", "largePrint", "accessibleRestroom", "bilingual"],
    accessNoteCustom: "Submit written questions on index cards or via the QR form at any time.",
    footerContact: "Accommodations: desk@example.org · Request extra aids by Jan 28",
    items: [
      {
        id: "lt-1",
        heading: "6:00 PM — Plain-Language Budget Overview",
        meta: "15 Minutes",
        body: "One-page visual summary of operating costs, book funds, and building upkeep.",
        tags: ["CART Captions", "ASL"]
      },
      {
        id: "lt-2",
        heading: "6:20 PM — Branch Hours & Transit Survey",
        meta: "Open Discussion",
        body: "Share which weekday evenings and Sunday windows help shift workers and students.",
        tags: ["Bilingual"]
      },
      {
        id: "lt-3",
        heading: "7:00 PM — Open Public Comment",
        meta: "3 Min Per Speaker",
        body: "Microphone at seated and standing heights, plus volunteer readers for written notes.",
        tags: ["Step-Free"]
      }
    ]
  }
};

export function listSampleSummaries(): SampleSummary[] {
  return Object.entries(SAMPLE_TEMPLATES).map(([id, doc]) => ({
    id,
    label: doc.title
  }));
}

export function cloneSample(sampleId: string): FlyerDocument {
  const source = SAMPLE_TEMPLATES[sampleId] ?? SAMPLE_TEMPLATES["tool-library-swap"]!;
  return {
    ...source,
    accessOptions: [...source.accessOptions],
    items: source.items.map((item) => ({ ...item, tags: [...item.tags] }))
  };
}
