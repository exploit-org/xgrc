import type { Sprite } from '../model/sprite.ts';

/** Small drawings for the few quiet moments: the first start, and a page with nothing to do. */
export const ENVELOPE: Sprite = {
  rows: [
    'ooooooooooooo',
    'oswwwwwwwwwso',
    'owswwwwwwwswo',
    'owwswwrwwswwo',
    'owwwsrrrswwwo',
    'owwwwrrrwwwwo',
    'owwwwwwwwwwwo',
    'ooooooooooooo'
  ],
  ink: { o: '#141414', w: '#ffffff', s: '#c9c9d1', r: '#ff5838' }
};

export const MAILBOX: Sprite = {
  rows: [
    '...ooooooooooooooo...',
    '.oobbbbbbbbbbbbbbboo.',
    'okkkobbbbbbbbbbbbbbbo',
    'okkkkobbbbbbbbbbbbbbo',
    'okkkkobbbbbbbbbbbbbbo',
    'okkkkobbbbbbbbbbbbbbo',
    'okkkkobdddddddddddddo',
    'okkkkobdddddddddddddo',
    'ooooooooooooooooooooo',
    '.........ooo.........',
    '.........ogo.........',
    '.........ogo.........',
    '.........ogo.........',
    '.........ogo.........',
    '.........ogo.........'
  ],
  ink: { o: '#141414', b: '#b9dcff', d: '#93c4f5', k: '#1c1c1c', g: '#c9c9d1' }
};

export const FLAG: Sprite = { rows: ['rrrr', 'rrrr', 'o...', 'o...', 'o...'], ink: { r: '#ff5838', o: '#141414' } };

export const CLOUD: Sprite = {
  rows: ['.....llll........', '...llllllll.lll..', '.lllllllllllllll.', 'lllllllllllllllll'],
  ink: { l: '#e4e4ea' }
};

export const PLANT: Sprite = {
  rows: ['...g...g..', '.gggg.ggg.', 'ggggg.gggg', '.ggg.ggg..', '...gsg....', '....s.....', '.pppppppp.', '..pppppp..', '..pppppp..', '..pppppp..'],
  ink: { g: '#1f9d57', s: '#167a42', p: '#ff5838' }
};

/** Finished work, in order. */
export const BINDERS: Sprite = {
  rows: [
    '.......bbbbb...............',
    '.......bbbbb.......kkkkk...',
    'kkkkk..bbbbb.yyyyy.kkkkk...',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc',
    'kwwwkrrrbwwb.ywwwy.kwwwkccc',
    'kwwwkrrrbwwb.ywwwy.kwwwkccc',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc',
    'kkkkkrrrbbbb.yyyyy.kkkkkccc'
  ],
  ink: { k: '#1c1c1c', r: '#ff5838', b: '#93c4f5', y: '#ffcd57', c: '#ddd6fa', w: '#ffffff' }
};
