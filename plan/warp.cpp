#define WARP
// Build multi-leg candidates. Negative tokens reset the walk at a station.
#include "refine.cpp"
#undef main
V stations;
using Legs=vector<Route>;
Best pool[5][3];
int startAt(int i){return stations[-1-i];}
V trace(const V& v){
 V out;int cur=-1;
 for(int i:v){
  if(i<0){cur=startAt(i);out.push_back(i);}
  else while(cur!=i){cur=prevv[i][cur];out.push_back(cur);}
 }
 return out;
}
double scoreWarp(const V&v,int target,double penalty,double fee){
 Bits b(L);int cur=-1,jumps=-1;double d=0;
 auto take=[&](){for(int j=0;j<L;j++)b[j]|=mask[cur][j];};
 for(int i:v){
  if(i<0){jumps++;cur=startAt(i);take();}
  else{d+=ds[cur][i];while(cur!=i){cur=prevv[i][cur];take();}}
 }
 int c=countmask(b);
 for(int k=0;k<3;k++)if(c*100>=M*goals[k]&&d<pool[jumps][k].d)pool[jumps][k]={d,v};
 int miss=max(0,target-c);
 return d+.04*v.size()+penalty*(.075*miss+sqrt(miss))+jumps*fee;
}
int station(){return -1-rnd(stations.size());}
void search(int cap,int rep){
 int k=rep%3,target=(M*goals[k]+99)/100;
 V v={station()};
 if(rep&&pool[cap][k].v.size())v=pool[cap][k].v;
 else if(cap&&pool[cap-1][k].v.size())v=pool[cap-1][k].v;
 double fee=rep%2?4:0;
 for(int st=0;st<48;st++){
  double t=st/47.,temp=12*pow(.009,t),pen=3+19*t*t;
  double score=scoreWarp(v,target,pen,fee);
  for(int iter=0;iter<(M>2200?230:75);iter++){
   V u=v;int m=u.size(),i=rnd(m),j=rnd(m),op=rnd(14);
   if(op<2&&i)u.erase(u.begin()+i);
   else if(op<4&&m<40)u.insert(u.begin()+1+rnd(m),rnd(n));
   else if(op<6){if(i>j)swap(i,j);if(i)reverse(u.begin()+i,u.begin()+j+1);}
   else if(op==6&&count_if(u.begin(),u.end(),[](int a){return a<0;})<=cap)u.insert(u.begin()+rnd(m+1),station());
   else if(op==7&&i&&j)swap(u[i],u[j]);
   else if(u[i]<0)u[i]=station();
   else if(op<10)u[i]=rnd(n);
   else{auto &ns=adj[u[i]];if(ns.size())u[i]=ns[rnd(ns.size())].first;}
   if(u==v)continue;
   double z=scoreWarp(u,target,pen,fee);
   if(z<score||exp((score-z)/temp)>gen()/4294967296.){v.swap(u);score=z;}
  }
 }
}
void polish(Legs &legs){
 for(int pass=0;pass<6;pass++){
 bool changed=false;
 for(auto &v:legs)for(int i=v.size()-1;i>0;i--){
  P a=v[i-1],cur=v[i],b=v.back();bool right=i+1<v.size();if(right)b=v[i+1];
  Route need;
  for(P t:cells){
   bool hit=false;
   for(auto &l:legs){
    if(covers(l[0],l[0],t)){hit=true;break;}
    for(int j=1;j<l.size();j++)if((&l!=&v||(j!=i&&j!=i+1))&&covers(l[j-1],l[j],t)){hit=true;break;}
    if(hit)break;
   }
   if(!hit)need.push_back(t);
  }
  auto valid=[&](P u){int miss=0;for(P t:need)if(!covers(a,u,t)&&!(right&&covers(u,b,t))&&++miss>M-goal)return false;return true;};
  if((!right||sight(a,b))&&valid(a)){v.erase(v.begin()+i);changed=true;continue;}
  double opt=len(a,cur)+(right?len(cur,b):0);
  for(int x=cur.x-4;x<=cur.x+4;x++)for(int y=cur.y-4;y<=cur.y+4;y++)if(ok(x,y)){
   P u{x,y};double d=len(a,u)+(right?len(u,b):0);
   if(d+1e-6<opt&&sight(a,u)&&(!right||sight(u,b))&&valid(u)){opt=d;v[i]=u;changed=true;}
  }
 }
 if(!changed)break;
 }
}
int main(int argc,char**argv){
 for(int i=1;i<argc;i+=2)stations.push_back(add({atoi(argv[i]),atoi(argv[i+1])}));
 init();
 for(R=30;R<=32;R+=2){
  setup();gen.seed(M+R);
  for(auto &row:pool)for(auto &b:row)b=Best();
  for(int cap=0;cap<5;cap++)for(int rep=0;rep<9;rep++)search(cap,rep);
  for(auto &row:pool)for(int k=0;k<3;k++){
   if(row[k].v.empty())continue;
   Legs legs;
   for(int i:trace(row[k].v)){if(i<0){legs.emplace_back();i=startAt(i);}legs.back().push_back(p[i]);}
   goal=(M*goals[k]+99)/100;polish(legs);
   cout<<R<<" "<<goals[k];
   for(auto &l:legs){cout<<" |";for(auto a:l)cout<<" "<<X+1+2*a.x<<" "<<Y+1+2*a.y;}
   cout<<endl;
  }
 }
}
