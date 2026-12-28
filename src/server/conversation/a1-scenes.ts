// A visit changes the exchange, not just the wording of a final question.
// See docs/conversation-design.md. Only the partner receives the direction.
type Visit = { goals: [string, string]; direction: string };
type Scene = {
  setting: string;
  setup: string;
  start: string[];
  visits: [Visit, Visit, Visit];
  finish: string[];
  written?: boolean;
};

export const a1Scenes: Readonly<Record<string, Scene>> = {
  "new-colleague": {
    setting: "Office kitchen",
    setup: "It’s your first morning at work. Lea is showing you around. In the kitchen she says, “Alex, das ist unser neues Teammitglied.” She steps aside to make coffee. Alex says hello.",
    start: ["Introduce yourself to Alex by name", "Say which team you’ve joined", "Use du to ask Alex how they are", "Say how you feel on your first day"],
    visits: [
      { goals: ["Ask what Alex does on the team", "Describe your own job"], direction: "You help customers by phone. Ask what the newcomer will do." },
      { goals: ["Ask where Alex usually works", "Say where you’ll be working today"], direction: "You split your week between home and the office." },
      { goals: ["Ask where the team has lunch", "Say whether you’d like to join them"], direction: "The team eats together in the courtyard. Invite the newcomer along." },
    ],
    finish: ["Say goodbye"],
  },
  "language-course": {
    setting: "Before class",
    setup: "On your first day at a new language school you walk into a classroom. You know nobody. Another student moves a bag off the next chair and offers you the seat.",
    start: ["Thank the student and accept the seat", "Give your name and ask theirs", "Say where you’re from", "Use du to ask how your classmate is"],
    visits: [
      { goals: ["Ask where your classmate comes from", "Say whether you know that place"], direction: "Introduce yourself as Alex when asked. You’re from Berlin." },
      { goals: ["Ask which course they’re taking", "Tell them which class you’re here for"], direction: "Give your name as Alex. Two courses use this room today." },
      { goals: ["Ask which languages your classmate speaks", "Name a language you both speak"], direction: "Give your name as Alex when asked. You speak a little German too." },
    ],
    finish: ["Say goodbye"],
  },
  "reception": {
    setting: "Visitor reception",
    setup: "You and your colleague Jonas arrive at an unfamiliar office for a ten o’clock project meeting with Frau Klein. The receptionist greets you from behind the desk.",
    start: ["Greet the receptionist using Sie", "Introduce yourself with ich bin", "Introduce Jonas with das ist", "Say you’re here for a project meeting with Frau Klein"],
    visits: [
      { goals: ["Ask which room to go to", "Repeat the room number back"], direction: "Find both names and give room 5 when asked." },
      { goals: ["Ask for two visitor badges", "Spell your colleague’s name"], direction: "Check the visitor list yourself. Ask how to spell Jonas’s name for his badge." },
      { goals: ["State the appointment time", "Ask where you can wait"], direction: "There are two appointments. Once you know the time, explain that the meeting room is still occupied." },
    ],
    finish: ["Say goodbye"],
  },
  "directory": {
    setting: "HR desk",
    setup: "Your manager sends you to HR to find your new office. You knock and Frau Keller invites you in with the staff directory open.",
    start: ["Greet her and give your name", "Tell her where you’re from and what you do", "Ask for your office number", "Read the number back to check it"],
    visits: [
      { goals: ["Ask which floor the office is on", "Ask where the stairs are"], direction: "It’s on the second floor." },
      { goals: ["Ask what number colleagues should dial to reach your desk", "Read the phone number back"], direction: "Give a short internal phone number with two similar digits." },
      { goals: ["Ask how to get to your office", "Ask where to find stairs you can use"], direction: "Mention the main stairs are closed. Give the location of the other stairs by the lift only when asked." },
    ],
    finish: ["Say goodbye"],
  },
  "bio": {
    setting: "Club registration table",
    setup: "You walk over to the sign-up table at a club open day. Alex asks if you’d like to make a member profile.",
    start: ["Say yes and give your name", "Tell Alex where you’re from and what you do", "Ask where Alex comes from", "React to the place Alex names"],
    visits: [
      { goals: ["Ask where Alex lives now", "Describe where you live now"], direction: "You live near the club." },
      { goals: ["Ask about languages at the club", "Offer one you speak"], direction: "You need a language for the welcome note." },
      { goals: ["Ask when members meet", "Choose a day you can come"], direction: "Offer Monday and Friday evenings." },
    ],
    finish: ["Say goodbye"],
  },
  "photo": {
    setting: "Café table",
    setup: "You show Lena a family photo on your phone. Your aunt is in the middle, with your two cousins on either side. Lena asks who they are. Your aunt lives nearby. Your cousins Mia and Ben live in Berlin. Mia is on the left and Ben wears glasses. All three speak German. Mia also speaks French and Ben speaks English. You saw them all last Sunday.",
    start: ["Introduce your aunt", "Introduce both cousins together", "Say which languages each person speaks"],
    visits: [
      { goals: ["Ask who looks familiar", "Tell Lena when you last saw that relative"], direction: "After the introductions, say one face looks familiar. When asked who, mention the aunt from a birthday party." },
      { goals: ["Name the cousin on the left", "Describe how to recognise Ben"], direction: "You’re interested in the family resemblance. Let the learner identify both cousins." },
      { goals: ["Ask who Lena would like to meet", "Say where that person lives"], direction: "Choose one of the relatives already introduced." },
    ],
    finish: ["Say goodbye"],
  },
  "translation": {
    setting: "Apartment hallway",
    setup: "Tim knocks on your door. He has guests coming and asks whether someone in your family can translate for them.",
    start: ["Ask which languages Tim’s guests speak", "Name two people and explain how each is related to you", "Compare their languages with yours"],
    visits: [
      { goals: ["Ask when the guests arrive", "Say who’s free then"], direction: "They arrive this evening." },
      { goals: ["Ask how many guests need help", "Suggest who could help each guest"], direction: "You have two guests. One speaks English, the other German." },
      { goals: ["Ask what Tim needs translated", "Say who could help with that task"], direction: "It’s a phone call." },
    ],
    finish: ["Say goodbye"],
  },
  "showroom": {
    setting: "Furniture showroom",
    setup: "Your kitchen fits a table up to 90 cm wide. You have €80 to spend. In a furniture shop, Frau Hoffmann is arranging chairs beside a table. You approach her.",
    start: ["Ask for help finding a small kitchen table", "Say how many people need to sit at it", "Ask the price of the table she shows you", "Use er to say whether it feels sturdy enough"],
    visits: [
      { goals: ["Ask how wide the table is", "Choose a size that fits"], direction: "Offer widths of 80 and 120 cm." },
      { goals: ["Tell her your price limit", "Ask for a table within your budget"], direction: "The first table costs €100. There is also a smaller one for €70." },
      { goals: ["Ask which colours are available", "Decide whether to wait"], direction: "Only the display colour is in stock. Offer to order another colour for next week." },
    ],
    finish: ["Say whether you’ll buy the table", "Say goodbye"],
  },
  "sale": {
    setting: "Furniture shop",
    setup: "You’re working on the shop floor. Herr Braun stops by a sofa and looks around for assistance. You walk over and he greets you. The display sofa is grey and has a washable cover. Your price list says €350. The sofa is two metres wide and comes in grey or blue. A smaller one costs €250.",
    start: ["Offer help using Sie", "Ask what sort of sofa he needs", "Quote the price of the sofa beside you", "Use es to explain one advantage of the sofa"],
    visits: [
      { goals: ["Ask about the room", "Describe the sofa’s size"], direction: "You have little space." },
      { goals: ["Ask what the shopper wants to spend", "Offer a sofa within budget"], direction: "Your limit is €300." },
      { goals: ["Ask which colour he likes", "Offer a colour from your range"], direction: "You dislike the display colour." },
    ],
    finish: ["Say goodbye"],
  },
  "counter": {
    setting: "Shop counter",
    setup: "While you’re paying, you notice a small metal tool by the till. The clerk has finished scanning your shopping. You point to the tool because you don’t know its German name.",
    start: ["Ask what this tool is called in German", "Ask to hear the name again", "Repeat the name with its article"],
    visits: [
      { goals: ["Ask how to spell the name", "Spell it back"], direction: "It’s a bottle opener. Spell the name slowly." },
      { goals: ["Ask what the tool does", "Say whether you use one at home"], direction: "It’s a bottle opener. Explain its use only when asked." },
      { goals: ["Ask how much the tool costs", "Say whether to add it to your shopping"], direction: "The tool is a bottle opener. It costs four euros and can still be added." },
    ],
    finish: ["Say goodbye"],
  },
  "label": {
    setting: "Supermarket aisle",
    setup: "You’re restocking the drinks aisle. Mara hands you a blue glass bottle and two new price cards for the shelf. The bottle already has a label that says 500 ml. Mara has the price list. One card says €2 and the other €3.",
    start: ["Say you need the price list to choose the right card", "Describe the bottle’s colour and material", "Ask what product name to look for on the shelf cards"],
    visits: [
      { goals: ["Ask how much this bottle costs", "Read back the price on the matching card"], direction: "The correct card says two euros." },
      { goals: ["Ask which size goes with the €2 card", "Tell Mara the size on your bottle"], direction: "The €2 price is for 500 ml. Ask which size the learner has." },
      { goals: ["Ask where the bottle goes", "Say which shelf you’ll put the price card on"], direction: "Blue bottles go on the top shelf, above the clear ones." },
    ],
    finish: ["Thank Mara for helping with the price card", "Say goodbye"],
  },
  "phone": {
    setting: "Service call",
    setup: "The large office printer keeps jamming. It’s too heavy to move. You call the repair company from the office to arrange a visit. Herr Krüger answers. Your office is on the first floor at Marktstraße 8 and closes at five.",
    start: ["Introduce yourself and your company", "Describe the printer problem", "Ask for a technician to come to the office"],
    visits: [
      { goals: ["Offer two slots, Tuesday morning and Thursday afternoon", "Ask for an exact time on the day that works"], direction: "Thursday works. Offer three o’clock when asked." },
      { goals: ["Give the office address and floor", "Offer two times on Wednesday when someone can let him in"], direction: "Record the location. Choose the later slot because of travel time." },
      { goals: ["Ask how long the repair usually takes", "Offer two Friday times that allow the repair to finish by five"], direction: "Allow an hour. Accept the first workable time." },
    ],
    finish: ["Confirm the agreed day and time", "End the call politely"],
  },
  "email": {
    setting: "Email exchange",
    setup: "Paul emails to suggest a Monday planning meeting. You’re away on Monday. Send your greeting, reason and proposal together. After Paul replies, confirm the arrangement and sign off.",
    written: true,
    start: ["Greet Paul and name the meeting", "Say you’re away on Monday"],
    visits: [
      { goals: ["Propose Tuesday instead", "Ask whether ten o’clock suits him"], direction: "Accept Tuesday at ten in one email." },
      { goals: ["Offer Wednesday or Friday", "Ask Paul to choose a day and give a time"], direction: "Choose Friday and propose eleven in one reply." },
      { goals: ["Propose Thursday at two in the office", "Ask whether Paul can attend in person"], direction: "You’ll be working from home. Suggest a video call at that time." },
    ],
    finish: ["Confirm the arrangement in your reply", "Sign off politely"],
  },
  "music": {
    setting: "After band rehearsal",
    setup: "Felix just played a guitar solo. You know the opening chords but can’t play the fast ending. You walk over while he still has his guitar out.",
    start: ["Compliment Felix on the solo", "Say you can play the opening chords", "Explain that the fast ending is hard for you"],
    visits: [
      { goals: ["Ask Felix to play the last few notes slowly", "Ask where to put your first finger"], direction: "Play the ending slowly and name a string when asked." },
      { goals: ["Ask when you can practise the ending together", "Suggest a time that fits"], direction: "You can only practise at weekends." },
      { goals: ["Ask to try the ending on his guitar", "Agree on which guitar to practise on"], direction: "Explain that the band’s guitar must stay here. Offer a spare guitar for practice." },
    ],
    finish: ["Thank Felix for helping with the solo", "Say goodbye"],
  },
  "studio": {
    setting: "Art club",
    setup: "You’re sketching a face at a shared table. Sara stops beside your chair and compliments your drawing. You’re happy with the eyes but struggling with the nose.",
    start: ["Thank Sara", "Say you can draw eyes well", "Tell her the nose is difficult"],
    visits: [
      { goals: ["Use kannst du to ask Sara to draw a nose", "Ask which line to draw first"], direction: "Start with a short line down the middle." },
      { goals: ["Ask Sara to show each step with kannst du", "Ask her to repeat one step slowly"], direction: "Show the first two steps together, then slow down." },
      { goals: ["Use kannst du to ask Sara to look at your sketch", "Ask what to change first"], direction: "Suggest one small change to the nose." },
    ],
    finish: ["Tell Sara what you’ll try next", "Say goodbye"],
  },
  "cinema": {
    setting: "Phone call",
    setup: "Mia calls as you leave work. She has two cinema tickets for tonight and asks if you’d like to come. You’re interested and free after six.",
    start: ["Thank Mia for inviting you", "Say you’d like to go to the cinema", "Start with a time to say when you’re free"],
    visits: [
      { goals: ["Ask what film the tickets are for", "Say whether you like that kind of film"], direction: "It’s a comedy at eight. You can exchange the tickets." },
      { goals: ["Ask when the film starts", "Suggest a showing you can attend"], direction: "The tickets are for five. An eight o’clock showing is available." },
      { goals: ["Ask where the seats are", "Tell Mia whether those seats work for you"], direction: "The seats are in different rows. You can change them." },
    ],
    finish: ["Suggest where to meet or offer another evening", "End the call politely"],
  },
  "invite": {
    setting: "Picnic messages",
    setup: "You’ve invited two classmates to a picnic by the park fountain, next to the playground. Message Ben with the time and place together. Saturday and Sunday both work for you.",
    written: true,
    start: ["Invite Ben for Saturday", "Give a time and meeting place", "If Saturday doesn’t work, suggest Sunday with Am Sonntag"],
    visits: [
      { goals: ["Ask what Ben would like to eat", "Tell him what you’ll bring"], direction: "Decline Saturday. Accept Sunday when offered. Mention cake only when asked about food." },
      { goals: ["Tell Ben who you’ve invited", "Say whether he can bring a friend"], direction: "Decline Saturday. You can do Sunday. Ask if a visiting friend can join." },
      { goals: ["Ask if he knows the meeting spot", "Describe a landmark near it"], direction: "Decline Saturday. Accept Sunday when offered. When asked, say you don’t know where the fountain is." },
    ],
    finish: ["Confirm the picnic plan", "Sign off politely"],
  },
  "order-coffee": {
    setting: "Café table",
    setup: "You sit by the window. Frau Sommer comes over with a menu. You want coffee and a snack.",
    start: ["Order a coffee with möchte", "Say what you like to eat with coffee"],
    visits: [
      { goals: ["Ask what cake is available", "Choose a slice or decline"], direction: "Offer apple cake when asked." },
      { goals: ["Ask which coffee sizes are available", "Choose a size"], direction: "Only medium and large cups are left." },
      { goals: ["Order a snack and ask how you can pay", "Ask for the total for your coffee and snack"], direction: "You only take cash. Give a price for the order." },
    ],
    finish: ["Confirm your order and thank Frau Sommer", "Say goodbye"],
  },
  "wrong-drink": {
    setting: "Café table",
    setup: "You ordered coffee. Frau Sommer sets down tea and starts to turn away. You speak before she leaves.",
    start: ["Politely get her attention", "Say you ordered coffee and received tea", "Ask for the coffee with möchte"],
    visits: [
      { goals: ["Say how you take your coffee", "Ask her to take the tea back"], direction: "You can replace it immediately. Ask about milk." },
      { goals: ["Ask when she can bring the coffee", "Say whether you can wait"], direction: "Mention a delay when asked for coffee. Give a ten-minute wait when asked how long." },
      { goals: ["Ask what drinks she can bring instead", "Choose a replacement or cancel the drink"], direction: "When asked for coffee, explain that the machine has stopped. Offer another drink." },
    ],
    finish: ["Thank her for sorting out the order", "Say goodbye"],
  },
  "dinner": {
    setting: "Dinner at home",
    setup: "Emma arrives as you finish making onion soup. You invite her to the table. There’s also bread, salad and fruit. You haven’t served her yet.",
    start: ["Welcome Emma", "Tell her what’s on the table", "Say what you normally eat and what you dislike"],
    visits: [
      { goals: ["Ask which dish she’d like first", "Offer her a portion of that dish"], direction: "You’d like to start with soup. After the offer, accept and thank the host. Mark a pause for eating in the same reply, then say you’ve finished." },
      { goals: ["Ask if there’s anything she doesn’t eat", "Offer a dish she can eat"], direction: "You avoid onions. The soup contains onions but the salad doesn’t. After the offer, accept and thank the host. Mark a pause for eating in the same reply, then say you’ve finished." },
      { goals: ["Ask how hungry she is", "Offer a large or small portion"], direction: "You’ve eaten a late lunch. After the offer, accept and thank the host. Mark a pause for eating in the same reply, then say you’ve finished." },
    ],
    finish: ["After she finishes, offer her more of the dish she chose", "Say goodbye"],
  },
  "breakfast": {
    setting: "Breakfast table",
    setup: "After staying at Noah’s overnight, you follow the smell of toast to the kitchen. Noah invites you to sit and asks what you usually eat.",
    start: ["Say good morning", "Describe your usual breakfast", "Say whether you’re hungry this morning"],
    visits: [
      { goals: ["Ask what bread he has", "Say how many rolls or slices you’d like"], direction: "Offer fresh rolls." },
      { goals: ["Ask if there’s milk", "Say whether a drink without milk is fine"], direction: "There’s no milk left. Offer juice or tea." },
      { goals: ["Ask what fruit is available", "Suggest how to share it"], direction: "There’s one apple left." },
    ],
    finish: ["Ask for a drink with möchte", "Compliment the food", "Say goodbye"],
  },
  "station": {
    setting: "Train station ticket window",
    setup: "You want to take the next train to Augsburg. The board says 10:15, platform 3. You reach the front of the queue and the clerk calls you over. You have ten minutes to change trains in Augsburg.",
    start: ["Ask for a ticket to Augsburg", "Say you want the next train", "Tell the clerk the time you saw on the board"],
    visits: [
      { goals: ["Ask what the ticket costs", "Choose a ticket from the fares offered"], direction: "Explain the fares. As you issue the ticket, a departure update arrives. During the ticket purchase, announce a change to 10:25 from platform 5 before asking for confirmation." },
      { goals: ["Explain how long you have to change in Augsburg", "Ask whether you can still make the connection"], direction: "When the learner mentions the board, announce the new departure at 10:25 from platform 5 and a ten-minute delay into Augsburg. Suggest a later connection only when asked." },
      { goals: ["Ask which end of the platform to use", "Repeat where to board"], direction: "When the learner mentions the board, announce the new departure at 10:25 from platform 5. Two trains will share it. Say the Augsburg train stops at the front only when asked." },
    ],
    finish: ["Repeat the new platform number", "Confirm the new time with fährt … ab", "Say goodbye"],
  },
  "call": {
    setting: "Phone call from the train",
    setup: "You’re on the train with a suitcase, half an hour from the city. You hear “Ankunft 18 Uhr, Gleis 4”. Lina was planning to collect you by car. You call her at home.",
    start: ["Say you’re calling from the train", "Give your time and platform with komme … an", "Ask if Lina can still pick you up"],
    visits: [
      { goals: ["Ask where she’ll wait", "Repeat the meeting point"], direction: "You’ll wait by the station exit." },
      { goals: ["Ask whether anyone is coming with Lina", "Ask if there’s room for your suitcase"], direction: "Your brother is coming too. There’s room in the back." },
      { goals: ["Ask if she plans to drive through town or take the ring road", "Suggest a route home based on traffic"], direction: "There’s heavy traffic in the centre." },
    ],
    finish: ["Confirm the pickup", "End the call politely"],
  },
  "typical-day": {
    setting: "Courtyard",
    setup: "You meet Ines at the mailboxes after work. She remembers seeing you home early yesterday and asks if that’s your usual routine.",
    start: ["Tell her when your day usually starts", "Describe what you normally do after work", "Explain what you did differently yesterday with habe"],
    visits: [
      { goals: ["Ask when Ines starts work", "Compare your start times"], direction: "You start early." },
      { goals: ["Ask when Ines takes her lunch break", "Say when you ate yesterday"], direction: "You worked through lunch yesterday." },
      { goals: ["Ask about her evening", "Tell her what you did after dinner"], direction: "You work late." },
    ],
    finish: ["Say goodbye"],
  },
  "weekend-plans": {
    setting: "Bus stop",
    setup: "On Friday afternoon you’re waiting in line to board the bus home. Your friend Tom joins the queue behind you and asks what you usually do on weekends.",
    start: ["Tell him about a normal Saturday", "Describe your usual Sunday", "Use habe to say what you did last Saturday instead"],
    visits: [
      { goals: ["Ask what Tom does on Sundays", "Say how your Sundays compare"], direction: "You visit family and enjoy walks." },
      { goals: ["Ask about his last Saturday", "Say who you spent yours with"], direction: "You had to work." },
      { goals: ["Ask when he’s free", "Suggest a short weekend activity"], direction: "You have one hour free on Saturday morning." },
    ],
    finish: ["Say goodbye"],
  },
  "yesterday": {
    setting: "Shared kitchen",
    setup: "Kim moved in three days ago. She was away yesterday and hasn’t learned your routine. You meet over breakfast. Kim asks when you normally use the kitchen so you can share it.",
    start: ["Say when you usually have breakfast", "Explain your daytime routine and when you normally cook dinner", "Describe one change yesterday morning with habe", "Describe a second change after work with habe"],
    visits: [
      { goals: ["Ask when Kim needs the kitchen in the morning", "Suggest a breakfast time for yourself"], direction: "You leave early for work." },
      { goals: ["Ask when Kim usually cooks", "Propose separate cooking times"], direction: "You get home at the same time most evenings." },
      { goals: ["Ask which evenings Kim is home", "Suggest a night to cook together"], direction: "You’re home on Friday." },
    ],
    finish: ["Confirm the kitchen arrangement", "Say goodbye"],
  },
  "party": {
    setting: "School lunch break",
    setup: "You and Jana are friends in the same class. At lunch she sits next to you in the school cafeteria. She missed a classmate’s birthday party and spots a party photo on your phone.",
    start: ["Tell Jana whose party it was", "Say how you got there using bin", "Describe something you did with habe"],
    visits: [
      { goals: ["Name a song you heard at the party", "Ask if Jana knows it"], direction: "You recognise the band but want to know the song." },
      { goals: ["Name a classmate in the picture", "Say what you did together"], direction: "You missed seeing your classmates and ask about the group photo." },
      { goals: ["Describe the place in the picture", "Explain how you got home"], direction: "You’ve never been to that part of town." },
    ],
    finish: ["Tell Jana your favourite moment", "Say goodbye"],
  },
  "trip": {
    setting: "Office break room",
    setup: "You return to work on Monday. Alex spots a souvenir by your lunch bag and asks where you went.",
    start: ["Name your destination", "Describe the journey using bin and a participle", "Say what you visited using habe and a participle"],
    visits: [
      { goals: ["Ask if Alex knows the area", "Name your favourite stop"], direction: "You know the old town." },
      { goals: ["Ask about Alex’s weekend weather", "Compare what you did outdoors"], direction: "It rained all weekend. Mention that you went for a walk in the rain." },
      { goals: ["Ask how Alex usually travels", "Compare that with your trip home"], direction: "You avoid trains after a delay." },
    ],
    finish: ["Say goodbye"],
  },
  "hotel": {
    setting: "Outside the train station",
    setup: "You and Herr Malik stand together at the main exit under a clock. He unfolds a street map and asks for Hotel Maritim. On his map, Bahnhofstraße runs straight ahead to a square with a fountain. The hotel is on the left between a bank and a church.",
    start: ["Offer to show the route on his map", "Name the street directly in front of you", "Tell him to walk straight to the square"],
    visits: [
      { goals: ["Tell him which side the hotel is on", "Describe the fountain he’ll see at the square"], direction: "Ask which side of the square to look at." },
      { goals: ["Ask if he can find the church on his map", "Use the fountain to explain where to turn"], direction: "The church is marked, but the bank isn’t." },
      { goals: ["Ask him to repeat the directions", "Confirm or correct the direction he gives"], direction: "Repeat the route but mix up left and right." },
    ],
    finish: ["Use zwischen to place the hotel between the bank and the church", "Say goodbye"],
  },
  "map": {
    setting: "Phone call from the street",
    setup: "You stop outside a bank next to a bakery. You call the hotel to get the whole route before you start walking. The receptionist is at the hotel and can’t see you.",
    start: ["Say you’re a guest trying to find the hotel", "Describe your position with vor and neben", "Ask for directions from the bank to the hotel"],
    visits: [
      { goals: ["Ask for a landmark near the hotel", "Say which sign you’ll look for"], direction: "From the bank, walk straight to the square. The hotel is on the right. Give the route first. Mention the large green pharmacy sign opposite the hotel only when asked for a landmark." },
      { goals: ["Ask how long the walk takes", "Ask whether there’s a shorter way"], direction: "From the bank, walk straight to the square. The hotel is on the right. The walk takes ten minutes. The shorter path through the park is closed." },
      { goals: ["Ask which entrance to use", "Ask how to recognise the door"], direction: "From the bank, walk straight to the square. The hotel is on the right. The main entrance is shut. The side door is blue." },
    ],
    finish: ["Summarise the route before you start walking", "End the call politely"],
  },
  "viewing": {
    setting: "Otto’s balcony",
    setup: "You step onto Otto’s balcony together. You can see trees and a small table. Your own balcony is smaller, seats two and gets morning sun. Otto asks what your balcony at home is like.",
    start: ["Describe your own balcony with mein", "Tell Otto what you like about his using deinen", "Use er to say whether yours is bigger or smaller"],
    visits: [
      { goals: ["Mention the trees you can see", "Describe what you see from home"], direction: "You enjoy the trees in summer. Respond to the comparison." },
      { goals: ["Ask how many people usually sit outside", "Say how many can sit on yours"], direction: "You usually eat here alone with room for one guest." },
      { goals: ["Ask when the balcony gets sun", "Compare it with the light at home"], direction: "You get sun in the evening only." },
    ],
    finish: ["Say goodbye"],
  },
  "listing": {
    setting: "Rental advert on a laptop",
    setup: "Dina shows you an advert for a two-room flat with a balcony for €700. You’ve seen each other’s balconies. Yours is smaller than the one in the advert. Dina’s has flowers. Your budget is €750 including heating. The advert shows a living room and a bedroom. The balcony opens off the living room.",
    start: ["Tell Dina how many rooms the advert lists and what the rent is", "Compare the advertised balcony with yours using meiner", "Say what you like about Dina’s own balcony using deinen"],
    visits: [
      { goals: ["Ask which way the advertised living room faces", "Say whether it would be bright enough for you"], direction: "The advert says the living room faces south." },
      { goals: ["Ask whether the advertised bedroom has space for a desk", "Explain what you would put in that room"], direction: "The bedroom is small, with space for a bed and a narrow desk." },
      { goals: ["Ask which costs the €700 covers", "Say whether the total fits your budget"], direction: "Heating costs €80 extra." },
    ],
    finish: ["Tell Dina whether you want a viewing", "Say goodbye"],
  },
  "moving": {
    setting: "Building entrance",
    setup: "After viewing a flat in Giesing, you approach Herr Vogel, a resident collecting his post. You’re deciding whether to move here. You often finish work at eight.",
    start: ["Greet him politely and say you’re considering the flat", "Ask if there’s a park nearby using gibt es", "Ask where the nearest supermarket is"],
    visits: [
      { goals: ["Ask if there’s a café near the park", "Ask which street it’s on"], direction: "There’s a café on the street behind the park." },
      { goals: ["Ask when the supermarket closes", "Ask if another shop is open after eight"], direction: "The nearest shop closes at seven. A smaller shop stays open later." },
      { goals: ["Ask where the nearest bus stop is", "Repeat its name"], direction: "It’s called Marktplatz. It moved to the market square." },
    ],
    finish: ["Tell him one thing you like about the neighbourhood", "Say goodbye"],
  },
  "guide": {
    setting: "Apartment stairs",
    setup: "You met Aylin when she moved into the building yesterday and already exchanged names. Today she stops you on the stairs and asks where to get coffee in Giesing. Café Linde is five minutes away by the park and opens every day.",
    start: ["Greet Aylin by name", "Use es gibt to describe what’s nearby"],
    visits: [
      { goals: ["Ask what she likes to do nearby", "Describe a walk to the café"], direction: "You enjoy walking." },
      { goals: ["Ask how much time she has", "Tell her how long the walk takes"], direction: "You have ten minutes." },
      { goals: ["Ask when she wants to go", "Tell her whether the café is open then"], direction: "You want to go on Sunday." },
    ],
    finish: ["Recommend the café and explain what you like about it", "Say goodbye"],
  },
  "repair": {
    setting: "Follow-up phone call",
    setup: "Herr Koch agreed to fix your leaking tap at nine this morning. It’s ten, he hasn’t arrived and you have to leave for work. You call him again. You’ll be home after five.",
    start: ["Give your name and remind him of the nine o’clock booking", "Say you’re still waiting and ask what happened", "Tell him whether you can still wait this morning", "Explain you’re only home after five"],
    visits: [
      { goals: ["Ask what times he has this evening", "Choose a slot"], direction: "Apologise for missing the booking. Offer six or seven." },
      { goals: ["Ask when he expects to arrive", "Tell him how to reach you at the building"], direction: "Apologise. Offer six and mention that you couldn’t find the bell last time." },
      { goals: ["Ask for his next available evening", "Say whether that time suits you"], direction: "Apologise. Today is full. Offer tomorrow at six." },
    ],
    finish: ["Repeat the new day and time", "End the call politely"],
  },
  "cover": {
    setting: "Staff break room",
    setup: "Yesterday Alex missed your meeting about covering Friday’s shift. The shift is still two days away. Today Alex comes over to apologise. You can cover the morning but need to settle the details before lunch today. You have a printed shift schedule but don’t know which hours Alex needs you to cover.",
    start: ["Respond to the apology", "Ask which hours on Friday need cover", "Offer to cover the morning"],
    visits: [
      { goals: ["Ask which tasks need doing", "Say which task you can take"], direction: "Boxes need moving before the shop opens." },
      { goals: ["Ask where the shift starts", "Repeat the branch name"], direction: "When asked, name the other branch where the shift starts, Marktstraße." },
      { goals: ["Ask what to bring", "Offer to bring the schedule"], direction: "You need a printed copy and your printer is broken." },
    ],
    finish: ["Propose a time today before lunch and a place to meet", "Say goodbye"],
  },
  "audition": {
    setting: "Music school noticeboard",
    setup: "Rosa points out a pop audition poster as you leave class. She asks if you’d like to try out. You want someone to come for support.",
    start: ["Say you want to be a singer", "Tell Rosa which song you’d like to sing", "Ask Rosa to come with you", "Say you want to sing without a band"],
    visits: [
      { goals: ["Ask where the audition is", "Ask which room to look for"], direction: "It’s in the next building, room 7." },
      { goals: ["Ask how long you can sing", "Choose a part of your song that fits"], direction: "There’s one minute per singer." },
      { goals: ["Ask what times are available", "Choose a time you can make"], direction: "The first slot is taken. Offer two later slots." },
    ],
    finish: ["Tell Rosa what you’ll do next", "Say goodbye"],
  },
  "future": {
    setting: "Bus stop after a careers fair",
    setup: "Your class visited a careers fair. You and Elias went to different stalls and haven’t spoken since. At the bus stop he shows you a leaflet from the stall he visited.",
    start: ["Ask which job Elias learned about", "Ask if he wants to do that job", "Say which job you want using will", "Explain what you’d like to do next using möchte"],
    visits: [
      { goals: ["Ask where he could work", "Say where you’d like to work"], direction: "You’re looking at jobs in town." },
      { goals: ["Ask when the next training course starts", "Say when you could start"], direction: "The next course is in autumn." },
      { goals: ["Ask what else interests him", "Name a second job you’d consider"], direction: "You liked two different stalls." },
    ],
    finish: ["Say whether your plan includes a course", "Say goodbye"],
  },
  "cold": {
    setting: "Phone call from home",
    setup: "You stayed home sick. Nina notices you missed class and calls to check on you. You pick up.",
    start: ["Thank Nina for calling", "Say where it hurts", "Ask what you should do", "Repeat her suggestion using ich soll"],
    visits: [
      { goals: ["Ask what you missed in class", "Ask Nina to send you the work"], direction: "There’s homework." },
      { goals: ["Ask about tomorrow’s class", "Say whether you think you can come"], direction: "The time has changed." },
      { goals: ["Ask when Nina can call again", "Agree on a time to talk"], direction: "You’re busy this evening but can call tomorrow at ten." },
    ],
    finish: ["End the call politely"],
  },
  "tea": {
    setting: "Shared kitchen",
    setup: "You and Sam share a flat with Max. You’ve just spoken to Max in his room. He has a cold and told you his doctor recommended tea and rest. Sam returns to the kitchen after dinner and asks why Max missed the meal.",
    start: ["Tell Sam you just spoke to Max", "Explain that Max has a cold", "Pass on the doctor’s advice to drink tea and rest using er soll"],
    visits: [
      { goals: ["Ask what’s left from dinner", "Offer to save Max a portion"], direction: "There’s soup left." },
      { goals: ["Ask when Sam can check on Max", "Offer to check on Max at another time"], direction: "You can check before bed." },
      { goals: ["Ask whether there’s any tea left", "Say who can get more"], direction: "You used the last tea bag this morning." },
    ],
    finish: ["Tell Sam what you’ll do for Max now", "Say goodbye"],
  },
  "reunion": {
    setting: "School reunion",
    setup: "Helena waves you over to an old class photo. You recognise the face of the pupil who sat beside you. You can identify her by the red jumper even if you’ve forgotten her name.",
    start: ["Express surprise", "Use erkannt to say you recognised your old desk neighbour", "Describe her appearance in the photo", "Say what she was like in class"],
    visits: [
      { goals: ["Ask who else Helena remembers", "Share a memory of another classmate"], direction: "Point out a pupil from the same class." },
      { goals: ["Say you’ve forgotten your desk neighbour’s name", "Ask Helena what her name was"], direction: "Her name was Anna. Supply it when asked." },
      { goals: ["Ask if Helena has seen your desk neighbour recently", "Ask how she looks today"], direction: "You met her last week. She now has short hair." },
    ],
    finish: ["Say goodbye"],
  },
  "visitor": {
    setting: "Outside your building",
    setup: "An old friend you and Peter met at a sports club stopped by this morning and left hours ago. You’re sitting outside after dinner when Peter, your neighbour, comes out and asks how your day went.",
    start: ["Tell Peter you had a surprise today", "Use besucht to say who visited you", "Describe how your friend looks now", "Use erzählt to share some news from the visit"],
    visits: [
      { goals: ["Ask when Peter last saw your friend", "Describe one change since Peter last saw your friend"], direction: "You last met at school." },
      { goals: ["Remind Peter where you all met", "Ask what he remembers about that place"], direction: "You remember the old sports club where you all met." },
      { goals: ["Ask whether Peter wants to get back in touch", "Offer to pass along a message"], direction: "You’d like to say hello but have lost touch." },
    ],
    finish: ["Say goodbye"],
  },
  "cleanup": {
    setting: "Shared kitchen",
    setup: "Guests arrive in half an hour. You and Kim still need to take out the rubbish and buy bread. The table is half set. The empty shopping bag is by the door. Kim asks what still needs doing. You need two loaves and some milk.",
    start: ["Tell Kim about the rubbish and the bread", "Offer to finish setting the table", "Ask Kim politely to take the rubbish downstairs using ihn", "Name the shopping bag, then ask Kim to take it along using sie"],
    visits: [
      { goals: ["Ask which bakery Kim plans to visit", "Say how many loaves you need"], direction: "You’ll go to the corner bakery." },
      { goals: ["Ask what else Kim can carry", "Suggest one more item for the guests"], direction: "There’s only room for one small thing." },
      { goals: ["Ask when Kim expects to be back", "Say when the guests arrive"], direction: "You expect to be back in twenty minutes." },
    ],
    finish: ["Thank Kim for helping", "Say goodbye"],
  },
  "diary": {
    setting: "Kitchen, then a private diary",
    setup: "You need to wipe the table and sweep the kitchen before dinner. Your sibling Luca walks in. Ask for help. Later, in your own diary, you can quote your request privately.",
    start: ["Tell Luca which chores are left", "Explain why you need help before dinner", "Ask which job Luca can take"],
    visits: [
      { goals: ["Ask Luca to wipe the table using a polite imperative", "Say which chore you’ll do"], direction: "Offer to clean the table." },
      { goals: ["Ask when Luca can start", "Use an imperative to ask Luca to call you then with mich"], direction: "Offer to sweep. When asked when, say you’re free in ten minutes. Leave the request to call to the learner." },
      { goals: ["Ask where the broom is", "Ask Luca to bring it using ihn"], direction: "Offer to sweep. The broom is by the fridge." },
    ],
    finish: ["Thank Luca for helping", "Say goodbye"],
  },
  "crossing": {
    setting: "On the way to the bus",
    setup: "You meet Joris on the pavement near a shortcut through the park. You walk together towards a crossing. He keeps checking his watch. As you reach a red light, he wants to hurry across.",
    start: ["Greet Joris", "Ask why he’s in a hurry"],
    visits: [
      { goals: ["Ask when the bus leaves", "Suggest taking the next bus together"], direction: "Say you’re rushing to catch a bus. Give the two-minute wait only when asked." },
      { goals: ["Ask where he needs to go", "Suggest a quicker route after you cross"], direction: "Say you’re late for class. When asked where, mention the school near the park." },
      { goals: ["Ask who he’s meeting", "Suggest sending them a message"], direction: "When asked why you’re rushing, give the reason. You’re meeting someone at the bus stop. Name your sister only if asked who." },
    ],
    finish: ["Explain what you must do at red and may do at green", "Give your opinion about waiting", "Say goodbye"],
  },
  "pool": {
    setting: "Pool entrance",
    setup: "Mila pauses by a sign reading “Duschen Pflicht, Rennen verboten”. She turns to you in the entrance corridor and asks what it means. The sign also shows closing time at six, a picnic area outside and changing rooms upstairs.",
    start: ["Explain the shower rule with müssen", "Explain the running ban with nicht dürfen", "Say what you think of the rules"],
    visits: [
      { goals: ["Ask when Mila plans to leave", "Tell her when the pool closes"], direction: "You don’t know the closing time." },
      { goals: ["Ask if Mila brought lunch", "Explain where she can eat"], direction: "You packed sandwiches." },
      { goals: ["Ask if she knows where to change", "Explain how to get to the changing rooms"], direction: "You haven’t found the changing rooms yet." },
    ],
    finish: ["Say goodbye"],
  },
  "outfit": {
    setting: "Clara’s room",
    setup: "Before a party Clara shows you three outfits on her bed. One has a blue jacket, one a black jacket and one a red coat. She holds up the jackets for your opinion.",
    start: ["Identify the two jackets by colour", "Compare them with viel schöner als", "Pick one of the three outfits using am schönsten"],
    visits: [
      { goals: ["Ask which colour Clara likes", "Name the colour you’d choose"], direction: "You prefer blue." },
      { goals: ["Ask which jacket belongs to Clara", "Say which jacket she should wear tonight"], direction: "The blue jacket is borrowed. The black one is yours." },
      { goals: ["Ask how the outfit fits", "Suggest an alternative outfit"], direction: "The favourite is too small." },
    ],
    finish: ["Say goodbye"],
  },
  "forum": {
    setting: "Public fashion forum",
    setup: "Henrik posted photos of a coat, a jacket and shoes. He wants help choosing an outfit. The photos show a long coat for €50, a short jacket for €40 and red shoes for €30. Give your opinion and ask one question in a single comment. Recommend an outfit after he replies.",
    written: true,
    start: ["Say whether you prefer the coat or the jacket", "Explain how the two look different", "Say what you like best about the shoes"],
    visits: [
      { goals: ["Ask what style he wants", "In your reply, explain which piece suits that style"], direction: "Respond once to the whole first comment. You like simple outfits." },
      { goals: ["Ask what colours he likes", "In your reply, suggest a combination he could wear"], direction: "Respond once to the whole first comment. You prefer dark colours." },
      { goals: ["Ask how much he wants to spend", "In your reply, pick the item worth buying first"], direction: "Respond once to the whole first comment. You have €50 and can only afford one item." },
    ],
    finish: ["Say whether the red shoes match your choice", "Sign off politely"],
  },
  "rain": {
    setting: "Phone call",
    setup: "Rain starts outside your window just before the picnic. You call Pia at her flat while she’s packing lunch. She picks up.",
    start: ["Say you’re calling about today’s picnic", "Describe the weather outside", "Explain with denn why you need a new plan"],
    visits: [
      { goals: ["Ask what Pia would enjoy instead", "Suggest somewhere dry"], direction: "You like museums." },
      { goals: ["Ask when she can leave", "Suggest a meeting time that fits"], direction: "You can leave after three, when the rain may stop." },
      { goals: ["Ask what she’s packed", "Suggest somewhere to eat the food"], direction: "You’ve already made sandwiches." },
    ],
    finish: ["Confirm the revised picnic plan", "End the call politely"],
  },
  "packing": {
    setting: "Video call",
    setup: "Anja calls from home with an open suitcase on camera. She’s visiting you in Munich tomorrow and asks what the weather is like. It’s sunny today. Tomorrow will be cooler with rain in the evening.",
    start: ["Describe today’s weather in Munich", "Compare it with tomorrow’s forecast", "Recommend something to pack and explain with denn"],
    visits: [
      { goals: ["Ask what Anja plans to do", "Choose suitable shoes"], direction: "You plan to walk a lot." },
      { goals: ["Ask how much room she has", "Pick one essential item"], direction: "Your bag is nearly full." },
      { goals: ["Ask when she’ll be outside", "Suggest a layer for that time"], direction: "You’re going out after dark." },
    ],
    finish: ["End the call politely"],
  },
  "birthday": {
    setting: "Birthday phone call",
    setup: "You call Greta on her birthday before she makes evening plans. She answers, unaware you’ve planned a treat.",
    start: ["Congratulate Greta", "Say what you’d love to do together", "Invite her using Würdest du …?"],
    visits: [
      { goals: ["Ask what Greta likes to eat", "Offer to bring a treat"], direction: "You love chocolate." },
      { goals: ["Ask who’s with her", "Say who can join the celebration"], direction: "A friend is visiting." },
      { goals: ["Ask when she’s free", "Propose a time that suits her"], direction: "You’re free after eight." },
    ],
    finish: ["Confirm the birthday plan", "End the call politely"],
  },
  "graduation": {
    setting: "Outside the exam hall",
    setup: "Sofia spots you by the results board and tells you she passed. You’ve both finished your exams. You’re planning a class celebration this weekend. You want to invite her but don’t know whether she’s free.",
    start: ["Congratulate Sofia", "Describe how you’d celebrate together with wir würden", "Invite her to celebrate this weekend"],
    visits: [
      { goals: ["If she accepts, ask whether she’d prefer the park or a café", "Suggest a meeting point based on her answer"], direction: "Accept the invitation. You’d prefer to be outside." },
      { goals: ["If the timing is difficult, ask which day would suit her", "Suggest a separate celebration on a day she’s free"], direction: "Say you’d love to come but are away this weekend. Mention Monday only when asked about another day." },
      { goals: ["Respond kindly if she can’t come", "Ask if she’d like a photo of the celebration"], direction: "Decline kindly. You can’t attend, but you’d love a photo." },
    ],
    finish: ["Say goodbye"],
  },
};
