// Coordinates share the native 1774 × 887 illustration viewBox.
export function Harbor(){
  return <div className="port-scene" aria-hidden="true">
    <svg viewBox="0 0 1774 887" focusable="false">
      <defs>
        <linearGradient id="port-tail" x2="0" y2="1">
          <stop stopColor="#fff"/><stop offset=".36" stopColor="#ffeacf"/>
          <stop offset=".65" stopColor="#ffac48"/><stop offset="1" stopColor="#bd581e"/>
        </linearGradient>
        <linearGradient id="port-box" x2="0" y2="1">
          <stop stopColor="#ffcf7e"/><stop offset="1" stopColor="#e99337"/>
        </linearGradient>
      </defs>
      <g className="port-lift">
        <path fill="#393840" d="M1420 290l108 -7V168h12v121l-120 9z"/>
        <path fill="#9e541b" d="M1427 278l90 -6v11l-90 8z"/>
        <path fill="url(#port-box)" d="M1430 214l67 -5v64l-67 6z"/>
        <path fill="#be6829" d="M1497 209l19 6v54l-19 4z"/>
        <path fill="#ffe0a1" d="M1457 212l13 -1v23l-13 1z"/>
        <g fill="#ac511b"><ellipse cx="1464" cy="258" rx="10" ry="7"/>
          {[0,1,2,3].map(i=><ellipse key={i} cx={1453+i*7} cy={i===0||i===3?250:246} rx="3" ry="4"/>)}
        </g>
      </g>
      <path className="port-tail" fill="url(#port-tail)" d="M1384 316Q1380 238 1411 242C1451 246 1428 295 1384 316"/>
      <g fill="#ffb458" stroke="#502019" strokeWidth="3" strokeLinecap="round">
        {[[1286,174,12],[1339,182,15],[1607,144,8],[1639,149,10]].map(([x,y,r])=>
          <g key={x} transform={`translate(${x} ${y}) rotate(11) scale(${r/12})`}>
            <path className="port-blink" d="M-13 4Q-14 -18 0 -16Q14 -16 13 4Q0 -4 -13 4" stroke="none"/>
            <path className="port-blink" d="M-12 4Q0 -5 12 4" fill="none"/>
          </g>)}
      </g>
      <g className="port-scan">
        <path fill="#ff252555" d="M1238 232L1212 288H1255Z"/>
        <path stroke="#ff2222" strokeWidth="3" d="M1212 288h43"/>
        <circle fill="white" cx="1238" cy="232" r="4"/>
      </g>
      {Array.from({length:16},(_,i)=>
        <g key={i} transform={`translate(${i<9?220+(i*283)%640:1000+(i*173)%640} ${i<9?260+(i*59)%105:463+(i*81)%140})`}>
          <path className="port-ripple" style={{animationDelay:-i*.64+'s'}}
            fill="#f4ffffad" d="M-67 0Q-36 -10 0 0T67 0Q38 13 0 3T-67 0"/>
        </g>)}
      <g className="port-boat">
        <path fill="#ffffffaa" d="M52 6L164 14L28 10Z"/>
        <path fill="#163e61" d="M28 -43h3v24h-3zM-3 -9h71L60 6H8Z"/>
        <path fill="white" d="M14 -27h31v18H14Z"/>
        <path fill="#0574ae" d="M17 -24h11v9H17ZM31 -24h11v9H31Z"/>
        <path fill="#ff5725" d="M30 -43l16 4 -16 5ZM9 -31h41v5H9ZM5 0h59l-4 6H9Z"/>
      </g>
      {[0,1,2].map(i=><g key={i} className="port-gull" style={{animationDelay:-i*1.5+'s'}}>
        <path fill="white" stroke="#749bbd" strokeWidth=".8" d="M-30 0Q-13 -11 0 2Q13 -11 30 0Q13 -6 0 9Q-13 -6 -30 0"/>
      </g>)}
      {Array.from({length:48},(_,i)=><g key={i} transform={`translate(${i*347%(i<18?900:1774)} ${i<18?265+i*41%108:470+i*59%400})`}>
        <path className="port-glint" fill="white" style={{animationDelay:-i*.39+'s'}} d="M-29 0L-2 -1L0 -7L2 -1L29 0L2 1L0 7L-2 1Z"/>
      </g>)}
    </svg>
  </div>
}
