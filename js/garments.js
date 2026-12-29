// The garments in the color studio. The classic sweater has its own zones; the others have a fixed list of yarns.
export const GARMENTS = {
  classic: { label: 'Classic sweater', tabs: ['garment', 'colors', 'pattern', 'fit', 'length', 'neck'] },
  yoke: { label: 'Nordic yoke', tabs: ['garment', 'colors', 'fit', 'length'], yarns: ['Main', 'Pattern 1', 'Pattern 2'], colors: ['#513126', '#f3e6cf', '#68b9ad'] },
  raglan: { label: 'Heart raglan', tabs: ['garment', 'colors', 'length'], yarns: ['Main', 'Hearts and edges'], colors: ['#55575b', '#cfe0dc'] },
  cardigan: { label: 'Cardigan', tabs: ['garment', 'colors', 'fit', 'length'], yarns: ['Main', 'Ribbing', 'Buttons'], colors: ['#c9a27e', '#a87b5c', '#513126'] },
  vest: { label: 'Argyle vest', tabs: ['garment', 'colors', 'fit', 'length'], yarns: ['Main', 'Diamonds', 'Lines', 'Edges'], colors: ['#f3e6cf', '#68b9ad', '#513126', '#8a6a4f'] },
  brioche: { label: 'Brioche top', tabs: ['garment', 'colors'], yarns: ['Base', 'Stripe 1', 'Stripe 2'], colors: ['#2a3142', '#d3ac2b', '#4f9d92'] },
  beanie: { label: 'Beanie', tabs: ['garment', 'colors'], yarns: ['Main', 'Pattern', 'Brim', 'Pompom'], colors: ['#68b9ad', '#f3e6cf', '#3f8f86', '#f3e6cf'] },
  mittens: { label: 'Star mittens', tabs: ['garment', 'colors'], yarns: ['Main', 'Stars', 'Cuffs'], colors: ['#f3e6cf', '#513126', '#8a6a4f'] },
  socks: { label: 'Striped socks', tabs: ['garment', 'colors'], yarns: ['Main', 'Stripes', 'Heel, toe and cuff'], colors: ['#f3e6cf', '#68b9ad', '#3f8f86'] },
  scarf: { label: 'Scarf', tabs: ['garment', 'colors'], yarns: ['Main', 'Stripes', 'Fringe'], colors: ['#a87b5c', '#f3e6cf', '#513126'] },
};
