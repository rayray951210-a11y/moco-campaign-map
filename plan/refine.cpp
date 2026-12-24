#define main originalMain
#include "solve.cpp"
#undef main
using Route=vector<P>;
double len(P a,P b){return hypot(a.x-b.x,a.y-b.y);}
double length(const Route &u){
 double d=0;for(int i=1;i<u.size();i++)d+=len(u[i-1],u[i]);return d;
}
bool covers(P a,P b,P t){
 double x=b.x-a.x,y=b.y-a.y,u=t.x-a.x,v=t.y-a.y;
 double f=(x||y)?clamp((x*u+y*v)/(x*x+y*y),0.,1.):0.;
 if(sq(u-f*x)+sq(v-f*y)<=limit)return true;
 for(double i:{-.5,.5})for(double j:{-.5,.5}){
  double k=(x||y)?clamp((x*(u+i)+y*(v+j))/(x*x+y*y),0.,1.):0.;
  if(sq(u+i-k*x)+sq(v+j-k*y)>R*R+1e-9)return false;
 }
 return true;
}
int goal;
void refine(Route&v,int loop){
 if(v.size()<2)return;
 if(loop)v.pop_back();
 for(int pass=0;pass<12&&v.size()>1;pass++){
  double old=length(v)+(loop?len(v.front(),v.back()):0);
  if(loop)rotate(v.begin(),v.begin()+rnd(v.size()),v.end());
  reverse(v.begin(),v.end());
  for(int i=0;i<v.size()&&v.size()>1;i++){
   int m=v.size();P cur=v[i],a=v[(i+m-1)%m],b=v[(i+1)%m];
   bool left=loop||i>0,right=loop||i+1<m;
   double opt=(left?len(a,cur):0)+(right?len(cur,b):0);
   Route needed;
   for(P t:cells){
    bool found=false;
    for(int j=0;j<m-1+loop;j++){int k=(j+1)%m;if(j!=i&&k!=i&&covers(v[j],v[k],t)){found=true;break;}}
    if(!found)needed.push_back(t);
   }
   auto valid=[&](P u){
    int misses=0;for(P t:needed)if(!(left&&covers(a,u,t))&&!(right&&covers(u,b,t))&&++misses>M-goal)return false;
    return true;
   };
   if((!left||!right||sight(a,b))&&valid(left?a:b)){
    v.erase(v.begin()+i);i--;continue;
   }
   for(int x=max(0,cur.x-5);x<=min(w-1,cur.x+5);x++)for(int y=max(0,cur.y-5);y<=min(h-1,cur.y+5);y++)if(ok(x,y)){
    P u{x,y};double d=(left?len(a,u):0)+(right?len(u,b):0);
    if(d+1e-6<opt&&(!left||sight(a,u))&&(!right||sight(u,b))&&valid(u)){v[i]=u;opt=d;}
   }
  }
  if(length(v)+(loop?len(v.front(),v.back()):0)>=old-1e-6)break;
 }
 if(loop&&v.size()>1)v.push_back(v.front());
}
#ifndef WARP
int main(int argc,char**argv){
 ifstream f(argv[1]);f>>w>>h>>X>>Y;for(int j=0;j<h;j++){f>>grid[j];for(int i=0;i<w;i++)if(ok(i,j))cells.push_back({i,j});}M=cells.size();
 string line;while(getline(cin,line)){
  istringstream in(line);int loop,g,x,y;double old;
  in>>R>>loop>>g>>old;Route v;
  while(in>>x>>y)v.push_back({(x-X-1)/2,(y-Y-1)/2});
  goal=(g*M+99)/100;limit=sq(R-sqrt(.5));
  refine(v,loop);
  cout<<R<<" "<<loop<<" "<<g<<" "<<setprecision(12)<<length(v);
  for(P a:v)cout<<" "<<X+1+2*a.x<<" "<<Y+1+2*a.y;
  cout<<endl;
 }
}
#endif
