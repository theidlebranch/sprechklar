const regional = ["Servus!", "Moin!", "Grüß Gott!", "Griaß di!", "Gude!", "Na, wie geht’s?"];

export function greetingsFor(hour: number) {
  let local: string[];
  if (hour < 5 || hour >= 22) local = ["Noch wach?", "Na, Nachteule?", "So spät noch?"];
  else if (hour < 11) local = ["Guten Morgen!", "Schon munter?", "Gut geschlafen?"];
  else if (hour < 14) local = ["Mahlzeit!", "Zeit für a Brotzeit?", "Na, Mittagspause?"];
  else if (hour < 18) local = ["Grüß dich!", "Lust auf Kaffee?", "Wie läuft’s?"];
  else local = ["Guten Abend!", "Schon Feierabend?", "Wie war dein Tag?"];

  return local.flatMap((phrase, index) => [phrase, ...regional.slice(index * 2, index * 2 + 2)]);
}
