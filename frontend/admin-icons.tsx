// Atlas positions are independent of the display order and the selected filters.
const atlas = [
  'layers','folder','unlocked','locked','shield',
  'studentCap','signalOff','edit','clipboard','check',
  'ticket','clock','palette','gift','medal',
  'house','mail','calendar','bag','paw',
  'eye','addUser','chart','search','bell',
] as const;
const overview = ['book','question','group','signal'] as const;
type SymbolName = typeof atlas[number] | typeof overview[number];

export function softIcon(name:SymbolName) {
  const index=atlas.findIndex(key=>key===name);
  const cell=index<0?overview.findIndex(key=>key===name):index;
  const columns=index<0?2:5;
  const step=100/(columns-1);
  return <span aria-hidden="true" className={'lumi-icon'+(index<0?' lumi-overview':'')}
    style={{backgroundPosition:`${cell%columns*step}% ${Math.floor(cell/columns)*step}%`}}/>;
}
