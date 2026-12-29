// The garments in the color studio. The classic sweater has its own zones; the others have a fixed list of yarns.
export const GARMENTS = {
  classic: { label: 'Classic sweater', tabs: ['garment', 'colors', 'pattern', 'fit', 'length', 'neck'] },
  raglan: { label: 'Heart raglan', tabs: ['garment', 'colors', 'length'], yarns: ['Main', 'Hearts and edges'], colors: ['#55575b', '#cfe0dc'] },
  brioche: { label: 'Brioche top', tabs: ['garment', 'colors'], yarns: ['Base', 'Stripe 1', 'Stripe 2'], colors: ['#2a3142', '#d3ac2b', '#4f9d92'] },
};
