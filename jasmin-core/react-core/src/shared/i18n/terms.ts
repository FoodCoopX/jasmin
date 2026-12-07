import type { ShareTermEnum, StationTermEnum } from "@shared/api/generated/models";

/**
 * The farm's words for its delivery stations, share types and share sizes,
 * which the German texts take in through ``$t(terms.…)``. The office picks
 * them under Configuration › App (``station_term``, ``share_term``).
 *
 * A text can't put a word of its own next to them, as the three station words
 * differ in gender (die Verteilstation, der Abholort, das Depot): every form a
 * sentence needs is listed here with its article, and each set fills in every
 * form. A form a new text needs is added to all sets.
 *
 * Texts for members (registration, their own pages) say plainly "Anteil".
 * A share option such as "Ernteanteile Gemüse" is no share type: it is an
 * "Anteilsoption" and keeps its own name.
 */
export interface StationTerms {
  station: string;
  stations: string;
  stations_dative: string;
  the_station: string;
  the_station_accusative: string;
  the_station_dative: string;
  the_station_genitive: string;
  a_station: string;
  a_station_accusative: string;
  a_station_dative: string;
  a_station_genitive: string;
  each_station: string;
  each_station_accusative: string;
  each_station_dative: string;
  no_station: string;
  this_station: string;
  this_station_dative: string;
  another_station_accusative: string;
  the_chosen_station: string;
  /** The pronoun that refers back to "the station", as a subject. */
  station_pronoun: string;
  station_pronoun_dative: string;
}

export interface ShareTerms {
  share_type: string;
  share_types: string;
  share_types_dative: string;
  share_type_genitive: string;
  share_size: string;
  share_sizes: string;
  share_variation: string;
  share_variations: string;
}

export const STATION_TERMS: Record<StationTermEnum, StationTerms> = {
  delivery_station: {
    station: "Verteilstation",
    stations: "Verteilstationen",
    stations_dative: "Verteilstationen",
    the_station: "die Verteilstation",
    the_station_accusative: "die Verteilstation",
    the_station_dative: "der Verteilstation",
    the_station_genitive: "der Verteilstation",
    a_station: "eine Verteilstation",
    a_station_accusative: "eine Verteilstation",
    a_station_dative: "einer Verteilstation",
    a_station_genitive: "einer Verteilstation",
    each_station: "jede Verteilstation",
    each_station_accusative: "jede Verteilstation",
    each_station_dative: "jeder Verteilstation",
    no_station: "keine Verteilstation",
    this_station: "diese Verteilstation",
    this_station_dative: "dieser Verteilstation",
    another_station_accusative: "eine andere Verteilstation",
    the_chosen_station: "die gewählte Verteilstation",
    station_pronoun: "sie",
    station_pronoun_dative: "ihr",
  },
  pickup_location: {
    station: "Abholort",
    stations: "Abholorte",
    stations_dative: "Abholorten",
    the_station: "der Abholort",
    the_station_accusative: "den Abholort",
    the_station_dative: "dem Abholort",
    the_station_genitive: "des Abholorts",
    a_station: "ein Abholort",
    a_station_accusative: "einen Abholort",
    a_station_dative: "einem Abholort",
    a_station_genitive: "eines Abholorts",
    each_station: "jeder Abholort",
    each_station_accusative: "jeden Abholort",
    each_station_dative: "jedem Abholort",
    no_station: "kein Abholort",
    this_station: "dieser Abholort",
    this_station_dative: "diesem Abholort",
    another_station_accusative: "einen anderen Abholort",
    the_chosen_station: "der gewählte Abholort",
    station_pronoun: "er",
    station_pronoun_dative: "ihm",
  },
  depot: {
    station: "Depot",
    stations: "Depots",
    stations_dative: "Depots",
    the_station: "das Depot",
    the_station_accusative: "das Depot",
    the_station_dative: "dem Depot",
    the_station_genitive: "des Depots",
    a_station: "ein Depot",
    a_station_accusative: "ein Depot",
    a_station_dative: "einem Depot",
    a_station_genitive: "eines Depots",
    each_station: "jedes Depot",
    each_station_accusative: "jedes Depot",
    each_station_dative: "jedem Depot",
    no_station: "kein Depot",
    this_station: "dieses Depot",
    this_station_dative: "diesem Depot",
    another_station_accusative: "ein anderes Depot",
    the_chosen_station: "das gewählte Depot",
    station_pronoun: "es",
    station_pronoun_dative: "ihm",
  },
};

export const SHARE_TERMS: Record<ShareTermEnum, ShareTerms> = {
  share_type: {
    share_type: "Anteilstyp",
    share_types: "Anteilstypen",
    share_types_dative: "Anteilstypen",
    share_type_genitive: "Anteilstyps",
    share_size: "Größe",
    share_sizes: "Größen",
    share_variation: "Anteilsvariante",
    share_variations: "Anteilsvarianten",
  },
  product_share: {
    share_type: "Produktanteil",
    share_types: "Produktanteile",
    share_types_dative: "Produktanteilen",
    share_type_genitive: "Produktanteils",
    share_size: "Anteilsgröße",
    share_sizes: "Anteilsgrößen",
    share_variation: "Anteilsgröße",
    share_variations: "Anteilsgrößen",
  },
};

/** The words of a farm that hasn't picked any, as the German bundle ships them. */
export const DEFAULT_TERMS: StationTerms & ShareTerms = {
  ...STATION_TERMS.delivery_station,
  ...SHARE_TERMS.share_type,
};

/** The forms for the farm's choice; an unknown value keeps the default. */
export function termsFor(
  stationTerm: unknown,
  shareTerm: unknown,
): StationTerms & ShareTerms {
  return {
    ...(STATION_TERMS[stationTerm as StationTermEnum] ??
      STATION_TERMS.delivery_station),
    ...(SHARE_TERMS[shareTerm as ShareTermEnum] ?? SHARE_TERMS.share_type),
  };
}
