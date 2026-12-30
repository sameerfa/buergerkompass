// Bezirk election programmes 2024 (Bezirksversammlungswahl 9 June 2024), collected by hand.
// Links only: the app never summarises party positions (ADR-006). A missing entry is shown
// as "noch nicht verlinkt" for that party, so no party looks better for having a link.
type Programme = { url: string; /** One programme for all Bezirke, or an overview page rather than the programme itself. */ note?: "city" | "overview" }

const CDU_ALL: Programme = {
  url: "https://cduhamburg.de/wp-content/uploads/2024/04/Unser-Programm-fuer-die-Hamburger-Bezirkswahlen-2024-komprimiert.pdf",
  note: "city",
}
const GRUENE_OVERVIEW: Programme = { url: "https://www.gruene-hamburg.de/wahl-bv/", note: "overview" }

export const BEZIRK_PROGRAMMES: Record<string, Partial<Record<string, Programme>>> = {
  SPD: {
    "Hamburg-Nord": { url: "https://nord.spd-hamburg.de/fileadmin/hamburg-institutionen/hamburg06/Bezirkswahlprogramm_09._Juni_2024_Hamburg-Nord.pdf" },
    Harburg: { url: "https://harburg.spd-hamburg.de/fileadmin/hamburg-institutionen/harburg/2024/programm.pdf" },
  },
  CDU: {
    "Hamburg-Mitte": CDU_ALL,
    Altona: CDU_ALL,
    Eimsbüttel: CDU_ALL,
    "Hamburg-Nord": CDU_ALL,
    Wandsbek: CDU_ALL,
    Bergedorf: CDU_ALL,
    Harburg: CDU_ALL,
  },
  Grüne: {
    "Hamburg-Mitte": { url: "https://gruene-mitte.com/wahlprogramm-2024/" },
    Altona: { url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2024/169536/pdf/GRUENE_Altona_Wahlprogramm_2024.pdf" },
    Eimsbüttel: { url: "https://gruene-eimsbuettel.de/bezirkswahl-2024/bezirkswahl-2024-wahlprogramm" },
    "Hamburg-Nord": { url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2024/169486/pdf/B90GR_Nord_Wahlporgramm2024_web.pdf" },
    Wandsbek: { url: "https://www.gruene-wandsbek.de/2023/11/gruenes-wahlprogramm-unser-wandsbek-unser-zuhause/" },
    Bergedorf: GRUENE_OVERVIEW,
    Harburg: GRUENE_OVERVIEW,
  },
  Linke: {
    "Hamburg-Mitte": { url: "https://www.die-linke-hamburg-mitte.de/abgelegt/#c5646" },
    Eimsbüttel: { url: "https://www.hamburg.de/politik-und-verwaltung/bezirke/bezirksamt-eimsbuettel/bezirksversammlung/dielinke-58368" },
  },
  AfD: {
    Eimsbüttel: { url: "https://afd-eimsbuettel.de/programm-fuer-die-bezirkswahlen-2024/" },
    Harburg: { url: "https://afd-fraktion-harburg.de/programm/" },
  },
}

/** Every district programme we link to: these pages are never summarised. */
export function programmeUrls(): string[] {
  return Object.values(BEZIRK_PROGRAMMES).flatMap((b) => Object.values(b).flatMap((p) => (p ? [p.url] : [])))
}

export function programmeFor(party: string, bezirk: string): Programme | null {
  return BEZIRK_PROGRAMMES[party]?.[bezirk] ?? null
}
