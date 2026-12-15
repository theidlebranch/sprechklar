// Conservative checks on normalized submitted quotes. The report still has
// to justify each observation and cite the exact words in the learner turn.
export const grammarPatterns = new Map<string, RegExp>([
  ["A2-01", /(?:^| )weil (?:ich|wir|er|sie|es|du|der|die|das) (?:[a-zäöüß]+ ){0,6}(?:bin|bist|ist|sind|war|haben|habe|hat|regnet|schneit|muss|müssen|kann|können|möchte|möchten|kommt|geht|kostet|gefällt)$/u],
  ["A2-02", /(?:^| )(?:glaube|finde|denke|meine) (?:ich )?dass (?:[a-zäöüß]+ ){1,6}(?:ist|sind|war|hat|haben|macht|passt|gefällt|hilft|kommt|funktioniert|kostet|kann|wird|sollte)$/u],
  ["A2-03", /(?:^| )damit (?:ich|du|er|sie|wir|ihr) (?:[a-zäöüß]+ ){1,6}(?:kann|kannst|können|könnt|habe|haben|bin|sind|werde|werden|klappt|lerne|lernen)$/u],
  ["A2-04", /(?:^| )deshalb (?:bleibe|bleiben|nehme|nehmen|gehe|gehen|komme|kommen|mache|machen|fahre|fahren|bin|sind|muss|müssen|kann|können|möchte|möchten|habe|haben) (?:ich|wir|er|sie|du)(?: |$)/u],
  ["A2-05", /(?:^| )(?:wissen sie|weißt du|sagen sie mir|sagen) wo (?:[a-zäöüß]+ ){1,5}(?:ist|sind)$/u],
  ["A2-06", /(?:^| )(?:mann|freund|kollege|kollegen|nachbar|nachbarn|lehrer|bruder|vater|junge|arzt|student|trainer) der (?:[a-zäöüß]+ ){1,5}(?:arbeitet|spielt|wohnt|lebt|ist|hat|singt|lernt|studiert|kocht|kommt|trägt|spricht)$/u],
  ["A2-07", /(?:^| )(?:bin|bist|ist|sind|seid) (?:[a-zäöüß]+ ){0,6}(?:gefahren|geflogen)$/u],
  ["A2-08", /(?:^| )(?:musste|mussten|musstest|durfte|durften|durftest) (?:[a-zäöüß]+ ){0,6}(?:[a-zäöüß]+(?:en|ern|eln)|sein|tun)$/u],
  ["A2-09", /(?:^| )(?:ich|er|sie|wir|bruder|schwester|freund|freundin|gäste|eltern|familie|zug|bus|kinder|kollegen|mann|frau|nachbarn) (?:kam|kamen)(?: |$)/u],
  ["A2-10", /(?:^| )(?:interessiere mich|interessierst dich|interessiert sich|interessieren uns|interessieren sich) (?:sehr |auch |besonders |nicht )?für [a-zäöüß]+(?: |$)/u],
  ["A2-11", /(?:^| )(?:warte|wartest|wartet|warten) (?:[a-zäöüß]+ ){0,3}auf (?:den|einen|meinen|unseren|deinen) [a-zäöüß]+(?: |$)/u],
  ["A2-12", /(?:^| )worauf (?:freust du dich|freuen sie sich|freut ihr euch|freuen wir uns)(?: |$)/u],
  ["A2-13", /(?:^| )(?:hänge|hängen|hängst|hängt|ist) (?:[a-zäöüß]+ ){0,4}an (?:die|der) wand(?: |$)/u],
  ["A2-14", /(?:^| )(?:leg(?:e|st|t|en) (?:[a-zäöüß]+ ){1,4}(?:auf|in|neben|unter) (?:den|die|das)|lieg(?:t|en) (?:auf|in|neben|unter) (?:dem|der)) [a-zäöüß]+(?: |$)/u],
  ["A2-15", /(?:^| )(?:schenke|schenken|schenkt|schenkst) (?:[a-zäöüß]+ ){0,1}(?:meinem|meiner|unserem|unserer|dem|der) [a-zäöüß]+ (?:einen|eine|ein|das|die|den) [a-zäöüß]+(?: |$)/u],
  ["A2-16", /(?:^| )mit (?:meinem|meiner) [a-zäöüß]+(?: |$)/u],
  ["A2-17", /(?:^| )(?:hast du|haben sie|ich (?:nehme|suche|brauche|möchte|habe|kaufe)|wir (?:nehmen|brauchen|haben)) (?:noch |auch |schon )?einen$/u],
  ["A2-18", /(?:^| )(?:annas|pauls|marias|toms|ottos|lias|emmas|leons|peters|mias|leas|julias|bens|karls|saras|maxims|lenas) (?:wohnung|garten|haus|zimmer|küche|balkon|büro|laden|café)(?: |$)/u],
]);
