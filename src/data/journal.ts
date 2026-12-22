export type ArticleBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'quote'; text: string; cite?: string };

export type JournalArticle = {
  id: string;
  category: string;
  title: string;
  excerpt: string;
  date: string;
  dateISO: string;
  readTime: string;
  image: string;
  imageAlt: string;
  imageWidths: number[];
  body: ArticleBlock[];
};

export const JOURNAL: JournalArticle[] = [
  {
    id: 'love-letter-to-lavender',
    category: 'Ingredients',
    title: 'A love letter to lavender',
    excerpt:
      'Why we steep, syrup and scatter Provence lavender — and the one rule we never break.',
    date: '14 May 2026',
    dateISO: '2026-05-14',
    readTime: '4 min read',
    image: 'journal-1',
    imageAlt: 'A vase of fresh lilac beside a cup of coffee and an open book on a linen tablecloth',
    imageWidths: [640, 1000],
    body: [
      {
        type: 'p',
        text: 'The first thing Camille ever made for Théo was not a cake. It was a small jar of lavender syrup, left on the counter of a borrowed kitchen with a note that said: “for your morning coffee.” He stirred it into a flat white, took one sip, and asked her to make another. A year later they signed the lease on a narrow, sunlit room off Ledbury Mews North.',
      },
      {
        type: 'p',
        text: 'We still make that syrup the same way: dried Provence lavender steeped gently in warm sugar syrup for exactly twenty minutes, then strained twice through muslin. Any longer and the cup turns soapy; any shorter and the perfume stays shy. Twenty minutes is the whole trick — and the one rule we never break.',
      },
      { type: 'h2', text: 'Cooking with flowers, gently' },
      {
        type: 'p',
        text: 'Flowers are quiet ingredients. They do not want to be shouted about. In the Lilac Mist Latte, lavender lives in the milk, not the espresso, so the coffee keeps its caramel edges. In the Violet Crème Brûlée, violet sugar is folded into the custard at the very last moment, alongside a pinch of sea salt, to keep it from tasting like a sweet shop.',
      },
      {
        type: 'quote',
        text: 'If you can taste the flower before you can name it, we have used just enough.',
      },
      {
        type: 'p',
        text: 'This spring we planted three long planters of lavender outside the kitchen window — mostly for the bees, partly for the view from the pastry bench. When they bloom in July, we will cut them early in the morning and hang them above the counter to dry. If you see bunches upside down by the till, that is next winter’s syrup curing in plain sight.',
      },
      {
        type: 'p',
        text: 'Not everything needs lavender, of course. Our espresso is served without a single petal in sight. But if you are curious, start with the latte. It is the cup that started all of this.',
      },
    ],
  },
  {
    id: 'before-the-first-cup',
    category: 'Behind the counter',
    title: 'Before the first cup',
    excerpt:
      'A 5am walk through the bakery as the first trays of croissants go into the oven.',
    date: '2 June 2026',
    dateISO: '2026-06-02',
    readTime: '5 min read',
    image: 'journal-2',
    imageAlt: 'A bakery counter filled with trays of golden croissants and small chalkboard price tags',
    imageWidths: [640, 1000],
    body: [
      {
        type: 'p',
        text: 'Ledbury Mews is silent at five in the morning. The street lamps are still on, the cobbles hold the cold, and the only light on the lane comes from our basement kitchen, where the ovens have been warming since half past four.',
      },
      {
        type: 'p',
        text: 'Théo unlocks the front door, switches on the espresso machine and begins weighing out the first batch of beans. Above him, Camille and two pastry chefs are already rolling the first of forty trays of croissant dough — laminated over three days, folded like a letter, and rested overnight until it feels like cold silk.',
      },
      { type: 'h2', text: 'Seventy-two layers of patience' },
      {
        type: 'p',
        text: 'There is no shortcut to a proper croissant. Butter is beaten into a flat square, sealed inside the dough, then rolled and folded three times. Each fold doubles the layers; each rest keeps the butter from breaking. By the time a croissant reaches the oven it has seen more of the fridge than most of us see of our beds.',
      },
      {
        type: 'quote',
        text: 'A croissant is not a recipe. It is a series of small decisions made while nobody is watching.',
      },
      {
        type: 'p',
        text: 'At 6:40, the first batch comes out — deep amber, lacquered, hissing faintly as it cools. Camille breaks one open at the pass to listen to the crackle. If it sings, the tray goes to the counter. If it does not, the tray goes to the staff, and nobody is ever terribly upset about that.',
      },
      {
        type: 'p',
        text: 'By 7:30 the blossom room smells of butter and coffee, the first records are on, and the door is propped open. The bakes leave the oven again at half past twelve, so if you miss the morning rush, come back for lunch. We will keep one warm for you.',
      },
    ],
  },
  {
    id: 'slow-sunday-notting-hill',
    category: 'Neighbourhood',
    title: 'A slow Sunday in Notting Hill',
    excerpt:
      'Our favourite way to spend a day off: market flowers, quiet side streets and one very good pastry.',
    date: '21 June 2026',
    dateISO: '2026-06-21',
    readTime: '6 min read',
    image: 'journal-3',
    imageAlt: 'A charming café facade covered in purple flowering vines with a yellow vespa parked outside',
    imageWidths: [640, 1000],
    body: [
      {
        type: 'p',
        text: 'Sundays in Notting Hill have a particular rhythm. The streets are a little quieter, the light a little softer, and the whole neighbourhood seems to agree that there is no need to hurry. This is how we spend our day off — and how we would spend yours, if you let us.',
      },
      { type: 'h2', text: '9am — Breakfast in the blossom room' },
      {
        type: 'p',
        text: 'Start slowly. Order a Lavender Honey Cake and a flat white, and take the corner table by the arched window. The blossom canopy catches the first proper sun of the day around half past nine, which is when the room turns a warm, buttery pink.',
      },
      { type: 'h2', text: '10:30am — Flowers on Portobello Road' },
      {
        type: 'p',
        text: 'Walk up to Portobello Road Market and turn left towards the antique stalls. The flower sellers are usually on the corner by the Electric Cinema, with buckets of ranunculus, peonies and — in early summer — armfuls of lilac. Buy a small bunch for the kitchen table. You will be glad of it all week.',
      },
      { type: 'h2', text: '12pm — A wander down Golborne Road' },
      {
        type: 'p',
        text: 'Ten minutes west is Golborne Road, where the pace softens even further. Browse the vintage shops, pick up a pastel de nata from the little Portuguese bakery, and admire the brightly painted houses on the side streets. Nobody will mind you taking photographs.',
      },
      { type: 'h2', text: '2pm — The canal, then the Lilac Hour' },
      {
        type: 'p',
        text: 'Follow the Grand Union Canal path east from Westbourne Park towards Little Venice. It is a flat, easy forty-minute stroll past narrowboats, herons and waterside gardens. Turn back in time for the Lilac Hour at two: a pot of lavender Earl Grey, violet macarons and a warm scone with rose petal jam. Sunday, we think, is exactly what it was invented for.',
      },
    ],
  },
];
