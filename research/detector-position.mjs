// Manual landmark matching of user screenshot 1000021055.webp (2048x945).
// Coordinates are original website map units, not game code spawn coordinates.
// The full screenshot is user-held; no art or identifiers are embedded.
const anchors=[
 {map:[797,460],radar:[1708,155]},
 {map:[797,484],radar:[1708,204]},
 {map:[824,518],radar:[1764,271]},
];
const mean=(arr)=>arr.reduce((a,b)=>a+b,0)/arr.length;
const wm=[0,1].map(i=>mean(anchors.map(a=>a.map[i])));
const rm=[0,1].map(i=>mean(anchors.map(a=>a.radar[i])));
let covariance=0,variance=0;
for(const a of anchors)for(let i=0;i<2;i++){
 const d=a.map[i]-wm[i];covariance+=d*(a.radar[i]-rm[i]);variance+=d*d;
}
const scale=covariance/variance,shift=rm.map((r,i)=>r-scale*wm[i]);
const radarPlayer=[1742,259],player=radarPlayer.map((r,i)=>(r-shift[i])/scale);
const ringMap=[824,518],ringScreen=[1685,800],playerScreen=[1057,505],detectorScreen=[1300,420];
const detector=player.map((p,i)=>p+(ringMap[i]-p)*(detectorScreen[i]-playerScreen[i])/(ringScreen[i]-playerScreen[i]));
const questCenter=[818,510];
console.log(JSON.stringify({scale,shift,residuals:anchors.map(a=>a.radar.map((r,i)=>r-shift[i]-scale*a.map[i])),player,detector,questCenter,offset:detector.map((d,i)=>d-questCenter[i]),caveat:"Manual screen anchors and projected ring center approximate; this does not identify an exact scripted spawn or buried chest."},null,2));
