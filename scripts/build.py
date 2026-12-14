# Build the gallery from unmodified Baseball Savant game-day CSV exports.
# Usage: python3 scripts/build.py /path/to/cache [--download]
import csv,math,itertools,statistics,sys,urllib.request,json
from pathlib import Path
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True)
days="0601 0602 0603 0604 0605 0606 0607 0608 1017 1027 1101".split()
def source(day):
 date="2025-"+day[:2]+"-"+day[2:]
 return "https://baseballsavant.mlb.com/statcast_search/csv?all=true&type=details&player_type=pitcher&game_date_gt="+date+"&game_date_lt="+date
if "--download" in sys.argv:
 for day in days:
  urllib.request.urlretrieve(source(day),cache/(day+".csv"))
def t(p,y):
 return 2*(y-50)/(p['vy0']-math.sqrt(p['vy0']**2+2*p['ay']*(y-50)))
def pos(p,y):
 a=t(p,y); b=t(p,p['release_pos_y'])
 return [p['release_pos_'+c]+(a-b)*(p['v'+c+'0']+p['a'+c]*(a+b)/2) for c in 'xz']
def dist(a,b,y): return math.dist(pos(a,y),pos(b,y))*12
pitches={};errs=[]
for day in days:
 f=cache/(day+'.csv')
 for r in csv.DictReader(open(f,encoding='utf-8-sig')):
  try:
   p={k:r[k] for k in 'player_name game_date pitcher batter game_pk at_bat_number pitch_number inning inning_topbot balls strikes pitch_type pitch_name description home_team away_team stand p_throws'.split()}
   for k in 'release_speed release_pos_y release_pos_x release_pos_z vx0 vy0 vz0 ax ay az sz_top sz_bot plate_x plate_z spin_axis release_spin_rate'.split():p[k]=float(r[k])
   errs.append(math.dist(pos(p,17/12),[p['plate_x'],p['plate_z']])*12)
   if errs[-1]<1.5 and abs(p['plate_x'])<1.65 and .55<p['plate_z']<4.55:pitches.setdefault((p['game_pk'],p['pitcher']),[]).append(p)
  except (ValueError,KeyError):pass
print(len(errs),statistics.median(errs),max(errs))
rank=[]
for ps in pitches.values():
 best={}
 for a,b in itertools.combinations(ps,2):
  if a['pitch_type']==b['pitch_type']:continue
  if a['release_speed']<b['release_speed']:a,b=b,a
  m=dist(a,b,17/12+23.8);e=dist(a,b,17/12);r=dist(a,b,50)
  if m>3 or r>5 or e<11:continue
  s=e-.9*m-.45*r+1.2*(a['at_bat_number']==b['at_bat_number'])
  key=(a['pitch_type'],b['pitch_type'])
  if key not in best or best[key][0]<s:best[key]=(s,a,b,r,m,e)
 rank.extend(best.values())
# Pick a variety of shapes, including right/left handers and postseason games.
rank.sort(key=lambda x:-x[0])
rows=[]
duos=set()
players={}
def add(row):
 s,a,b,r,m,e=row
 key=(a['pitcher'],a['pitch_type'],b['pitch_type'])
 if key in duos or players.get(key[0],0)>=2:return
 duos.add(key)
 players[key[0]]=players.get(key[0],0)+1
 rows.append([a,b])
 print(a['game_date'],a['player_name'],key[1],key[2], round(m,1),round(e,1))
for name in ['Yamamoto','Skenes','Scherzer','Kershaw','Skubal','Ohtani','Sasaki','Sale','Fried','Glasnow','deGrom','Cease','Webb','Burnes','Wheeler','Imanaga','Crochet','Strider','Ragans','King','Harris','Detmers']:
 for row in rank:
  if row[1]['player_name'].split(',')[0]==name and row[1]['pitch_type'] in ['FF','SI','FC']:
   add(row)
   break
kinds=set()
for row in rank:
 key=(row[1]['pitch_type'],row[2]['pitch_type'])
 if key in kinds or key[1]=='CU' or row[1]['pitcher'] in players:continue
 add(row)
 kinds.add(key)
 if len(rows)>=36:break
Path('data/pairs.js').write_text('export default '+json.dumps(rows,ensure_ascii=False,indent=1)+';\n')
