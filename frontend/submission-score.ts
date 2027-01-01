export function points(correct:number){return correct*10}

export function scoreTone(course:string,score:number){
 if(!/\bic3\s*spark\s*(?:level|lv)\s*1\b/i.test(course))return 'neutral';
 if(score===300)return 'perfect';
 if(score>=270)return 'high';
 return score<=200?'low':'medium';
}
