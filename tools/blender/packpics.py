"""python3 packpics.py   the pictures and sheets that go into the Unreal pack: sheets as they are, renders as high-quality JPEG"""
import cv2, glob, os, shutil, filecmp
O = '/mnt/project-files/blender'; P = '/mnt/project-files/shofar-unreal-pack/pack/Docs/BlenderSheets'
for f in glob.glob(O + '/sheets/*.png'):
    g = f'{P}/{os.path.basename(f)}'
    if not os.path.exists(g) or not filecmp.cmp(f, g, False): shutil.copyfile(f, g); print(os.path.basename(g))
for f in sorted(glob.glob(O + '/renders/Render_*.png')):
    n = os.path.basename(f)[:-4]
    if n.startswith(('Render_Yerushalayim', 'Render_Moon', 'Render_Planet')): continue
    cv2.imwrite(f'{P}/{n}.jpg', cv2.imread(f), [cv2.IMWRITE_JPEG_QUALITY, 92])
print(len(glob.glob(P + '/*.jpg')), 'renders', sum(os.path.getsize(f) for f in glob.glob(P + '/*')) >> 20, 'MB in all')
