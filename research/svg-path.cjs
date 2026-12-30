// Small SVG path stand-in for Node tests, using eight chords per Q curve.
module.exports=class Path {
 getTotalLength(){
  if(this._curve===this.d&&this._dist!=null)return this._dist;
  this._curve=this.d;this._dist=0;this._nodes=[];
  let x,y;
  for(const m of this.d.matchAll(/([MLQ])([^MLQ]+)/g)){
   const v=m[2].trim().split(/[, ]+/).map(Number),[a,b]=v,[u,w]=v.slice(-2);
   if(m[1]==='M'){x=u;y=w;this._nodes.push([this._dist,x,y]);continue}
   const n=m[1]==='Q'?8:1;
   const X=x,Y=y;
   for(let i=1;i<=n;i++){
    const t=i/n,r=1-t,px=X*r*r+2*r*t*a+t*t*u,py=Y*r*r+2*r*t*b+t*t*w;
    this._dist+=Math.hypot(px-x,py-y);x=px;y=py;
    this._nodes.push([this._dist,x,y]);
   }
  }
  return this._dist;
 }
 getPointAtLength(d){
  this.getTotalLength();
  let [s,x,y]=this._nodes[0];
  for(const [l,a,b] of this._nodes){
   if(l>d){const t=(d-s)/(l-s);return {x:x+t*(a-x),y:y+t*(b-y)}}
   s=l;x=a;y=b;
  }
  return {x,y};
 }
}
