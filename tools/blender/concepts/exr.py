"""reads a float picture through Blender, since the current OpenCV wheel has no EXR support; blue first, like cv2.imread"""
import bpy, numpy as np
def read(f):
    im = bpy.data.images.load(f, check_existing=False); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.zeros(w * h * 4, 'f4'); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1][..., [2, 1, 0, 3]].copy()
