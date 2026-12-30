"""Gidon markings only: ivory over the light grey, and one tekhelet chevron round the nose and one at the stern. The shape stays as Tov chose it."""
def mark(bpy, obs, root):
    for m in {m for o in obs if o.type == 'MESH' for m in o.data.materials if m and m.name.split('.')[0] == 'Gidon_gun'}:
        nt = m.node_tree; N, L = nt.nodes, nt.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); src = bs.inputs['Base Color'].links[0].from_socket
        iv = N.new('ShaderNodeVectorMath'); iv.operation = 'MULTIPLY'; iv.inputs[1].default_value = (2.0, 1.75, 1.42); L.new(src, iv.inputs[0]); tk = N.new('ShaderNodeVectorMath'); tk.operation = 'MULTIPLY'; tk.inputs[1].default_value = (0.12, 0.45, 1.3); L.new(src, tk.inputs[0])
        tc = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sp.inputs[0]); M = lambda op, a, b=None: (lambda n: ([L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b)) if v is not None], n.outputs[0])[1])((lambda n: (setattr(n, 'operation', op), n)[1])(N.new('ShaderNodeMath')))
        y = M('ADD', sp.outputs[1], M('MULTIPLY', M('ABSOLUTE', sp.outputs[0]), 0.9)); band = None
        for c, w in ((5.75, 0.30), (-3.9, 0.32)): b = M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', y, c)), w); band = b if band is None else M('MAXIMUM', band, b)
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; r = [i for i in mx.inputs if i.type == 'RGBA']; L.new(band, mx.inputs[0]); L.new(iv.outputs[0], r[0]); L.new(tk.outputs[0], r[1]); L.new(next(o for o in mx.outputs if o.type == 'RGBA'), bs.inputs['Base Color'])
