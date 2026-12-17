import java.util.*;
public class ModelDump {
	public static void main(String[] a) {
		StringBuilder sb = new StringBuilder("{");
		sb.append("\"Blub\":").append(MBlub.createBodyLayer().json());
		sb.append(",\"EchoGolem\":").append(MEchoGolem.createBodyLayer().json());
		sb.append(",\"Monarch\":").append(MMonarch.createBodyLayer().json());
		sb.append(",\"Nester\":").append(MNester.createBodyLayer().json());
		sb.append(",\"Nuzzle\":").append(MNuzzle.createBodyLayer().json());
		sb.append(",\"Pollinator\":").append(MPollinator.createBodyLayer().json());
		sb.append(",\"Scavenger\":").append(MScavenger.createBodyLayer().json());
		sb.append(",\"SculkProwler\":").append(MSculkProwler.createBodyLayer().json());
		sb.append(",\"Seedling\":").append(MSeedling.createBodyLayer().json());
		sb.append(",\"Sentinel\":").append(MSentinel.createBodyLayer().json());
		sb.append(",\"Singer\":").append(MSinger.createBodyLayer().json());
		sb.append(",\"Slabber\":").append(MSlabber.createBodyLayer().json());
		sb.append(",\"SoulWisp\":").append(MSoulWisp.createBodyLayer().json());
		sb.append(",\"Sprout\":").append(MSprout.createBodyLayer().json());
		System.out.println(sb.append("}"));
	}
}
class MBlub {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition body = root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-4.0F, -7.0F, -4.0F, 8, 7, 8), PartPose.offset(0.0F, 22.0F, 0.0F));
		body.addOrReplaceChild("left_ear", CubeListBuilder.create().texOffs(32, 0).addBox(-1.0F, -4.0F, -0.5F, 2, 4, 1), PartPose.offset(-2.0F, -7.0F, 0.5F));
		body.addOrReplaceChild("right_ear", CubeListBuilder.create().texOffs(38, 0).addBox(-1.0F, -4.0F, -0.5F, 2, 4, 1), PartPose.offset(2.0F, -7.0F, 0.5F));
		PartDefinition antenna = body.addOrReplaceChild("antenna", CubeListBuilder.create().texOffs(44, 0).addBox(-0.5F, -5.0F, -0.5F, 1, 5, 1),
			PartPose.offsetAndRotation(1.5F, -7.0F, 2.5F, -0.35F, 0.0F, 0.0F));
		antenna.addOrReplaceChild("bulb", CubeListBuilder.create().texOffs(48, 0).addBox(-1.0F, -2.0F, -1.0F, 2, 2, 2), PartPose.offset(0.0F, -5.0F, 0.0F));
		float[][] feet = {{-2.5F, -2.5F}, {2.5F, -2.5F}, {-2.5F, 2.5F}, {2.5F, 2.5F}};
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(0, 15).addBox(-1.0F, 0.0F, -1.0F, 2, 2, 2),
				PartPose.offset(feet[i][0], 22.0F, feet[i][1]));
		}
		return LayerDefinition.create(mesh, 64, 32);
	}
}
class MEchoGolem {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-5.0F, -10.0F, -4.0F, 10, 10, 8), PartPose.offset(0.0F, 18.0F, 0.0F));
		root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(36, 0).addBox(-3.0F, -6.0F, -3.0F, 6, 6, 6), PartPose.offset(0.0F, 8.0F, 0.0F));
		root.addOrReplaceChild("left_arm", CubeListBuilder.create().texOffs(0, 18).addBox(-1.5F, 0.0F, -1.5F, 3, 10, 3), PartPose.offset(-6.5F, 9.0F, 0.0F));
		root.addOrReplaceChild("right_arm", CubeListBuilder.create().texOffs(0, 18).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 10, 3),
			PartPose.offset(6.5F, 9.0F, 0.0F));
		root.addOrReplaceChild("left_leg", CubeListBuilder.create().texOffs(12, 18).addBox(-1.5F, 0.0F, -1.5F, 3, 6, 3), PartPose.offset(-2.5F, 18.0F, 0.0F));
		root.addOrReplaceChild("right_leg", CubeListBuilder.create().texOffs(12, 18).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 6, 3),
			PartPose.offset(2.5F, 18.0F, 0.0F));
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MMonarch {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition body = root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-5.0F, -16.0F, -3.0F, 10, 16, 6),
			PartPose.offset(0.0F, 2.0F, 0.0F));
		PartDefinition head = body.addOrReplaceChild("head", CubeListBuilder.create().texOffs(32, 0).addBox(-3.5F, -7.0F, -4.5F, 7, 7, 8)
			.texOffs(62, 0).addBox(-3.5F, -12.0F, -1.0F, 7, 5, 0), PartPose.offset(0.0F, -16.0F, -0.5F));
		head.addOrReplaceChild("crown_left", CubeListBuilder.create().texOffs(62, 6).addBox(0.0F, -5.0F, -1.5F, 0, 5, 3),
			PartPose.offsetAndRotation(-3.0F, -7.0F, 0.0F, 0.0F, 0.0F, -0.35F));
		head.addOrReplaceChild("crown_right", CubeListBuilder.create().texOffs(62, 6).mirror().addBox(0.0F, -5.0F, -1.5F, 0, 5, 3),
			PartPose.offsetAndRotation(3.0F, -7.0F, 0.0F, 0.0F, 0.0F, 0.35F));
		body.addOrReplaceChild("mantle", CubeListBuilder.create().texOffs(64, 16).addBox(-7.0F, 0.0F, 0.0F, 14, 20, 0),
			PartPose.offsetAndRotation(0.0F, -15.0F, 3.2F, 0.12F, 0.0F, 0.0F));
		for (int side = -1; side <= 1; side += 2) {
			PartDefinition arm = body.addOrReplaceChild(side < 0 ? "left_arm" : "right_arm", CubeListBuilder.create().texOffs(0, 22).mirror(side > 0)
				.addBox(-1.5F, 0.0F, -1.5F, 3, 22, 3), PartPose.offset(side * 6.5F, -15.0F, 0.0F));
			for (int c = -1; c <= 1; c++) { // three long claws
				arm.addOrReplaceChild("claw" + (c + 1), CubeListBuilder.create().texOffs(12, 22).addBox(-0.5F, 0.0F, -0.5F, 1, 9, 1),
					PartPose.offsetAndRotation(c * 1.0F, 22.0F, -0.5F, -0.25F, 0.0F, c * 0.18F));
			}
		}
		root.addOrReplaceChild("left_leg", CubeListBuilder.create().texOffs(16, 22).addBox(-1.5F, 0.0F, -1.5F, 3, 22, 3), PartPose.offset(-2.5F, 2.0F, 0.0F));
		root.addOrReplaceChild("right_leg", CubeListBuilder.create().texOffs(16, 22).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 22, 3), PartPose.offset(2.5F, 2.0F, 0.0F));
		return LayerDefinition.create(mesh, 128, 64);
	}
}
class MNester {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition body = root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-3.0F, -3.0F, -7.0F, 6, 6, 14), PartPose.offset(0.0F, 5.0F, 0.0F));
		body.addOrReplaceChild("nest", CubeListBuilder.create().texOffs(0, 20).addBox(-3.5F, -2.0F, -3.0F, 7, 2, 7), PartPose.offset(0.0F, -3.0F, 2.0F));
		PartDefinition neck = root.addOrReplaceChild("neck", CubeListBuilder.create().texOffs(40, 0).addBox(-1.5F, -11.0F, -1.5F, 3, 11, 3),
			PartPose.offsetAndRotation(0.0F, 4.0F, -6.0F, -0.3F, 0.0F, 0.0F));
		PartDefinition head = neck.addOrReplaceChild("head", CubeListBuilder.create().texOffs(28, 20).addBox(-2.5F, -3.0F, -6.0F, 5, 3, 7),
			PartPose.offsetAndRotation(0.0F, -11.0F, 0.0F, 0.3F, 0.0F, 0.0F));
		head.addOrReplaceChild("jaw", CubeListBuilder.create().texOffs(28, 30).addBox(-2.0F, 0.0F, -6.0F, 4, 1, 6), PartPose.offset(0.0F, 0.0F, 0.5F));
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(52, 0).addBox(-1.0F, 0.0F, -1.0F, 2, 16, 2),
				PartPose.offset(i % 2 == 0 ? -2.0F : 2.0F, 8.0F, i < 2 ? -5.5F : 5.5F));
		}
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MNuzzle {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-4.0F, -4.0F, -6.0F, 8, 8, 12), PartPose.offset(0.0F, 13.0F, 1.0F));
		PartDefinition head = root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(0, 20).addBox(-3.0F, -3.0F, -6.0F, 6, 6, 6),
			PartPose.offset(0.0F, 10.0F, -4.0F));
		head.addOrReplaceChild("tuft", CubeListBuilder.create().texOffs(44, 20).addBox(-2.0F, -2.0F, -2.0F, 4, 2, 4), PartPose.offset(0.0F, -3.0F, -3.0F));
		head.addOrReplaceChild("left_ear", CubeListBuilder.create().texOffs(36, 20).addBox(-0.5F, 0.0F, -1.5F, 1, 5, 3),
			PartPose.offsetAndRotation(-3.0F, -2.0F, -2.5F, 0.0F, 0.0F, 0.55F));
		head.addOrReplaceChild("right_ear", CubeListBuilder.create().texOffs(36, 20).mirror().addBox(-0.5F, 0.0F, -1.5F, 1, 5, 3),
			PartPose.offsetAndRotation(3.0F, -2.0F, -2.5F, 0.0F, 0.0F, -0.55F));
		float[][] feet = {{-2.5F, -3.0F}, {2.5F, -3.0F}, {-2.5F, 5.0F}, {2.5F, 5.0F}};
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(24, 20).addBox(-1.5F, 0.0F, -1.5F, 3, 7, 3),
				PartPose.offset(feet[i][0], 17.0F, feet[i][1]));
		}
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MPollinator {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition body = root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-5.0F, -5.0F, -5.0F, 10, 5, 11), PartPose.offset(0.0F, 22.0F, 1.0F));
		body.addOrReplaceChild("flowers", CubeListBuilder.create().texOffs(42, 0).addBox(0.0F, -5.0F, -3.0F, 0, 5, 6).texOffs(42, 11).addBox(-3.0F, -5.0F, 0.0F, 6, 5, 0),
			PartPose.offset(0.0F, -5.0F, 1.5F));
		PartDefinition head = root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(0, 16).addBox(-5.5F, -4.0F, -6.0F, 11, 4, 6)
			.texOffs(34, 16).addBox(-5.0F, -6.0F, -5.0F, 3, 2, 3).texOffs(34, 16).mirror().addBox(2.0F, -6.0F, -5.0F, 3, 2, 3),
			PartPose.offset(0.0F, 18.5F, -3.5F));
		head.addOrReplaceChild("throat", CubeListBuilder.create().texOffs(0, 26).addBox(-3.5F, 0.0F, -2.5F, 7, 3, 5), PartPose.offset(0.0F, 0.0F, -3.0F));
		head.addOrReplaceChild("tongue", CubeListBuilder.create().texOffs(24, 26).addBox(-1.0F, -0.5F, -12.0F, 2, 1, 12), PartPose.offset(0.0F, -0.5F, -5.5F));
		root.addOrReplaceChild("left_hind_leg", CubeListBuilder.create().texOffs(0, 34).addBox(-1.5F, 0.0F, -3.0F, 3, 4, 6), PartPose.offset(-5.5F, 20.0F, 4.0F));
		root.addOrReplaceChild("right_hind_leg", CubeListBuilder.create().texOffs(0, 34).mirror().addBox(-1.5F, 0.0F, -3.0F, 3, 4, 6), PartPose.offset(5.5F, 20.0F, 4.0F));
		root.addOrReplaceChild("left_front_leg", CubeListBuilder.create().texOffs(18, 34).addBox(-1.0F, 0.0F, -1.0F, 2, 4, 2), PartPose.offset(-4.0F, 20.0F, -3.0F));
		root.addOrReplaceChild("right_front_leg", CubeListBuilder.create().texOffs(18, 34).mirror().addBox(-1.0F, 0.0F, -1.0F, 2, 4, 2), PartPose.offset(4.0F, 20.0F, -3.0F));
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MScavenger {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition cage = root.addOrReplaceChild("cage", CubeListBuilder.create().texOffs(0, 0).addBox(-4.5F, -13.0F, -3.0F, 9, 13, 6),
			PartPose.offsetAndRotation(0.0F, 10.0F, 0.0F, 0.22F, 0.0F, 0.0F));
		cage.addOrReplaceChild("soul", CubeListBuilder.create().texOffs(30, 0).addBox(-2.0F, -2.5F, -1.5F, 4, 5, 3), PartPose.offset(0.0F, -7.0F, 0.0F));
		root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(0, 19).addBox(-2.5F, -5.0F, -6.0F, 5, 5, 7), PartPose.offset(0.0F, -2.0F, -2.5F));
		root.addOrReplaceChild("left_arm", CubeListBuilder.create().texOffs(44, 0).addBox(-1.0F, 0.0F, -1.0F, 2, 15, 2).texOffs(52, 0).addBox(-1.5F, 15.0F, -1.5F, 3, 3, 3),
			PartPose.offset(-5.5F, -0.5F, -1.5F));
		root.addOrReplaceChild("right_arm", CubeListBuilder.create().texOffs(44, 0).mirror().addBox(-1.0F, 0.0F, -1.0F, 2, 15, 2).texOffs(52, 0).mirror()
			.addBox(-1.5F, 15.0F, -1.5F, 3, 3, 3), PartPose.offset(5.5F, -0.5F, -1.5F));
		root.addOrReplaceChild("left_leg", CubeListBuilder.create().texOffs(24, 19).addBox(-1.5F, 0.0F, -1.5F, 3, 14, 3), PartPose.offset(-2.5F, 10.0F, 0.0F));
		root.addOrReplaceChild("right_leg", CubeListBuilder.create().texOffs(24, 19).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 14, 3), PartPose.offset(2.5F, 10.0F, 0.0F));
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MSculkProwler {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-5.0F, -4.0F, -8.0F, 10, 8, 16), PartPose.offset(0.0F, 12.0F, 0.0F));
		PartDefinition head = root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(0, 24).addBox(-4.0F, -4.0F, -7.0F, 8, 7, 7),
			PartPose.offset(0.0F, 11.0F, -8.0F));
		head.addOrReplaceChild("left_tendril", CubeListBuilder.create().texOffs(44, 24).addBox(-0.5F, -5.0F, -0.5F, 1, 5, 1), PartPose.offset(-3.0F, -4.0F, -3.0F));
		head.addOrReplaceChild("right_tendril", CubeListBuilder.create().texOffs(44, 24).mirror().addBox(-0.5F, -5.0F, -0.5F, 1, 5, 1),
			PartPose.offset(3.0F, -4.0F, -3.0F));
		float[][] pos = {{-3.5F, -5.5F}, {3.5F, -5.5F}, {-3.5F, 5.5F}, {3.5F, 5.5F}};
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(30, 24).addBox(-1.5F, 0.0F, -1.5F, 3, 8, 3), PartPose.offset(pos[i][0], 16.0F, pos[i][1]));
		}
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MSeedling {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-3.5F, -5.0F, -3.5F, 7, 5, 7), PartPose.offset(0.0F, 20.0F, 0.0F));
		root.addOrReplaceChild("jaw", CubeListBuilder.create().texOffs(0, 12).addBox(-3.5F, 0.0F, -7.0F, 7, 2, 7), PartPose.offset(0.0F, 20.0F, 3.5F));
		root.addOrReplaceChild("left_leaf", CubeListBuilder.create().texOffs(32, 0).addBox(0.0F, -6.0F, -2.0F, 0, 6, 4), PartPose.offsetAndRotation(-1.5F, 15.0F, 0.0F, 0.0F, 0.0F, -0.45F));
		root.addOrReplaceChild("right_leaf", CubeListBuilder.create().texOffs(32, 0).mirror().addBox(0.0F, -6.0F, -2.0F, 0, 6, 4), PartPose.offsetAndRotation(1.5F, 15.0F, 0.0F, 0.0F, 0.0F, 0.45F));
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(28, 0).addBox(-0.5F, 0.0F, -0.5F, 1, 2, 1),
				PartPose.offset(i % 2 == 0 ? -2.0F : 2.0F, 22.0F, i < 2 ? -2.0F : 2.0F));
		}
		return LayerDefinition.create(mesh, 64, 32);
	}
}
class MSentinel {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("body", CubeListBuilder.create().texOffs(0, 0).addBox(-4.0F, -10.0F, -2.5F, 8, 10, 5), PartPose.offset(0.0F, 10.0F, 0.0F));
		PartDefinition head = root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(26, 0).addBox(-3.5F, -7.0F, -3.5F, 7, 7, 7), PartPose.offset(0.0F, 0.0F, 0.0F));
		head.addOrReplaceChild("beard", CubeListBuilder.create().texOffs(0, 15).addBox(-3.0F, 0.0F, -0.5F, 6, 9, 1), PartPose.offsetAndRotation(0.0F, 0.0F, -3.0F, -0.1F, 0.0F, 0.0F));
		head.addOrReplaceChild("crest", CubeListBuilder.create().texOffs(14, 15).addBox(0.0F, -7.0F, -5.0F, 0, 7, 10), PartPose.offset(0.0F, -7.0F, 0.5F));
		root.addOrReplaceChild("left_arm", CubeListBuilder.create().texOffs(36, 15).addBox(-1.5F, 0.0F, -1.5F, 3, 13, 3), PartPose.offset(-5.5F, 1.0F, 0.0F));
		root.addOrReplaceChild("right_arm", CubeListBuilder.create().texOffs(36, 15).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 13, 3), PartPose.offset(5.5F, 1.0F, 0.0F));
		root.addOrReplaceChild("left_leg", CubeListBuilder.create().texOffs(48, 15).addBox(-1.5F, 0.0F, -1.5F, 3, 14, 3), PartPose.offset(-2.0F, 10.0F, 0.0F));
		root.addOrReplaceChild("right_leg", CubeListBuilder.create().texOffs(48, 15).mirror().addBox(-1.5F, 0.0F, -1.5F, 3, 14, 3), PartPose.offset(2.0F, 10.0F, 0.0F));
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MSinger {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("torso", CubeListBuilder.create().texOffs(0, 0).addBox(-6.0F, -16.0F, -3.5F, 12, 16, 7), PartPose.offset(0.0F, 11.0F, 0.0F));
		PartDefinition head = root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(38, 0).addBox(-5.0F, -10.0F, -4.0F, 10, 10, 8),
			PartPose.offset(0.0F, -5.0F, 0.0F));
		head.addOrReplaceChild("left_horn", CubeListBuilder.create().texOffs(106, 0).addBox(-1.5F, -8.0F, -0.5F, 3, 8, 1),
			PartPose.offsetAndRotation(-4.5F, -8.0F, 0.0F, 0.0F, 0.0F, -0.6F));
		head.addOrReplaceChild("right_horn", CubeListBuilder.create().texOffs(106, 0).mirror().addBox(-1.5F, -8.0F, -0.5F, 3, 8, 1),
			PartPose.offsetAndRotation(4.5F, -8.0F, 0.0F, 0.0F, 0.0F, 0.6F));
		root.addOrReplaceChild("left_arm", CubeListBuilder.create().texOffs(74, 0).addBox(-2.0F, 0.0F, -2.0F, 4, 18, 4), PartPose.offset(-8.0F, -3.0F, 0.0F));
		root.addOrReplaceChild("right_arm", CubeListBuilder.create().texOffs(74, 0).mirror().addBox(-2.0F, 0.0F, -2.0F, 4, 18, 4),
			PartPose.offset(8.0F, -3.0F, 0.0F));
		root.addOrReplaceChild("left_leg", CubeListBuilder.create().texOffs(90, 0).addBox(-2.0F, 0.0F, -2.0F, 4, 13, 4), PartPose.offset(-3.5F, 11.0F, 0.0F));
		root.addOrReplaceChild("right_leg", CubeListBuilder.create().texOffs(90, 0).mirror().addBox(-2.0F, 0.0F, -2.0F, 4, 13, 4),
			PartPose.offset(3.5F, 11.0F, 0.0F));
		return LayerDefinition.create(mesh, 128, 64);
	}
}
class MSlabber {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("shell", CubeListBuilder.create().texOffs(0, 0).addBox(-7.0F, -5.0F, -7.0F, 14, 5, 14), PartPose.offset(0.0F, 21.0F, 0.0F));
		root.addOrReplaceChild("head", CubeListBuilder.create().texOffs(0, 19).addBox(-2.0F, -2.0F, -5.0F, 4, 4, 5), PartPose.offset(0.0F, 19.5F, -6.0F));
		float[][] feet = {{-5.0F, -5.0F}, {5.0F, -5.0F}, {-5.0F, 5.0F}, {5.0F, 5.0F}};
		for (int i = 0; i < 4; i++) {
			root.addOrReplaceChild("leg" + i, CubeListBuilder.create().texOffs(18, 19).addBox(-1.5F, 0.0F, -1.5F, 3, 3, 3),
				PartPose.offset(feet[i][0], 21.0F, feet[i][1]));
		}
		return LayerDefinition.create(mesh, 64, 64);
	}
}
class MSoulWisp {
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		root.addOrReplaceChild("core", CubeListBuilder.create().texOffs(0, 0).addBox(-2.0F, -2.0F, -2.0F, 4, 4, 4), PartPose.offset(0.0F, 20.0F, 0.0F));
		root.addOrReplaceChild("halo", CubeListBuilder.create().texOffs(0, 8).addBox(-3.0F, -3.0F, -3.0F, 6, 6, 6), PartPose.offset(0.0F, 20.0F, 0.0F));
		return LayerDefinition.create(mesh, 32, 32);
	}
}
class MSprout {
	static final int TENDRILS = 6;
	static LayerDefinition createBodyLayer() {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		PartDefinition mantle = root.addOrReplaceChild("mantle", CubeListBuilder.create().texOffs(0, 0).addBox(-4.0F, -9.0F, -4.0F, 8, 9, 8)
			.texOffs(0, 17).addBox(-5.0F, -3.0F, -5.0F, 10, 1, 10), PartPose.offset(0.0F, 4.0F, 0.0F));
		for (int i = 0; i < TENDRILS; i++) {
			float a = i * Mth.TWO_PI / TENDRILS;
			PartDefinition t = mantle.addOrReplaceChild("tendril" + i, CubeListBuilder.create().texOffs(32, 0).addBox(-0.75F, 0.0F, -0.75F, 1.5F, 8.0F, 1.5F),
				PartPose.offset(Mth.cos(a) * 2.6F, 0.0F, Mth.sin(a) * 2.6F));
			t.addOrReplaceChild("tip", CubeListBuilder.create().texOffs(38, 0).addBox(-0.5F, 0.0F, -0.5F, 1.0F, 8.0F, 1.0F), PartPose.offset(0.0F, 8.0F, 0.0F));
		}
		return LayerDefinition.create(mesh, 64, 64);
	}
}