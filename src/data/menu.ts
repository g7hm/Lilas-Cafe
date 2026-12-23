export type MenuItem = {
  name: string;
  description: string;
  price: string;
  tag?: string;
};

export type MenuCategory = {
  id: string;
  label: string;
  kicker: string;
  title: string;
  blurb: string;
  image: string;
  imageAlt: string;
  imageWidths: number[];
  note: string;
  items: MenuItem[];
};

export const MENU_CATEGORIES: MenuCategory[] = [
  {
    id: 'coffee',
    label: 'Coffee',
    kicker: 'Espresso bar',
    title: 'Pulled slow, poured with care.',
    blurb:
      'Beans from a small roastery in East London, rested for seven days and dialled in fresh every morning.',
    image: 'menu-coffee',
    imageAlt: 'A cappuccino with a lilac petal, photographed from above among fresh lilac blossom',
    imageWidths: [560, 880],
    note: 'Oat, almond or coconut milk +50p · Extra shot +60p',
    items: [
      {
        name: 'Flat White',
        description: 'Double ristretto, velvet-steamed whole milk and a thin veil of crema.',
        price: '£4.20',
      },
      {
        name: 'Lilac Mist Latte',
        description: 'House lavender syrup, double espresso, oat milk and a dusting of violet sugar.',
        price: '£5.20',
        tag: 'House favourite',
      },
      {
        name: 'Cappuccino',
        description: 'Equal thirds, a proper crown of foam and a little cocoa if you fancy it.',
        price: '£4.10',
      },
      {
        name: 'Cortado',
        description: 'Two ounces of espresso cut with warm milk. Small, strong and civilised.',
        price: '£3.80',
      },
      {
        name: 'Slow Drip',
        description: 'A single-origin filter brewed by the cup. Ask what is on the brew bar today.',
        price: '£4.40',
      },
    ],
  },
  {
    id: 'matcha',
    label: 'Matcha',
    kicker: 'Tea house',
    title: 'Whisked to order, never bitter.',
    blurb:
      'Ceremonial-grade matcha from Uji, sifted and whisked by hand for every cup — hot, iced or cloud-topped.',
    image: 'menu-matcha',
    imageAlt: 'A bowl of whisked matcha on a dark table with fresh green leaves and a tea bag',
    imageWidths: [560, 880],
    note: 'Make any matcha a Violet Matcha with house lilac syrup +60p',
    items: [
      {
        name: 'Ceremonial Matcha',
        description: 'Uji matcha and hot water, whisked to a fine jade foam. Unsweetened, as it should be.',
        price: '£4.80',
      },
      {
        name: 'Iced Matcha Latte',
        description: 'Ceremonial matcha over ice with cold oat milk and a whisper of vanilla.',
        price: '£5.20',
      },
      {
        name: 'Violet Matcha',
        description: 'Our house matcha with lilac syrup, topped with violet-infused cold foam.',
        price: '£5.60',
        tag: 'Signature',
      },
      {
        name: 'Strawberry Matcha',
        description: 'Layered strawberry compote, cold milk and matcha. Stir before you sip.',
        price: '£5.80',
      },
      {
        name: 'Hojicha Latte',
        description: 'Roasted green tea, nutty and gentle. The evening cup.',
        price: '£4.90',
        tag: 'Low caffeine',
      },
    ],
  },
  {
    id: 'signature',
    label: 'Signature Drinks',
    kicker: 'Only at Lilas',
    title: 'A little lilac in every glass.',
    blurb:
      'Our own recipes, mixed behind the counter each morning with house infusions of lavender, violet and rose.',
    image: 'https://i.pinimg.com/736x/78/7c/0a/787c0a3e551cd3175f6fdf69753d2ace.jpg',
    imageAlt: 'A pale lavender latte with delicate foam art on a muted green saucer',
    imageWidths: [736],
    note: 'Every signature drink can be made iced — just ask when you order',
    items: [
      {
        name: 'Lilac Mist Latte',
        description: 'The one people come back for: lavender-infused milk, double espresso, violet sugar.',
        price: '£5.20',
        tag: 'Most loved',
      },
      {
        name: 'Violet Cold Brew',
        description: 'Sixteen-hour cold brew, violet syrup and a float of softly whipped lavender cream.',
        price: '£5.40',
      },
      {
        name: 'Rose Petal Cortado',
        description: 'Espresso, rose-infused honey and steamed oat milk in a glass.',
        price: '£4.60',
      },
      {
        name: 'Lavender Lemonade',
        description: 'House lavender cordial, fresh lemon and sparkling water over crushed ice.',
        price: '£4.80',
      },
      {
        name: 'Honey Bee Flat White',
        description: 'Wildflower honey, a pinch of cinnamon and a double shot. Comfort in a cup.',
        price: '£5.00',
      },
    ],
  },
  {
    id: 'desserts',
    label: 'Desserts',
    kicker: 'Pâtisserie counter',
    title: 'Something sweet, made this morning.',
    blurb:
      'Camille and the pastry team bake everything in our open kitchen before the shutters go up. When it is gone, it is gone.',
    image: 'menu-desserts',
    imageAlt: 'Three pastel macarons in cream, lilac and butter yellow stacked against a pink background',
    imageWidths: [560, 880],
    note: 'Ask the counter about today’s gluten-free and vegan bakes',
    items: [
      {
        name: 'Violet Crème Brûlée',
        description: 'Silky violet custard under a crackling caramel lid, finished with a candied petal.',
        price: '£6.40',
        tag: 'House favourite',
      },
      {
        name: 'Lavender Honey Cake',
        description: 'Four layers of olive-oil sponge, lavender honey cream and a glaze of local honey.',
        price: '£5.80',
      },
      {
        name: 'Lilac Macaron Box',
        description: 'Six macarons: blackcurrant, violet, lavender white chocolate and rose.',
        price: '£7.50',
        tag: 'To share',
      },
      {
        name: 'Rose & Raspberry Tart',
        description: 'Crisp sablé, vanilla crème d’amande, fresh raspberries and a glaze of rose jelly.',
        price: '£6.20',
      },
      {
        name: 'Pistachio & Lemon Friand',
        description: 'A little French cake with ground pistachio and bright lemon zest.',
        price: '£3.80',
      },
    ],
  },
  {
    id: 'bakes',
    label: 'Fresh Bakes',
    kicker: 'From the oven',
    title: 'Still warm from the kitchen.',
    blurb:
      'Croissants laminated over three days, sourdough from our own starter, and whatever else has taken Théo’s fancy.',
    image: 'menu-bakes',
    imageAlt: 'A golden croissant with three curls of butter, photographed from above on a blush-pink background',
    imageWidths: [560, 880],
    note: 'Fresh batches leave the oven at 8am and 12:30pm daily',
    items: [
      {
        name: 'Butter Croissant',
        description: 'Seventy-two layers of French butter, shatteringly crisp. The benchmark.',
        price: '£3.60',
        tag: 'Baked at 8am',
      },
      {
        name: 'Pain au Chocolat',
        description: 'Two bars of 64% Valrhona chocolate tucked inside our croissant dough.',
        price: '£4.20',
      },
      {
        name: 'Almond Croissant',
        description: 'Yesterday’s croissant reborn with frangipane, toasted almonds and a snow of icing sugar.',
        price: '£4.80',
      },
      {
        name: 'Cinnamon & Cardamom Bun',
        description: 'Soft enriched dough hand-rolled with cardamom sugar and a vanilla glaze.',
        price: '£4.40',
      },
      {
        name: 'Ham & Gruyère Croissant',
        description: 'Our croissant dough, béchamel, honey-roast ham and nutty Gruyère. Lunch, sorted.',
        price: '£5.20',
      },
    ],
  },
];
