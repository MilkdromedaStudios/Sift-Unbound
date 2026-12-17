import java.util.*;

/** Minimal stand-ins for Minecraft's model-building API, enough to run each mob's createBodyLayer() and record it. */
final class Mth {
	static final float PI = (float) Math.PI, TWO_PI = (float) (Math.PI * 2), HALF_PI = (float) (Math.PI / 2), DEG_TO_RAD = (float) (Math.PI / 180), RAD_TO_DEG = (float) (180 / Math.PI);
	static float sin(float v) { return (float) Math.sin(v); }
	static float cos(float v) { return (float) Math.cos(v); }
}

final class Cube {
	int u, v; float x, y, z, w, h, d; boolean mirror;
}

final class CubeListBuilder {
	final List<Cube> cubes = new ArrayList<>();
	int u, v; boolean mirror;
	static CubeListBuilder create() { return new CubeListBuilder(); }
	CubeListBuilder texOffs(int u, int v) { this.u = u; this.v = v; return this; }
	CubeListBuilder mirror() { mirror = true; return this; }
	CubeListBuilder mirror(boolean m) { mirror = m; return this; }
	CubeListBuilder addBox(float x, float y, float z, float w, float h, float d) {
		Cube c = new Cube(); c.u = u; c.v = v; c.x = x; c.y = y; c.z = z; c.w = w; c.h = h; c.d = d; c.mirror = mirror; cubes.add(c); return this;
	}
}

final class PartPose {
	float x, y, z, xRot, yRot, zRot;
	static final PartPose ZERO = new PartPose();
	static PartPose offset(float x, float y, float z) { return offsetAndRotation(x, y, z, 0, 0, 0); }
	static PartPose rotation(float a, float b, float c) { return offsetAndRotation(0, 0, 0, a, b, c); }
	static PartPose offsetAndRotation(float x, float y, float z, float a, float b, float c) {
		PartPose p = new PartPose(); p.x = x; p.y = y; p.z = z; p.xRot = a; p.yRot = b; p.zRot = c; return p;
	}
}

final class PartDefinition {
	final String name; final List<Cube> cubes; final PartPose pose; final PartDefinition parent;
	final LinkedHashMap<String, PartDefinition> children = new LinkedHashMap<>();
	PartDefinition(String name, List<Cube> cubes, PartPose pose, PartDefinition parent) { this.name = name; this.cubes = cubes; this.pose = pose; this.parent = parent; }
	PartDefinition addOrReplaceChild(String name, CubeListBuilder b, PartPose pose) {
		PartDefinition p = new PartDefinition(name, b.cubes, pose, this); children.put(name, p); return p;
	}
}

final class MeshDefinition {
	final PartDefinition root = new PartDefinition("root", new ArrayList<>(), PartPose.ZERO, null);
	PartDefinition getRoot() { return root; }
}

final class LayerDefinition {
	final MeshDefinition mesh; final int tw, th;
	LayerDefinition(MeshDefinition m, int w, int h) { mesh = m; tw = w; th = h; }
	static LayerDefinition create(MeshDefinition m, int w, int h) { return new LayerDefinition(m, w, h); }

	String json() {
		StringBuilder sb = new StringBuilder("{\"tw\":" + tw + ",\"th\":" + th + ",\"parts\":[");
		List<PartDefinition> all = new ArrayList<>();
		collect(mesh.root, all);
		for (int i = 0; i < all.size(); i++) {
			PartDefinition p = all.get(i);
			if (i > 0) sb.append(',');
			sb.append("{\"name\":\"").append(p.name).append("\",\"parent\":").append(p.parent == null ? "null" : "\"" + p.parent.name + "\"")
				.append(String.format(Locale.ROOT, ",\"pose\":[%s,%s,%s,%s,%s,%s],\"cubes\":[", p.pose.x, p.pose.y, p.pose.z, p.pose.xRot, p.pose.yRot, p.pose.zRot));
			for (int j = 0; j < p.cubes.size(); j++) {
				Cube c = p.cubes.get(j);
				if (j > 0) sb.append(',');
				sb.append(String.format(Locale.ROOT, "{\"uv\":[%d,%d],\"from\":[%s,%s,%s],\"size\":[%s,%s,%s],\"mirror\":%s}", c.u, c.v, c.x, c.y, c.z, c.w, c.h, c.d, c.mirror));
			}
			sb.append("]}");
		}
		return sb.append("]}").toString();
	}

	private static void collect(PartDefinition p, List<PartDefinition> out) {
		out.add(p);
		for (PartDefinition c : p.children.values()) collect(c, out);
	}
}
