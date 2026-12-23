// Set only verified contact details here. All catalog prices are examples.
export const bakery = {address:'', phone:'', whatsapp:''};
export const customOptions = {
  flavour:['Dark chocolate','Red velvet','Strawberry vanilla','Vanilla','Other'],
  size:['500 g','1 kg','1.5 kg','2 kg','3 kg','5 kg or more','Help me choose'],
  occasion:['Birthday','Anniversary','Wedding','Other'],
  design:['Ganache drip','Fresh fruit','Floral','Tiered','My own design']
};
export const cakes = [
  {
    id: 'truffle', name: 'Chocolate Truffle', price: 799,
    description: 'Rich chocolate sponge, silky dark ganache and hand-rolled truffles with a touch of gold.',
    tags: ['Birthday', 'Anniversary'], image: 'truffle.webp'
  },
  {
    id: 'velvet', name: 'Red Velvet', price: 749,
    description: 'Soft layers of red velvet, cream cheese frosting and delicate curls of dark chocolate.',
    tags: ['Anniversary'], image: 'pair.webp'
  },
  {
    id: 'strawberry', name: 'Strawberry Vanilla', price: 699,
    description: 'Vanilla sponge layered with light whipped cream, topped with fresh strawberries.',
    tags: ['Birthday'], image: 'pair.webp'
  },
  {
    id: 'rose', name: 'Ivory Rose', price: 8999,
    description: 'A tiered vanilla cake with pearl detailing and blush roses.',
    tags: ['Wedding'], image: 'rose.webp'
  }
];

export const findCake = id => cakes.find(cake => cake.id === id);
export const sizes = id => id === 'rose' ? [5, 7, 9] : [0.5, 1, 1.5, 2];
export const unitPrice = (id, kg) => Math.round(findCake(id).price * kg / sizes(id)[0]);
export const total = items => items.reduce((sum, item) => sum + unitPrice(item.id, item.kg) * item.qty, 0);
export const money = amount => '₹' + amount.toLocaleString('en-IN');
export const weight = kg => kg === 0.5 ? '500 g' : kg + ' kg';

export function validItem(item) {
  return item && findCake(item.id) && sizes(item.id).includes(item.kg) &&
    Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 10 &&
    typeof item.message === 'string' && item.message.length <= 40;
}

export function pickupDate(days) {
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Kolkata'}).format(new Date());
  const day = new Date(today + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}
export const leadTime = items => items.some(item => item.id === 'rose') ? 7 : 1;
