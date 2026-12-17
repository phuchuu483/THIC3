// Only the illustration regions of the 1585 × 992 design are used.
// Labels, values, progress bars and controls are rendered by React.
const artwork = {
  banner: [739, 64, 825, 244],
  paw: [24, 25, 63, 56],
  laptop: [11, 672, 217, 218],
  book: [300, 333, 120, 75],
  medal: [626, 329, 82, 82],
  clipboard: [939, 326, 90, 86],
  clock: [1289, 329, 87, 84],
  computer: [302, 485, 111, 74],
  folder: [304, 563, 109, 72],
  security: [304, 642, 108, 76],
  champion: [1265, 504, 72, 72],
  silver: [1114, 514, 62, 62],
  bronze: [1421, 516, 62, 62],
  streak: [685, 805, 110, 96],
  effort: [814, 805, 110, 96],
  excellent: [942, 805, 110, 96],
} as const;

export type Ic3Image = keyof typeof artwork;

export function Ic3Art({name}:{name:Ic3Image}){
  const [x,y,width,height]=artwork[name];
  return <svg aria-hidden="true" className={'computer-art art-'+name}
    viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" style={{aspectRatio:width+'/'+height}}>
    <svg width={width} height={height} overflow="hidden">
      <image href="/assets/opt-ic3-art-original-99b31d3addcb.webp" width="1585" height="992" x={-x} y={-y}/>
    </svg>
  </svg>;
}
