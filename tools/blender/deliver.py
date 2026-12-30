import shutil,sys,os
N=dict(yoav='Yoav',benayahu='Benayahu',zevach='Zevach',gidon='Gidon',orev='Orev',freighter='Zevulun',shuttle='Shuttle_Civil',tug='YardTug',salvagetug='SalvageTug',gilgal='Gilgal',setter='Range_Setter',platform='Range_Platform',battery='Range_Battery',mast='Range_Mast',radarbuoy='Range_Buoy_Radar',irbuoy='Range_Buoy_IR',gate='LaneGate',mitzpe='Mitzpe')
O='/mnt/project-files/blender'; W='/home/user/work'
def c(a,b):
    if os.path.exists(a) and (not os.path.exists(b) or os.path.getmtime(a)>os.path.getmtime(b)): shutil.copyfile(a,b); print(b.split('/')[-1])
for k,n in N.items():
    c(f'{W}/out2/{k}_sheet.png',f'{O}/sheets/Sheet_{n}.png'); c(f'{W}/out2/{k}_hero.png',f'{O}/renders/Render_{n}_Hero.png')
c(f'{W}/out2/mitzpe_air.png',f'{O}/renders/Render_Mitzpe_Air.png'); c(f'{W}/out/range_map.png',f'{O}/sheets/Sheet_Range_Map.png'); c(f'{W}/newsys/system_sheet.png',f'{O}/sheets/Sheet_New_Yerushalayim_System.png')
for k in ('yehoshua_hero','yehoshua_stern','yehoshua_bridge','yehoshua_bow','yehoshua_command','shilo_hero','shilo_drum','shilo_dock','shilo_bay','yerushalayim_hero','yerushalayim_night','yerushalayim_limb','moon_hero','planet_and_moon'):
    a,b=k.rsplit('_',1); c(f'{W}/out/{k}.png',f'{O}/renders/Render_{a.title() if k!="planet_and_moon" else "Planet_And"}_{b.title()}.png')
# the later scenes: crew, hangar, hull work, and the proposed planet, moon and Mitzpe
for a, b in dict(yehoshua_watch='Yehoshua_Bridge_Watch', yehoshua_crew='Yehoshua_Bridge_Crew').items(): c(f'{W}/out/{a}.png', f'{O}/renders/Render_{b}.png')
c(f'{W}/out/yehoshua_deck_test.png', f'{O}/renders/Render_Yehoshua_Refit_Bay.png')
for a, b in dict(hangar_pad='Pad', hangar_mouth='Mouth', hangar_close='Close', hangar_engine='Engine', hangar_wide='Wide').items(): c(f'{W}/hangar/{a}.png', f'{O}/renders/Render_Shilo_Hangar_{b}.png')
for a, b in dict(eva_site='Hull_Crew', eva_close='Hull_Crew_Close').items(): c(f'{W}/eva/{a}.png', f'{O}/renders/Render_Shilo_{b}.png')
for a, b in dict(yerushalayim_hero='Yerushalayim_Hero', yerushalayim_limb='Yerushalayim_Limb', yerushalayim_night='Yerushalayim_Night', planet_and_moon='Planet_And_Moon', moon_hero='Moon_Hero', moon_rift='Moon_Canyon', moon_mitzpe='Moon_And_Mitzpe', base_hero='Mitzpe_Hero', base_people='Mitzpe_Yard_Crew', base_street='Mitzpe_Street', base_air='Mitzpe_Air').items(): c(f'{W}/new4k/{a}.png', f'{O}/renders/Render_New_{b}.png')
for a, b in dict(yehoshua='Yehoshua', shilo='Shilo').items(): c(f'{W}/out/{a}_sheet.png', f'{O}/sheets/Sheet_{b}.png')
