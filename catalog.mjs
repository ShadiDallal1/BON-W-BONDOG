export const questions = [
  ['strength','How strong do you like your coffee?',['Light','Medium','Strong'],3],
  ['sweetness','How sweet do you prefer your coffee?',['Not sweet','Slightly sweet','Medium sweet','Very sweet'],3],
  ['milk','Do you prefer coffee with milk?',['With milk','Without milk','Either is fine'],4,'Either is fine'],
  ['temperature','What temperature do you prefer?',['Hot','Iced','Both'],5,'Both'],
  ['flavor','Which flavor profile do you prefer?',['Chocolate','Caramel','Nutty','Fruity','Classic coffee flavor'],4],
  ['intensity','How intense do you like the coffee taste?',['Mild','Balanced','Intense'],2],
  ['body','Do you prefer creamy or light drinks?',['Creamy','Light','No preference'],3,'No preference']
].map(([key,label,options,weight,neutral]) => ({key,label,options,weight,neutral:neutral ?? '',ordered:['strength','sweetness','intensity'].includes(key)}));

const photo = id => 'https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=800&q=80';
const coffee = (name,description,price,image,strength,sweetness,milk,temperature,flavor,intensity,body) => ({
  name,description,price,image:photo(image),category:'Coffee',sizes:'Regular / Large',
  notes: milk === 'With milk' ? 'Espresso and milk' : 'Black coffee',
  attributes:{strength,sweetness,milk,temperature,flavor,intensity,body}
});
const nuts = (name,description,price,image,notes) => ({name,description,price,image:photo(image),notes,category:'Nuts',sizes:'100 g / 250 g',attributes:{}});
export const products = [
  coffee('Caramel Latte','Silky espresso and milk with a rounded caramel finish.',18,'1541167760496-1628856ab772','Medium','Medium sweet','With milk',['Hot','Iced'],'Caramel','Balanced','Creamy'),
  coffee('House Espresso','A short, concentrated shot with a deep roast finish.',10,'1510591509098-f4fdc6d0ff04','Strong','Not sweet','Without milk',['Hot'],'Classic coffee flavor','Intense','Light'),
  coffee('Iced Mocha','Cold espresso, creamy milk and rich chocolate over ice.',21,'1461023058943-07fcbe16d735','Medium','Very sweet','With milk',['Iced'],'Chocolate','Balanced','Creamy'),
  coffee('Flat White','A smooth double shot with fine-textured steamed milk.',17,'1509042239860-f550ce710b93','Strong','Not sweet','With milk',['Hot'],'Nutty','Intense','Creamy'),
  coffee('Cold Brew','Slow-steeped coffee with a light body and a bright fruit finish.',19,'1517701604599-bb29b565090c','Light','Not sweet','Without milk',['Iced'],'Fruity','Mild','Light'),
  nuts('Roasted Almonds','Whole almonds roasted for a crisp, toasty finish.',14,'1508061253366-f7da158b6d46','Contains almonds'),
  nuts('House Nut Mix','A savory mix of almonds, cashews and pistachios.',18,'1599599810769-bcde5a160d32','Contains tree nuts')
];

export function rank(products, questions, answers) {
  return products.filter(p => p.category === 'Coffee').map(product => {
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
