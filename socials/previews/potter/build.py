"""Build the three local Potter Short storyboards with Pillow.

Use the FRC socials font directory and the credited Non-Sports PhD scans
(card-2, card-7, pack-front and pack-back JPGs) beside this script.
Run render-short.mjs on each resulting character folder for the MP4.
"""
from pathlib import Path
import json
from PIL import Image,ImageOps,ImageDraw,ImageFont
out=Path(__file__).resolve().parent
root=out.parents[2]
data=root/'apps/web/src/data'
cards={c['id']:c for c in json.loads((data/'cards.json').read_text())}
details=json.loads((data/'card-details.json').read_text())
src='https://nonsportsphd.com/articles/topps-adventures-of-harry-potter-prototype-cards-1999'
def scan(name):
 return Image.open(root/'apps/web/public/cards'/name).convert('RGB')
def proto(name):
 return Image.open(out/(name+'.jpg')).convert('RGB')
def front(n):
 im=proto('card-'+str(n))
 return im.crop((0,0,492,im.height))
def label(y,text,sz,font='SpaceMono-Bold',color='#ffbd56'):
 while True:
  f=ImageFont.truetype(root/'socials/fonts'/(font+'.ttf'),sz)
  if draw.textlength(text,font=f)<930:break
  sz-=2
 draw.text((540,y),text,font=f,fill=color,anchor='mm')
def put(im,x,y,w,h):
 pic=ImageOps.contain(im,(w,h),Image.Resampling.LANCZOS)
 frame.paste(pic,(x-pic.width//2,y-pic.height//2))
back=scan('mystery-at-hogwarts-2000-back.jpg')
pack=proto('pack-front')
barcode=proto('pack-back')
for slug,lines,beats,booster_line in [
('harry-potter',[
"Harry Potter's|first licensed card|came in a|board game.",
"Mattel released|Mystery at Hogwarts|in 2000.",
"Topps printed Harry|a year earlier.",
"Those eight prototypes|were a pitch|to Warner Brothers.",
"Topps never got|the licence."],
[(0,0,'Mystery at Hogwarts','main'),(1,0,'Mattel  /  2000',back),(2,0,'Topps  /  1999',front(2)),(3,0,'Eight prototypes',pack),(3,.53,'The licensing pitch',[pack,barcode]),(4,0,'1999   /   2000',[front(2),'main'])],
"Harry shares|his first|booster pack card|with Hermione.|Dragon's Escape,|number four,|from 2001."),
('hermione-granger',[
"Hermione Granger's|first licensed card|came in Mattel's|Mystery at Hogwarts.",
"That was|in 2000.",
"Spot Norbert|in the crate|on this|1999 Topps prototype.",
"Topps pitched it|to Warner Brothers|but never got|the licence."],
[(0,0,'Hermione Granger','main'),(0,.58,'Mystery at Hogwarts',back),(1,0,'Mattel  /  2000','main'),(2,0,'Topps  /  1999',front(7)),(2,.5,'Prototype #7',front(7).crop((178,350,492,615))),(3,0,'The licensing pitch',pack),(3,.54,'1999   /   2000',[front(7),'main'])],
"That same dragon|appears on|her first|booster pack card.|Dragon's Escape,|number four,|from 2001."),
('ron-weasley',[
"Ron Weasley's|first licensed card|came in Mattel's|Mystery at Hogwarts.",
"That was|in 2000.",
"See the zeros|on this|1999 Topps wrapper?",
"Ron appears|on prototype|number seven.",
"Topps pitched it|but never got|the licence."],
[(0,0,'Ron Weasley','main'),(0,.57,'Mystery at Hogwarts',back),(1,0,'Mattel  /  2000','main'),(2,0,'Topps  /  1999',barcode),(2,.47,'All zeros',barcode.crop((250,455,478,820)).rotate(-90,expand=True)),(3,0,'Prototype #7',front(7)),(4,0,'The licensing pitch',pack)],
"His first|booster pack card|shows Ron|playing chess.|Human Chess Game,|number eleven,|from 2001.")]:
 id=slug+'-2000-mystery-at-hogwarts'
 c=cards[id]; main=scan(c['image']);dest=out/slug;dest.mkdir(exist_ok=True)
 c['imagePath']=str(root/'apps/web/public/cards'/c['image'])
 c['extraImages']=[]
 c['cardUrl']='https://fictionalrookiecards.com/cards/'+id+'/'
 standard=cards[slug+'-2001-wotc']
 tcg=scan(standard['image']).rotate(90,expand=True)
 title=standard['setInfo'].split('‘',1)[1].rsplit('’',1)[0]
 number=standard['setInfo'].split('#')[1].split()[0]
 start=len(lines)
 intro, reveal = booster_line.split('.|')
 lines.extend([intro+'.',reveal])
 lines.append('See more|rookies at|FictionalRookieCards.com')
 beats.extend([(start,0,'Booster pack  /  2001',tcg),
               (start,.52,title,tcg.crop((int(tcg.width*.43),0,tcg.width,tcg.height))),
               (start+1,0,title,tcg),
               (start+2,0,'2000   /   2001',['main',tcg])])
 shots=[]
 for i,(n,frac,title,pics) in enumerate(beats):
  frame=Image.new('RGB',(1080,1920),'#101012')
  draw=ImageDraw.Draw(frame)
  label(180,'FICTIONAL ROOKIE CARDS   /   '+c['character'].upper(),34)
  label(310,title,96,'InstrumentSerif-Regular','#fff8eb')
  if not isinstance(pics,list):pics=[pics]
  source='Topps scans via Non-Sports PhD' if (2<=n<start) else ''
  for k,p in enumerate(pics):
   if p=='main':p=main
   elif p=='detail':p=ImageOps.fit(main,(890,900),centering=(.5,.48))
   if start<=n<=start+1:put(p,540,865,940,900)
   elif len(pics)==1:put(p,540,900,940,990)
   else:put(p,300+480*k,890,445,770)
  if start<=n<=start+1:
   label(1370,'WIZARDS OF THE COAST   /   #'+number,36)
  if source:label(1680,source,34)
  file=str(i)+'.png'
  frame.save(dest/file)
  shots.append(dict(file=file,sentence=n,fraction=frac,motion='still'))
 sources=details[id]['sources']+[dict(label='Non-Sports PhD, Topps licensing pitch and scans',url=src)]
 sources+=details[standard['id']]['sources']
 (dest/'brief.json').write_text(json.dumps(dict(card=c,standardCard=standard,sources=sources),indent=2))
 phrases=[phrase for line in lines for phrase in line.split('|')]
 phrases[-1]='Fictional Rookie Cards dot com'
 script=' '.join(line.replace('|',' ') for line in lines)
 (dest/'copy.json').write_text(json.dumps(dict(youtubeShorts=dict(karaoke=True,captionPhrases=phrases,title=lines[0].replace('|',' '),script=script,voice='en-GB-OliverNeural',voiceRate='+4%',shots=shots,description=script+'\n'+c['cardUrl']+'\nBooster pack: https://fictionalrookiecards.com/cards/'+standard['id']+'/'+('\nTopps research and scans via Non-Sports PhD: '+src))),indent=2))
 print(slug,len(script.split()))
