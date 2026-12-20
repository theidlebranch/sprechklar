// Fixed phrases that are useful across situations. Count only complete token sequences.
export const essentials = [
  ["Guten Morgen", "Good morning"], ["Guten Tag", "Hello"], ["Guten Abend", "Good evening"],
  ["Wie geht es dir", "How are you? (informal)"], ["Wie geht es Ihnen", "How are you? (formal)"],
  ["Ich heiße", "My name is …"], ["Ich komme aus", "I come from …"], ["Ich wohne in", "I live in …"],
  ["Ich möchte", "I would like …"], ["Ich hätte gern", "I would like to have …"],
  ["Ich brauche", "I need …"], ["Ich suche", "I’m looking for …"], ["Ich nehme", "I’ll have …"],
  ["Ich mag", "I like …"], ["Ich esse gern", "I like eating …"], ["Ich trinke gern", "I like drinking …"],
  ["Können Sie", "Could you …? (formal)"], ["Kannst du", "Can you …? (informal)"],
  ["Kann ich", "Can I …?"], ["Darf ich", "May I …?"], ["Ich habe eine Frage", "I have a question"],
  ["Ich verstehe nicht", "I don’t understand"], ["Wie sagt man", "How do you say …?"],
  ["Was bedeutet", "What does … mean?"], ["Noch einmal", "One more time"], ["Etwas langsamer", "A little slower"],
  ["Wo ist", "Where is …?"], ["Wie komme ich", "How do I get …?"], ["Wie viel kostet", "How much does … cost?"],
  ["Um wie viel Uhr", "At what time?"], ["Haben Sie", "Do you have …?"], ["Gibt es", "Is there …?"],
  ["Das ist", "That is …"], ["Ich glaube", "I think …"], ["Ich finde", "I think / find …"],
  ["Ich muss", "I have to …"], ["Ich kann", "I can …"], ["Ich weiß nicht", "I don’t know"],
  ["Kein Problem", "No problem"], ["Alles klar", "All right"], ["Es tut mir leid", "I’m sorry"],
  ["Ja bitte", "Yes, please"], ["Nein danke", "No, thank you"], ["Vielen Dank", "Thank you very much"],
  ["Gern geschehen", "You’re welcome"], ["Bis bald", "See you soon"], ["Auf Wiedersehen", "Goodbye"],
].map(([label, meaning]) => ({ label: label!, meaning: meaning! }));

export function tokens(value: string) {
  return value.normalize("NFC").toLocaleLowerCase("de").match(/\p{L}+/gu) ?? [];
}

const phrases = essentials.map(({ label }) => ({ label, match: " " + tokens(label).join(" ") + " " }));

export function usage(messages: string[]) {
  const words = new Set<string>();
  const expressions = new Set<string>();
  const lines: string[] = [];
  for (const message of messages) {
    for (const sentence of message.split(/[.!?;\n]+/u)) {
      const forms = tokens(sentence);
      if (!forms.length) continue;
      forms.forEach(form => words.add(form));
      const line = " " + forms.join(" ") + " ";
      lines.push(line);
      for (const item of phrases) if (line.includes(item.match)) expressions.add(item.label);
    }
  }
  return { words: [...words], expressions: [...expressions], lines };
}

// These are optional conversation starters. Opening the guide does not record a use.
const starters: Record<string, string[]> = {
  "a1-u01-introductions": ["Guten Tag", "Ich heiße"],
  "a1-u02-profile": ["Ich komme aus", "Ich wohne in"],
  "a1-u03-family": ["Das ist", "Wie sagt man"],
  "a1-u04-furniture": ["Ich suche", "Wie viel kostet"],
  "a1-u05-objects": ["Was bedeutet", "Ich brauche"],
  "a1-u06-office": ["Ich habe eine Frage", "Können Sie"],
  "a1-u07-hobbies": ["Ich mag", "Ich finde"],
  "a1-u08-plans": ["Um wie viel Uhr", "Kannst du"],
  "a1-u09-food": ["Ich möchte", "Ich esse gern"],
  "a1-u10-travel": ["Wie komme ich", "Um wie viel Uhr"],
  "a1-u11-routine": ["Ich muss", "Ich kann"],
  "a1-u12-trips": ["Ich möchte", "Bis bald"],
  "a1-u13-directions": ["Wo ist", "Wie komme ich"],
  "a1-u14-housing": ["Das ist", "Gibt es"],
  "a1-u15-city": ["Ich wohne in", "Ich finde"],
  "a1-u16-appointments": ["Es tut mir leid", "Kann ich"],
  "a1-u17-dreams": ["Ich möchte", "Ich glaube"],
  "a1-u18-health": ["Ich brauche", "Wie geht es dir"],
  "a1-u19-people": ["Das ist", "Ich glaube"],
  "a1-u20-chores": ["Kannst du", "Ich muss"],
  "a1-u21-rules": ["Darf ich", "Ich finde"],
  "a1-u22-clothes": ["Ich suche", "Ich nehme"],
  "a1-u23-weather": ["Ich glaube", "Ich brauche"],
  "a1-u24-celebrations": ["Vielen Dank", "Bis bald"],
  "a2-u06-shopping": ["Haben Sie", "Ich nehme"],
  "a2-u07-restaurant": ["Ich hätte gern", "Können Sie"],
  "a2-u08-doctor-appointment": ["Ich brauche", "Ich habe eine Frage"],
  "a2-u01-jobs": ["Ich muss", "Ich kann"],
  "a2-u02-family-stories": ["Das ist", "Ich glaube"],
  "a2-u03-furnishing": ["Ich finde", "Ich brauche"],
  "a2-u04-magazine": ["Ich finde", "Ich glaube"],
  "a2-u05-excursions": ["Wie viel kostet", "Ich möchte"],
  "a2-u09-weekend": ["Kannst du", "Ich kann"],
  "a2-u10-travel-notes": ["Das ist", "Bis bald"],
  "a2-u11-meetups": ["Um wie viel Uhr", "Es tut mir leid"],
  "a2-u12-events": ["Um wie viel Uhr", "Gibt es"],
  "a2-u13-advice": ["Ich brauche", "Ich glaube"],
  "a2-u14-fitness": ["Ich möchte", "Ich kann"],
  "a2-u15-meals": ["Ich esse gern", "Ich trinke gern"],
  "a2-u16-support": ["Es tut mir leid", "Wie geht es dir"],
  "a2-u17-priorities": ["Ich finde", "Ich brauche"],
  "a2-u18-documentary": ["Ich glaube", "Ich finde"],
  "a2-u19-reviews": ["Ich finde", "Ich esse gern"],
  "a2-u20-good-news": ["Vielen Dank", "Das ist"],
  "a2-u21-interviews": ["Ich habe eine Frage", "Können Sie"],
  "a2-u22-surprises": ["Ich glaube", "Das ist"],
  "a2-u23-travel-posts": ["Wie komme ich", "Wo ist"],
  "a2-u24-story-club": ["Ich glaube", "Ich weiß nicht"],
  "b1-u01-character": ["Das ist", "Ich finde"],
  "b1-u02-internship": ["Ich finde", "Ich habe eine Frage"],
  "b1-u03-housing-data": ["Ich wohne in", "Ich glaube"],
  "b1-u04-complaints": ["Können Sie", "Ich möchte"],
  "b1-u05-media": ["Ich glaube", "Ich finde"],
  "b1-u06-dinner": ["Gibt es", "Vielen Dank"],
  "b1-u07-pets": ["Ich möchte", "Ich habe eine Frage"],
  "b1-u08-strengths": ["Ich kann", "Ich finde"],
  "b1-u09-wellbeing": ["Ich möchte", "Ich finde"],
  "b1-u10-mishaps": ["Es tut mir leid", "Ich hätte gern"],
  "b1-u11-happy-moments": ["Ich glaube", "Das ist"],
  "b1-u12-company-events": ["Vielen Dank", "Es tut mir leid"],
  "b1-u13-misunderstandings": ["Was bedeutet", "Ich verstehe nicht"],
  "b1-u14-courses": ["Ich finde", "Ich möchte"],
  "b1-u15-applications": ["Ich kann", "Ich möchte"],
  "b1-u16-youth": ["Wie geht es dir", "Ich glaube"],
  "b1-u17-biography": ["Das ist", "Ich glaube"],
  "b1-u18-news": ["Ich finde", "Ich glaube"],
  "b1-u19-tourism": ["Ich habe eine Frage", "Ich glaube"],
  "b1-u20-hut-rules": ["Darf ich", "Ich muss"],
  "b1-u21-promotion": ["Wie komme ich", "Gibt es"],
  "b1-u22-history": ["Ich glaube", "Ich hätte gern"],
  "b1-u23-agreement": ["Ich finde", "Kein Problem"],
  "b1-u24-convictions": ["Ich glaube", "Ich finde"],
};

export function lessonEssentials(unit: string) {
  return essentials.filter(item => starters[unit]?.includes(item.label));
}
