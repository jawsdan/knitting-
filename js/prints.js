// Yarn that is printed with several colors, so no single color can be scanned. [maker, yarn, color number, name, the colors along the thread]
export const PRINTS = [
  ['Drops', 'Baby Merino', '100', 'Havfruemagi', '#dfe5e2 #a8d3d8 #e6e8df #5f91ce #c6dce5 #b4d6d6 #3f74bd #e6e8df #9fc1ce'],
  ['Drops', 'Baby Merino', '101', 'Bær & krem', '#f3ebde #f3ebde #1cb6bd #f3ebde #f67ec0 #f3ebde #6fd6ae #e7d3d2 #f3ebde #b87a96 #c6b8dc'],
  ['Drops', 'Baby Merino', '102', 'Sjømannsvise', '#e6e2cb #e6e2cb #4a70a3 #a9c2d3 #e6e2cb #93d1a8 #e6e2cb #cfdccb #a9c2d3 #e6e2cb'],
  ['Drops', 'Baby Merino', '103', 'Bursdagskonfetti', '#f2dcd2 #f4605a #eecac8 #9468b3 #f2dcd2 #6db0c9 #eecac8 #f9cf85 #f2dcd2 #b3c07c'],
  ['Drops', 'Baby Merino', '104', 'Drømmestøv', '#f1e1d5 #f1e1d5 #b98cc4 #ead3d3 #f1e1d5 #c79fcb #f1e1d5 #e3c0cb #b98cc4 #f1e1d5'],
  ['Drops', 'Baby Merino', '105', 'Magisk marengs', '#f1e5d6 #e9b6c8 #6fc6cb #f1e5d6 #c271a4 #bfdcd5 #f1e5d6 #ea7fbf #bfe39a #dfe0dc'],
  ['Drops', 'Baby Merino', '106', 'Konfettikrem', '#f9f2e0 #f9f2e0 #fba0c0 #f9f2e0 #a5e2c8 #f9f2e0 #fbe59a #f9f2e0 #82bfdb #f9f2e0'],
  ['Drops', 'Snow', '123', 'Kakaobiter', '#e8d7b9 #f1e5cd #8b776b #e8d7b9 #f1e5cd #e8d7b9 #7f6b63 #e8d7b9'],
  ['Drops', 'Snow', '124', 'Blekkflekker', '#e8e7d3 #f3f2e2 #504f56 #e8e7d3 #f3f2e2 #6b6a6e #e8e7d3 #504f56'],
  ['Drops', 'Snow', '136', 'Hagefest', '#928d93 #b0cade #e4d0cd #9596c3 #f74b74 #c2dfaf #7f917f #fab24f #8fc3c9 #d98bc0'],
  ['Drops', 'Snow', '137', 'Vasket denim', '#e2e2d8 #eee9d8 #8496a6 #e2e2d8 #eee9d8 #6f7f90 #d3d8d8 #eee9d8'],
  ['Drops', 'Snow', '138', 'Vinterkarneval', '#fbe9d0 #f98a52 #fbe9d0 #8dd3d0 #f8dcc4 #fd7175 #fbe9d0 #f6c959'],
  ['Drops', 'Snow', '139', 'Regnbuestrøssel', '#fde1ca #feb4c8 #fde1ca #ff67c3 #ffd671 #fde1ca #ffb57c #dbcbbd #ff8fbe'],
  ['Drops', 'Snow', '140', 'Fargekarneval', '#f0dcc6 #b4ddb6 #fb7e43 #d3c4d6 #f0dcc6 #f58fc0 #9fd6ae #c9bbdb #f8f269'],
  ['Drops', 'Snow', '141', 'Elektrisk strøssel', '#f4e6cd #ff8a47 #ffee59 #f45da7 #f4e6cd #8dc3a9 #f4e6cd #b5a5cf #9bb3d8'],
  ['Drops', 'Snow', '142', 'Høstkrydder', '#ffebdd #dc8998 #bccdb1 #f8d0b3 #e39bab #faa163 #b3aa8e #ffebdd #c77d95'],
  ['Drops', 'Snow', '143', 'Eventyr', '#f9e9df #c99be0 #f6b58c #9fb1d8 #feda93 #d38893 #f9e9df #e7b5d3 #f5a95f'],
  ['Drops', 'Snow', '146', 'Karamellknas', '#f1dcc2 #edc493 #e5b47e #f1dcc2 #ac643d #edc493 #f1dcc2 #b18a73'],
];
// The photo of a print, found by its list of colors, which is what every saved yarn carries.
const PHOTO = new Map(PRINTS.map(([, yarn, no, , colors]) => [colors.replaceAll(' ', ','), `img/prints/${yarn.toLowerCase().replaceAll(' ', '-')}-${no}.webp`]));
export const photoOf = (colors) => PHOTO.get(colors) || '';
