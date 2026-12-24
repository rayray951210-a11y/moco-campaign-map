#include<bits/stdc++.h>
using namespace std;
using V=vector<int>;using Bits=vector<uint64_t>;
struct P{int x,y;};int w,h,X,Y,M,n,L,R;
string grid[200];vector<P> cells,p;vector<Bits>mask;vector<vector<pair<int,double>>> adj;
vector<vector<double>> ds; vector<V>prevv;map<pair<int,int>,int>ids;
bool ok(int x,int y){return x>=0&&y>=0&&x<w&&y<h&&grid[y][x]=='1';}
bool sight(P a,P b){
 int dx=abs(b.x-a.x),dy=abs(b.y-a.y),sx=a.x<b.x?1:-1,sy=a.y<b.y?1:-1;
 for(int i=0,j=0;i<dx||j<dy;){
  int k=(2*i+1)*dy-(2*j+1)*dx;
  if(!k&&(!ok(a.x+sx,a.y)||!ok(a.x,a.y+sy)))return false;
  if(k<=0){i++;a.x+=sx;}if(k>=0){j++;a.y+=sy;}
  if(!ok(a.x,a.y))return false;
 }return true;
}
double sq(double x){return x*x;}
int add(P a){auto it=ids.emplace(make_pair(a.x,a.y),p.size());if(it.second)p.push_back(a);return it.first->second;}
void edge(int i,int j){
 auto a=p[i],b=p[j];double d=hypot(a.x-b.x,a.y-b.y);
 adj[i].push_back({j,d});adj[j].push_back({i,d});
}
void init(){
 cin>>w>>h>>X>>Y;for(int j=0;j<h;j++)cin>>grid[j];
 for(int y=0;y<h;y++)for(int x=0;x<w;x++)if(ok(x,y)){
  P a{x,y};cells.push_back(a);
  bool corner=false;
  for(int i:{-1,1})for(int j:{-1,1})if(ok(x+i,y)&&ok(x,y+j)&&!ok(x+i,y+j))corner=true;
  if((x%3==1&&y%3==1)||corner)add(a);
 }
 M=cells.size();L=(M+63)/64;
 for(P a:cells){
  bool found=false;
  for(P b:p)if(abs(a.x-b.x)<=3&&abs(a.y-b.y)<=3&&sight(a,b)){found=true;break;}
  if(!found)add(a);
 }
 n=p.size();adj.resize(n);
 for(int i=0;i<n;i++)for(int j=0;j<i;j++)if(sq(p[i].x-p[j].x)+sq(p[i].y-p[j].y)<=324&&sight(p[i],p[j]))edge(i,j);
 ds.assign(n,vector<double>(n,1e9));prevv.assign(n,V(n,-1));
 for(int i=0;i<n;i++){
  auto &d=ds[i];d[i]=0;priority_queue<pair<double,int>>q;q.push({0,i});
  while(!q.empty()){auto [nd,k]=q.top();q.pop();if(-nd>d[k])continue;
   for(auto [j,c]:adj[k])if(d[k]+c<d[j]-1e-8){d[j]=d[k]+c;prevv[i][j]=k;q.push({-d[j],j});}
  }assert(*max_element(d.begin(),d.end())<1e8);
 }
 cerr<<n<<" nodes\n";
}
double limit;
int countmask(const Bits &b){int c=0;for(auto z:b)c+=__builtin_popcountll(z);return c;}
void setup(){
 limit=sq(R-sqrt(.5));mask.assign(n,Bits(L));
 for(int i=0;i<n;i++)for(int j=0;j<M;j++)
 if(sq(cells[j].x-p[i].x)+sq(cells[j].y-p[i].y)<=limit)mask[i][j/64]|=1ULL<<(j%64);
}
V expand(const V &v,bool loop){
 V path{v.front()};
 for(int t=1;t<(int)v.size()+loop;t++){
  int a=v[t-1],b=v[t%v.size()];while(a!=b){a=prevv[b][a];path.push_back(a);}
 }return path;
}
struct Best{double d=1e10;V v;};
int goals[]={100,98,95};Best best[3];mt19937 gen;
int rnd(int x){return gen()%x;}
double cost(const V& v,bool loop,int target,double penalty){
 double d=0;Bits b(L);
 auto take=[&](int i){for(int j=0;j<L;j++)b[j]|=mask[i][j];};
 take(v[0]);
 for(int i=1;i<(int)v.size()+loop;i++){
  int a=v[i-1],z=v[i%v.size()];d+=ds[a][z];
  while(a!=z){a=prevv[z][a];take(a);}
 }
 int c=countmask(b);
 for(int k=0;k<3;k++)if(100*c>=M*goals[k]&&d<best[k].d-1e-8)best[k]={d,v};
 int miss=max(0,target-c);
 return d+.04*v.size()+penalty*(.075*miss+sqrt(miss));
}
void run(bool loop,int rounds){
 for(auto &b:best)b=Best();
 int staticpoint=-1,top=-1;double low=1e12;
 for(int i=0;i<n;i++){
  int c=countmask(mask[i]);if(c<top)continue;
  double far=0;for(auto a:cells)far=max(far,sq(a.x-p[i].x)+sq(a.y-p[i].y));
  if(c>top||far<low){low=far;top=c;staticpoint=i;}
 }
 cost({staticpoint},loop,M,1);
 for(int rep=0;rep<rounds&&best[0].d>0;rep++){
  int k=rep%4==3?2:rep%4==2?1:0;
  if(best[k].d==0)continue;
  int target=(M*goals[k]+99)/100;
  V v={rnd(n)};
  if(rep%4&&best[k].v.size())v=best[k].v;
  if(rep%4==0&&rep&&rnd(2))v=best[0].v;
  int iterations=n>300?18000:4500;
  for(int st=0;st<60;st++){
   double t=st/59.,temp=12*pow(.012,t),pen=3+14*t*t;
   double score=cost(v,loop,target,pen);
   for(int a=0;a<iterations/60;a++){
    V u=v;int m=u.size(),i=rnd(m),j=rnd(m),op=rnd(10);
    if(op<2&&m>1)u.erase(u.begin()+i);
    else if(op<4&&m<32)u.insert(u.begin()+rnd(m+1),rnd(n));
    else if(op<6){if(i>j)swap(i,j);reverse(u.begin()+i,u.begin()+j+1);}
    else if(op==6)u[i]=rnd(n);
    else{auto &ns=adj[u[i]];u[i]=ns[rnd(ns.size())].first;}
    if(u==v)continue;
    double z=cost(u,loop,target,pen);
    if(z<score||exp((score-z)/temp)>gen()/4294967296.){v.swap(u);score=z;}
   }
  }
 }
 for(int k=0;k<3;k++){
  auto &b=best[k];if(b.v.empty()){cerr<<"fail "<<R<<" "<<loop<<" "<<k<<"\n";exit(3);}
  V v=expand(b.v,loop);
  cout<<R<<" "<<loop<<" "<<goals[k]<<" "<<b.d;
  for(int i:v)cout<<" "<<X+2*p[i].x+1<<" "<<Y+2*p[i].y+1;
  cout<<endl;
 }
}
int main(int argc,char**argv){
 init();for(int r:{32,30}){R=r;setup();for(int loop:{0,1}){gen.seed(137*M+R+loop+atoi(argv[2]));run(loop,atoi(argv[1]));}}
 return 0;
}
