from PIL import Image, ImageDraw, ImageFont
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def b(rows,out):
    ims=[Image.open(f).convert('RGB').crop((0,y0,1600,y1)) for f,_,y0,y1 in rows]; H=sum(i.height for i in ims)+8*(len(ims)-1); o=Image.new('RGB',(1600,H),(70,76,88)); y=0; d=ImageDraw.Draw(o)
    for i,(f,t,_,_) in zip(ims,rows): o.paste(i,(0,y)); d.text((32,y+24),t,font=ImageFont.truetype(F,34),fill=(235,238,245)); y+=i.height+8
    o.save(out,quality=90)
D='/mnt/project-files/blender/smooth-hulls/'
b([('y0.png','Today',60,860),('yA.png','A  Rounded',60,830),('yB.png','B  Streamlined',100,840)],D+'1-yehoshua-today-A-B.jpg')
b([('s0.png','Today',150,830),('sA.png','A  Rounded',150,830),('sB.png','B  Streamlined',150,830)],D+'2-shilo-today-A-B.jpg')
for f,o in(('cic.png','3-battleship-command-center.jpg'),('cics.png','4-frigate-command-center.jpg')): Image.open(f).convert('RGB').save(D+o,quality=92)
