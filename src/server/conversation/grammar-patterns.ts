// Conservative checks on normalized submitted quotes. The report still has
// to justify each observation and cite the exact words in the learner turn.
export const grammarPatterns = new Map<string, RegExp>([
  ["A2-01", /(?:^| )weil (?:ich|wir|er|sie|es|du|der|die|das) (?:[a-zäöüß]+ ){0,6}(?:bin|bist|ist|sind|war|haben|habe|hat|regnet|schneit|muss|müssen|kann|können|möchte|möchten|kommt|geht|kostet|gefällt)$/u],
  ["A2-02", /(?:^| )(?:glaube|finde|denke|meine) (?:ich )?dass (?:[a-zäöüß]+ ){1,6}(?:ist|sind|war|hat|haben|macht|passt|gefällt|hilft|kommt|funktioniert|kostet|kann|wird|sollte)$/u],
  ["A2-03", /(?:^| )damit (?:ich|du|er|sie|wir|ihr) (?:[a-zäöüß]+ ){1,6}(?:kann|kannst|können|könnt|habe|haben|bin|sind|werde|werden|klappt|lerne|lernen)$/u],
  ["A2-04", /(?:^| )deshalb (?:bleibe|bleiben|nehme|nehmen|gehe|gehen|komme|kommen|mache|machen|fahre|fahren|bin|sind|muss|müssen|kann|können|möchte|möchten|habe|haben) (?:ich|wir|er|sie|du)(?: |$)/u],
  ["A2-05", /(?:^| )(?:wissen sie|weißt du|sagen sie mir|sagen) wo (?:[a-zäöüß]+ ){1,5}(?:ist|sind)$/u],
  ["A2-06", /(?:^| )(?:mann|freund|kollege|kollegen|nachbar|nachbarn|lehrer|bruder|vater|junge|arzt|student|trainer) der (?:[a-zäöüß]+ ){1,5}(?:arbeitet|spielt|wohnt|lebt|ist|hat|singt|lernt|studiert|kocht|kommt|trägt|spricht)$/u],
]);
