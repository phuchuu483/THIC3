const day=86400000,offset=7*3600000;
export const honorDefaults={enabled:false,period:'week',metric:'best',seconds:10,limit:1,interval:60,days:7};

export function honorSettings(h,int,fail){
 if(typeof h?.enabled!=='boolean'||!['week','month'].includes(h.period)||!['best','total'].includes(h.metric))
  fail(400,'Cấu hình vinh danh không hợp lệ.');
 return {enabled:h.enabled,period:h.period,metric:h.metric,seconds:int(h.seconds,3,120),
  limit:int(h.limit,1,20),interval:int(h.interval,1,43200),days:int(h.days,1,h.period==='week'?7:31)};
}

// The previous complete calendar period in Vietnam, with an exclusive upper bound.
export function honorPeriod(time,period){
 const date=new Date(time+offset);
 if(period==='month'){
  const y=date.getUTCFullYear(),m=date.getUTCMonth();
  return {start:Date.UTC(y,m-1,1)-offset,end:Date.UTC(y,m,1)-offset};
 }
 const end=Math.floor((time+offset+3*day)/(7*day))*7*day-offset-3*day;
 return {start:end-7*day,end};
}

// Called inside the same transaction as the view counter. D1 guards the
// deferred write with app_revision, including concurrent visits on two devices.
export function claimHonor({get,query,run},owner,course,time,h){
 if(!h.enabled)return null;
 const {start,end}=honorPeriod(time,h.period);
 if(time>=end+h.days*day)return null;
 const key=[owner,course,h.period,start];
 const seen=get('SELECT views,stamp FROM honor_views WHERE owner=? AND course=? AND period=? AND start=?',...key);
 if(seen&&(seen.views>=h.limit||time-seen.stamp<h.interval*60000))return null;
 const winners=query(`WITH scores AS (
   SELECT a.user id,${h.metric==='best'?'MAX':'SUM'}(coalesce(l.points,p.points)) points
   FROM attempts a JOIN users u ON u.id=a.user AND u.active=1 AND u.role='user'
   JOIN grants g ON g.user=a.user AND g.course=a.course
   LEFT JOIN learning_log l ON l.attempt=a.id AND l.owner=a.user
   LEFT JOIN attempt_points p ON p.id=a.id AND l.points IS NULL
   WHERE a.course=? AND a.mode IN ('testing','mock') AND a.ended>=? AND a.ended<?
   GROUP BY a.user
  ) SELECT s.id,trim(u.last||' '||u.first) name,s.points FROM scores s JOIN users u ON u.id=s.id
  WHERE s.points>0 AND s.points=(SELECT max(points) FROM scores) ORDER BY name,s.id`,course,start,end);
 if(!winners.length)return null;
 run(`INSERT INTO honor_views(owner,course,period,start,views,stamp) VALUES(?,?,?,?,1,?)
   ON CONFLICT(owner,course,period,start) DO UPDATE SET views=views+1,stamp=excluded.stamp`,...key,time);
 return {winners,start,end,seconds:h.seconds,metric:h.metric,period:h.period};
}
