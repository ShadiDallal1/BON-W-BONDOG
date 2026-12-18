export const questions = [
  ['strength','How strong do you like your coffee?',['Light','Medium','Strong'],3],
  ['sweetness','How sweet do you prefer your coffee?',['Not sweet','Slightly sweet','Medium sweet','Very sweet'],3],
  ['milk','Do you prefer coffee with milk?',['With milk','Without milk'],4],
  ['temperature','What temperature do you prefer?',['Hot','Iced'],5],
  ['flavor','Which flavor profile do you prefer?',['Chocolate','Caramel','Nutty','Classic coffee flavor'],4],
  ['intensity','How intense do you like the coffee taste?',['Mild','Balanced','Intense'],2],
  ['body','Do you prefer creamy or light drinks?',['Creamy','Light','No preference'],3,'No preference']
].map(([key,label,options,weight,neutral]) => ({key,label,options,weight,neutral:neutral ?? '',ordered:['strength','sweetness','intensity'].includes(key)}));

const photo = id => 'https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=800&q=80';
const coffeeImages = new Map([
  ['White Mocha','/product-images/white-mocha.png'],
  ['Espresso','/product-images/espresso.png'],
  ['قهوة بن وبندق','/product-images/bn-bondoq-coffee.png'],
  ['Nescafe','/product-images/nescafe.png'],
  ['Mocha','/product-images/mocha.png'],
  ['كابتشينو (أفوخ)','/product-images/cappuccino.png'],
  ['Americano','/product-images/americano.png'],
  ['Iced Latte','/product-images/iced-latte.png'],
  ['Iced Spanish Latte','/product-images/iced-spanish-latte.png'],
  ['Iced Americano','/product-images/iced-americano.png'],
  ['Iced Mocha','/product-images/iced-mocha.png'],
  ['Iced Caramel Latte','/product-images/iced-caramel-latte.png'],
  ['Iced Vanilla Latte','/product-images/iced-vanilla-latte.png'],
  ['Iced Hazelnut Latte','/product-images/iced-hazelnut-latte.png'],
  ['Iced Coffee Diet','/product-images/iced-coffee-diet.png'],
  ['آيس كوفي','/product-images/iced-coffee.png']
]);
const coffee = (name,description,price,image,strength,sweetness,milk,temperature,flavor,intensity,body) => ({
  name,description,price,image:coffeeImages.get(name) ?? photo(image),category:'Coffee',sizes:'S / L',
  notes:milk === 'With milk' ? 'Espresso and milk' : 'Black coffee',
  attributes:{strength,sweetness,milk,temperature,flavor,intensity,body}
});
const nuts = (name,description,price,image,notes) => ({name,description,price,image:photo(image),notes,category:'Nuts',sizes:'100 g / 250 g',attributes:{}});
export const recommendationProducts = [
  coffee('White Mocha','\u0645\u0634\u0631\u0648\u0628 \u0642\u0647\u0648\u0629 \u0633\u0627\u062e\u0646 \u0628\u0627\u0644\u0634\u0648\u0643\u0648\u0644\u0627\u062a\u0629 \u0627\u0644\u0628\u064a\u0636\u0627\u0621 \u0648\u0627\u0644\u062d\u0644\u064a\u0628.',10,'1461023058943-07fcbe16d735','Medium','Very sweet','With milk',['Hot'],'Chocolate','Balanced','Creamy'),
  coffee('Espresso','\u062c\u0631\u0639\u0629 \u0625\u0633\u0628\u0631\u064a\u0633\u0648 \u0645\u0631\u0643\u0651\u0632\u0629 \u0648\u063a\u0646\u064a\u0629.',5,'1510591509098-f4fdc6d0ff04','Strong','Not sweet','Without milk',['Hot'],'Classic coffee flavor','Intense','Light'),
  coffee('قهوة بن وبندق','\u0642\u0647\u0648\u0629 \u0628\u0646 \u0648\u0628\u0646\u062f\u0642 \u0627\u0644\u0633\u0627\u062e\u0646\u0629.',3,'1442512595331-e89e73853f31','Medium','Not sweet','Without milk',['Hot'],'Classic coffee flavor','Balanced','Light'),
  coffee('Nescafe','\u0646\u0633\u0643\u0627\u0641\u064a\u0647 \u0633\u0627\u062e\u0646 \u0628\u0646\u0643\u0647\u0629 \u0627\u0644\u0642\u0647\u0648\u0629 \u0627\u0644\u0623\u0635\u064a\u0644\u0629.',7,'1517701604599-bb29b565090c','Medium','Not sweet','Without milk',['Hot'],'Classic coffee flavor','Balanced','Light'),
  coffee('Mocha','\u0642\u0647\u0648\u0629 \u0633\u0627\u062e\u0646\u0629 \u0628\u0646\u0643\u0647\u0629 \u0627\u0644\u0634\u0648\u0643\u0648\u0644\u0627\u062a\u0629 \u0648\u0627\u0644\u062d\u0644\u064a\u0628.',10,'1461023058943-07fcbe16d735','Medium','Very sweet','With milk',['Hot'],'Chocolate','Balanced','Creamy'),
  coffee('كابتشينو (أفوخ)','\u0643\u0627\u0628\u062a\u0634\u064a\u0646\u0648 \u0633\u0627\u062e\u0646 \u0628\u0642\u0648\u0627\u0645 \u0643\u0631\u064a\u0645\u064a.',8,'1509042239860-f550ce710b93','Medium','Medium sweet','With milk',['Hot'],'Classic coffee flavor','Balanced','Creamy'),
  coffee('Americano','\u0642\u0647\u0648\u0629 \u0623\u0645\u0631\u064a\u0643\u0627\u0646\u0648 \u0633\u0627\u062e\u0646\u0629 \u0628\u0646\u0643\u0647\u0629 \u0642\u0647\u0648\u0629 \u0648\u0627\u0636\u062d\u0629.',8,'1510591509098-f4fdc6d0ff04','Strong','Not sweet','Without milk',['Hot'],'Classic coffee flavor','Intense','Light'),
  coffee('Iced Latte','\u0644\u0627\u062a\u064a\u0647 \u0645\u0628\u0631\u0651\u062f \u0645\u0639 \u0627\u0644\u062d\u0644\u064a\u0628.',10,'1541167760496-1628856ab772','Medium','Slightly sweet','With milk',['Iced'],'Classic coffee flavor','Balanced','Creamy'),
  coffee('Iced Spanish Latte','\u0644\u0627\u062a\u064a\u0647 \u0633\u0628\u0627\u0646\u0634 \u0645\u0628\u0631\u0651\u062f \u0648\u062d\u0644\u0648.',12,'1541167760496-1628856ab772','Medium','Very sweet','With milk',['Iced'],'Classic coffee flavor','Balanced','Creamy'),
  coffee('Iced Americano','\u0642\u0647\u0648\u0629 \u0623\u0645\u0631\u064a\u0643\u0627\u0646\u0648 \u0645\u0628\u0631\u0651\u062f\u0629.',10,'1510591509098-f4fdc6d0ff04','Strong','Not sweet','Without milk',['Iced'],'Classic coffee flavor','Intense','Light'),
  coffee('Iced Mocha','\u0645\u0648\u0643\u0627 \u0645\u0628\u0631\u0651\u062f\u0629 \u0628\u0646\u0643\u0647\u0629 \u0627\u0644\u0634\u0648\u0643\u0648\u0644\u0627\u062a\u0629 \u0648\u0627\u0644\u062d\u0644\u064a\u0628.',12,'1461023058943-07fcbe16d735','Medium','Very sweet','With milk',['Iced'],'Chocolate','Balanced','Creamy'),
  coffee('Iced Caramel Latte','\u0644\u0627\u062a\u064a\u0647 \u0643\u0631\u0627\u0645\u064a\u0644 \u0645\u0628\u0631\u0651\u062f.',12,'1541167760496-1628856ab772','Medium','Very sweet','With milk',['Iced'],'Caramel','Balanced','Creamy'),
  coffee('Iced Vanilla Latte','\u0644\u0627\u062a\u064a\u0647 \u0641\u0627\u0646\u064a\u0644\u0627 \u0645\u0628\u0631\u0651\u062f.',12,'1541167760496-1628856ab772','Medium','Medium sweet','With milk',['Iced'],'Classic coffee flavor','Balanced','Creamy'),
  coffee('Iced Hazelnut Latte','\u0644\u0627\u062a\u064a\u0647 \u0628\u0646\u062f\u0642 \u0645\u0628\u0631\u0651\u062f.',12,'1541167760496-1628856ab772','Medium','Medium sweet','With milk',['Iced'],'Nutty','Balanced','Creamy'),
  coffee('Iced Coffee Diet','\u0642\u0647\u0648\u0629 \u0645\u062b\u0644\u062c\u0629 \u062f\u0627\u064a\u062a.',13,'1517701604599-bb29b565090c','Medium','Not sweet','Without milk',['Iced'],'Classic coffee flavor','Mild','Light'),
  coffee('آيس كوفي','\u0642\u0647\u0648\u0629 \u0645\u062b\u0644\u062c\u0629 \u0639\u0627\u062f\u064a\u0629.',10,'1517701604599-bb29b565090c','Medium','Slightly sweet','Without milk',['Iced'],'Classic coffee flavor','Balanced','Light')
];
const nutsProducts = [
  nuts('Roasted Almonds','Whole almonds roasted for a crisp, toasty finish.',14,'1508061253366-f7da158b6d46','Contains almonds'),
  nuts('House Nut Mix','A savory mix of almonds, cashews and pistachios.',18,'1599599810769-bcde5a160d32','Contains tree nuts')
];
export const products = [...recommendationProducts,...nutsProducts];

const normalizeCoffeeName = name => String(name ?? '').normalize('NFKC').trim().toLocaleLowerCase('en');
const recommendableCoffee = new Set(recommendationProducts.map(product => normalizeCoffeeName(product.name)));
export const isRecommendableCoffee = product => product?.category === 'Coffee' && recommendableCoffee.has(normalizeCoffeeName(product.name));

export function rank(products, questions, answers) {
  const temperature = answers?.temperature;
  return products.filter(product => isRecommendableCoffee(product) &&
    [].concat(product.attributes?.temperature ?? []).includes(temperature)).map(product => {
    let total = 0;
    let possible = 0;
    const reasons = [];
    for (const q of questions) {
      const answer = answers[q.key];
      if (answer === q.neutral) continue;
      possible += q.weight;
      const values = [].concat(product.attributes[q.key] ?? []);
      if (values.includes(answer)) {
        total += q.weight;
        reasons.push(q.label.replace(/\?$/, '') + ' — ' + answer);
      } else if (q.ordered && q.options.includes(values[0])) {
        const distance = Math.abs(q.options.indexOf(answer) - q.options.indexOf(values[0]));
        total += q.weight * (1 - distance / Math.max(1, q.options.length - 1));
      }
    }
    return {product, score: possible ? Math.round(100 * total / possible) : null, reasons};
  }).sort((a,b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
}
